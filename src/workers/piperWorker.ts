interface PiperModelConfig {
  audio: { sample_rate: number };
  espeak: { voice: string };
  inference: {
    noise_scale: number;
    length_scale: number;
    noise_w: number;
  };
  speaker_id_map?: Record<string, number>;
}

type WorkerRequest =
  | {
      type: 'synthesize';
      requestId: number;
      voiceId: string;
      config: PiperModelConfig;
      phonemeChunks: number[][];
      ortWasmFilename: string;
      ortWasmBuf?: ArrayBuffer;
      modelBuf?: ArrayBuffer;
      useSimd: boolean;
    }
  | {
      type: 'release';
      requestId: number;
    };

interface OrtSessionLike {
  run: (feeds: Record<string, unknown>) => Promise<{ output: { data: Float32Array } }>;
  release?: () => Promise<void>;
}

let cachedWasmName: string | null = null;
let cachedWasmBlobUrl: string | null = null;
let cachedSessionState: {
  voiceId: string;
  session: OrtSessionLike;
} | null = null;

async function readOpfsFile(filename: string): Promise<ArrayBuffer | null> {
  if (
    typeof navigator === 'undefined' ||
    !('storage' in navigator) ||
    typeof navigator.storage.getDirectory !== 'function'
  ) {
    return null;
  }
  try {
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle('piper', { create: false });
    const handle = await dir.getFileHandle(filename);
    const file = await handle.getFile();
    if (file.size < 100) return null;
    return await file.arrayBuffer();
  } catch {
    return null;
  }
}

async function ensureWasmBlobUrl(filename: string, passedBuf?: ArrayBuffer): Promise<string> {
  if (cachedWasmBlobUrl && cachedWasmName === filename) {
    return cachedWasmBlobUrl;
  }
  const buf = passedBuf ?? (await readOpfsFile(filename));
  if (!buf || buf.byteLength < 100_000) {
    throw new Error('Binarele ONNX Runtime WASM lipsesc din cache.');
  }
  if (cachedWasmBlobUrl) {
    URL.revokeObjectURL(cachedWasmBlobUrl);
  }
  cachedWasmName = filename;
  cachedWasmBlobUrl = URL.createObjectURL(new Blob([buf], { type: 'application/wasm' }));
  return cachedWasmBlobUrl;
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;

  if (msg.type === 'release') {
    try {
      if (cachedSessionState?.session?.release) {
        await cachedSessionState.session.release().catch(() => {});
      }
      cachedSessionState = null;
    } finally {
      self.postMessage({ type: 'released', requestId: msg.requestId });
    }
    return;
  }

  if (msg.type !== 'synthesize') return;

  const {
    requestId,
    voiceId,
    config,
    phonemeChunks,
    ortWasmFilename,
    ortWasmBuf,
    modelBuf,
    useSimd
  } = msg;

  try {
    const wasmBlobUrl = await ensureWasmBlobUrl(ortWasmFilename, ortWasmBuf);

    const ortModule = await import('onnxruntime-web/wasm');
    const ort = (ortModule.default || ortModule) as unknown as {
      env: {
        allowLocalModels?: boolean;
        wasm?: {
          numThreads?: number;
          proxy?: boolean;
          simd?: boolean;
          initTimeout?: number;
          wasmPaths?: string | Record<string, string>;
        };
      };
      Tensor: new (type: string, data: ArrayLike<number | bigint>, dims: number[]) => unknown;
      InferenceSession: {
        create: (
          buf: Uint8Array,
          opts: {
            executionProviders: string[];
            graphOptimizationLevel?: string;
            enableCpuMemArena?: boolean;
            enableMemPattern?: boolean;
          }
        ) => Promise<OrtSessionLike>;
      };
    };

    if (ort.env) {
      if ('allowLocalModels' in ort.env) ort.env.allowLocalModels = false;
      if (ort.env.wasm) {
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.proxy = false;
        ort.env.wasm.simd = useSimd;
        ort.env.wasm.initTimeout = 30_000;
        ort.env.wasm.wasmPaths = {
          'ort-wasm-simd.wasm': wasmBlobUrl,
          'ort-wasm.wasm': wasmBlobUrl
        };
      }
    }

    if (!cachedSessionState || cachedSessionState.voiceId !== voiceId) {
      if (cachedSessionState?.session?.release) {
        await cachedSessionState.session.release().catch(() => {});
      }
      cachedSessionState = null;

      self.postMessage({ type: 'progress', requestId, stage: 'init' });

      const rawModelBuf = modelBuf ?? (await readOpfsFile(`${voiceId}.onnx`));
      if (!rawModelBuf || rawModelBuf.byteLength < 1_000_000) {
        throw new Error(`Modelul vocal ${voiceId} nu a putut fi încărcat.`);
      }

      const useCpuArena = rawModelBuf.byteLength < 80_000_000;
      const session = await ort.InferenceSession.create(new Uint8Array(rawModelBuf), {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
        enableCpuMemArena: useCpuArena,
        enableMemPattern: true
      });

      cachedSessionState = { voiceId, session };
    }

    const { session } = cachedSessionState;
    const sampleRate = config.audio?.sample_rate || 22050;
    const noiseScale = config.inference?.noise_scale ?? 0.667;
    const lengthScale = config.inference?.length_scale ?? 1.0;
    const noiseW = config.inference?.noise_w ?? 0.8;
    const hasSpeakerId = Boolean(
      config.speaker_id_map && Object.keys(config.speaker_id_map).length > 0
    );

    for (let i = 0; i < phonemeChunks.length; i++) {
      self.postMessage({
        type: 'progress',
        requestId,
        stage: 'chunk',
        chunkIndex: i,
        chunkTotal: phonemeChunks.length
      });

      const phonemeIds = phonemeChunks[i];
      const feeds: Record<string, unknown> = {
        input: new ort.Tensor(
          'int64',
          BigInt64Array.from(phonemeIds.map((id) => BigInt(id))),
          [1, phonemeIds.length]
        ),
        input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(phonemeIds.length)]), [1]),
        scales: new ort.Tensor('float32', Float32Array.from([noiseScale, lengthScale, noiseW]), [3])
      };

      if (hasSpeakerId) {
        feeds.sid = new ort.Tensor('int64', BigInt64Array.from([0n]), [1]);
      }

      const result = await session.run(feeds);
      const pcmCopy = new Float32Array(result.output.data);

      (self as unknown as { postMessage: (msg: unknown, transfer?: Transferable[]) => void }).postMessage(
        {
          type: 'chunk',
          requestId,
          chunkIndex: i,
          chunkTotal: phonemeChunks.length,
          pcm: pcmCopy,
          sampleRate
        },
        [pcmCopy.buffer]
      );
    }

    self.postMessage({ type: 'done', requestId });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Eroare internă la sinteza vocală în browser.';
    self.postMessage({ type: 'error', requestId, message });
  }
};
