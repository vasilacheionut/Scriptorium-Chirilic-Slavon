import { createPiperPhonemize } from 'piper-phonemize-wasm';

export interface BrowserPiperVoice {
  id: string;
  label: string;
  lang: 'ro' | 'slav';
  sizeHint: string;
  onnxUrl: string;
}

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

export const BROWSER_PIPER_VOICES: BrowserPiperVoice[] = [
  {
    id: 'ro_RO-mihai-medium',
    label: 'Mihai — Română (Masculin)',
    lang: 'ro',
    sizeHint: '~60 MB',
    onnxUrl:
      'https://huggingface.co/diffusionstudio/piper-voices/resolve/main/ro/ro_RO/mihai/medium/ro_RO-mihai-medium.onnx'
  },
  {
    id: 'ro_RO-liana-high',
    label: 'Liana — Română (Feminin High)',
    lang: 'ro',
    sizeHint: '~114 MB',
    onnxUrl:
      'https://huggingface.co/eduardem/piper-liana-romanian/resolve/main/voices/liana-high/ro_RO-liana-high.onnx'
  },
  {
    id: 'ro_RO-raluca-high',
    label: 'Raluca — Română (Feminin High)',
    lang: 'ro',
    sizeHint: '~114 MB',
    onnxUrl:
      'https://huggingface.co/eduardem/piper-tts-romanian/resolve/main/voices/raluca/ro_RO-raluca-high.onnx'
  },
  {
    id: 'ro_RO-sanda-high',
    label: 'Sanda — Română (Feminin High)',
    lang: 'ro',
    sizeHint: '~114 MB',
    onnxUrl:
      'https://huggingface.co/eduardem/piper-tts-romanian/resolve/main/voices/sanda-high/ro_RO-sanda-high.onnx'
  },
  {
    id: 'ro_RO-lili-high',
    label: 'Lili — Română (Feminin High)',
    lang: 'ro',
    sizeHint: '~114 MB',
    onnxUrl:
      'https://huggingface.co/eduardem/piper-tts-romanian/resolve/main/voices/lili-high/ro_RO-lili-high.onnx'
  },
  {
    id: 'ru_RU-dmitri-medium',
    label: 'Dmitry — Slavă / Rusă (Masculin)',
    lang: 'slav',
    sizeHint: '~60 MB',
    onnxUrl:
      'https://huggingface.co/diffusionstudio/piper-voices/resolve/main/ru/ru_RU/dmitri/medium/ru_RU-dmitri-medium.onnx'
  }
];

const PIPER_WASM_URLS = [
  'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm',
  'https://unpkg.com/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm'
];

const PIPER_DATA_URLS = [
  'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data',
  'https://unpkg.com/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data'
];

const ORT_SIMD_URLS = [
  'https://cdnjs.cloudflare.com/ajax/libs/onnxruntime-web/1.18.0/ort-wasm-simd.wasm',
  'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/ort-wasm-simd.wasm',
  'https://unpkg.com/onnxruntime-web@1.18.0/dist/ort-wasm-simd.wasm'
];

const ORT_BASIC_URLS = [
  'https://cdnjs.cloudflare.com/ajax/libs/onnxruntime-web/1.18.0/ort-wasm.wasm',
  'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/ort-wasm.wasm',
  'https://unpkg.com/onnxruntime-web@1.18.0/dist/ort-wasm.wasm'
];

const memoryFileCache = new Map<string, ArrayBuffer>();
let ortWasmBlobUrl: string | null = null;
let cachedSessionState: {
  voiceId: string;
  session: {
    run: (feeds: Record<string, unknown>) => Promise<{ output: { data: Float32Array } }>;
    release?: () => Promise<void>;
  };
  config: PiperModelConfig;
} | null = null;

function createAbortError(message = 'Operație oprită.'): Error {
  const err = new Error(message);
  err.name = 'AbortError';
  return err;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw createAbortError();
  }
}

function supportsWasmSimd(): boolean {
  try {
    return WebAssembly.validate(
      new Uint8Array([
        0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0,
        253, 15, 253, 98, 11
      ])
    );
  } catch {
    return false;
  }
}

export function isOpfsAvailable(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'storage' in navigator &&
    typeof navigator.storage.getDirectory === 'function'
  );
}

async function getPiperOpfsDir(create = false): Promise<FileSystemDirectoryHandle | null> {
  if (!isOpfsAvailable()) return null;
  try {
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle('piper', { create });
  } catch {
    return null;
  }
}

export async function getCachedBrowserVoiceIds(): Promise<string[]> {
  const dir = await getPiperOpfsDir(false);
  if (!dir) return [];
  const cached: string[] = [];
  try {
    const entries = (dir as unknown as { keys: () => AsyncIterable<string> }).keys();
    for await (const name of entries) {
      if (name.endsWith('.onnx')) {
        try {
          const handle = await dir.getFileHandle(name);
          const file = await handle.getFile();
          if (file.size > 1_000_000) {
            cached.push(name.replace(/\.onnx$/, ''));
          }
        } catch {
          // Ignore unreadable entries
        }
      }
    }
  } catch {
    // Ignore OPFS iteration errors
  }
  return cached;
}

async function fetchBufferWithProgress(
  urls: string[],
  minBytes: number,
  onProgress?: (loadedBytes: number, totalBytes: number) => void,
  externalSignal?: AbortSignal
): Promise<ArrayBuffer> {
  let lastError: unknown = null;

  for (const url of urls) {
    throwIfAborted(externalSignal);

    const attemptController = new AbortController();
    let stallTimer: number | undefined;
    let timedOut = false;

    const resetStallTimer = (ms: number) => {
      if (stallTimer !== undefined) window.clearTimeout(stallTimer);
      stallTimer = window.setTimeout(() => {
        timedOut = true;
        attemptController.abort();
      }, ms);
    };

    const onExternalAbort = () => attemptController.abort();
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      resetStallTimer(20_000);
      const resp = await fetch(url, { signal: attemptController.signal });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} la descărcare`);
      }

      const contentLength = Number(resp.headers.get('Content-Length') || 0);
      const reader = resp.body?.getReader();

      if (!reader) {
        resetStallTimer(60_000);
        const buf = await resp.arrayBuffer();
        if (buf.byteLength < minBytes) {
          throw new Error('Fișierul descărcat este incomplet.');
        }
        onProgress?.(buf.byteLength, buf.byteLength);
        return buf;
      }

      const chunks: Uint8Array[] = [];
      let loaded = 0;
      while (true) {
        resetStallTimer(25_000);
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          chunks.push(value);
          loaded += value.byteLength;
          onProgress?.(loaded, contentLength);
        }
      }

      const merged = new Uint8Array(loaded);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }

      if (merged.byteLength < minBytes) {
        throw new Error('Fișierul descărcat este incomplet.');
      }

      return merged.buffer;
    } catch (err) {
      if (externalSignal?.aborted) {
        throw createAbortError();
      }
      lastError = timedOut
        ? new Error('Conexiunea a expirat în timpul descărcării.')
        : err;
    } finally {
      if (stallTimer !== undefined) window.clearTimeout(stallTimer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Nu s-au putut descărca resursele vocale.');
}

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 25);
  });
}

function raceWithAbortAndTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string,
  signal?: AbortSignal
): Promise<T> {
  throwIfAborted(signal);
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(createAbortError());
    };
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(timeoutMessage));
    }, timeoutMs);

    signal?.addEventListener('abort', onAbort, { once: true });

    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(value);
      },
      (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      }
    );
  });
}

async function ensureCachedBuffer(
  filename: string,
  urls: string[],
  minBytes: number,
  validateJson: boolean,
  onProgress?: (loadedBytes: number, totalBytes: number) => void,
  signal?: AbortSignal,
  keepInMemory = true
): Promise<ArrayBuffer> {
  throwIfAborted(signal);

  if (keepInMemory) {
    const inMem = memoryFileCache.get(filename);
    if (inMem && inMem.byteLength >= minBytes) {
      return inMem;
    }
  }

  const dir = await getPiperOpfsDir(true);
  if (dir) {
    try {
      const handle = await dir.getFileHandle(filename);
      const file = await handle.getFile();
      if (file.size >= minBytes) {
        const buf = await file.arrayBuffer();
        if (validateJson) {
          JSON.parse(new TextDecoder().decode(buf));
        }
        if (keepInMemory) {
          memoryFileCache.set(filename, buf);
        }
        return buf;
      }
      // Remove truncated/corrupt cached file
      await dir.removeEntry(filename).catch(() => {});
    } catch {
      // Not cached or invalid JSON — fetch fresh copy
      await dir.removeEntry(filename).catch(() => {});
    }
  }

  const buf = await fetchBufferWithProgress(urls, minBytes, onProgress, signal);
  if (validateJson) {
    JSON.parse(new TextDecoder().decode(buf));
  }

  if (keepInMemory) {
    memoryFileCache.set(filename, buf);
  }

  if (dir) {
    try {
      const handle = await dir.getFileHandle(filename, { create: true });
      const writable = await handle.createWritable();
      await writable.write(new Blob([buf]));
      await writable.close();
    } catch {
      // Non-fatal if OPFS quota is exceeded
    }
  }

  return buf;
}

function formatDownloadStatus(prefix: string, loaded: number, total: number): string {
  if (total > 0) {
    const pct = Math.min(99, Math.round((loaded * 100) / total));
    return `${prefix} (${pct}%)...`;
  }
  const mb = (loaded / (1024 * 1024)).toFixed(1);
  return `${prefix} (${mb} MB)...`;
}

function splitIntoChunks(text: string, maxLength = 300): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxLength) return [trimmed];

  const sentences = trimmed.match(/[^.!?…\n]+[.!?…]*\s*/g) ?? [trimmed];
  const chunks: string[] = [];
  let current = '';

  const pushCurrent = () => {
    const c = current.trim();
    if (c) chunks.push(c);
    current = '';
  };

  for (const sentence of sentences) {
    if ((current + sentence).length > maxLength) {
      pushCurrent();
    }
    if (sentence.length > maxLength) {
      let piece = '';
      for (const word of sentence.split(/\s+/)) {
        if ((piece + ' ' + word).trim().length > maxLength) {
          const p = piece.trim();
          if (p) chunks.push(p);
          piece = word;
        } else {
          piece = piece ? `${piece} ${word}` : word;
        }
      }
      current = piece;
    } else {
      current += sentence;
    }
  }

  pushCurrent();
  return chunks;
}

function pcm2wav(buffer: Float32Array, numChannels: number, sampleRate: number): ArrayBuffer {
  const bufferLength = buffer.length;
  const headerLength = 44;
  const view = new DataView(new ArrayBuffer(bufferLength * numChannels * 2 + headerLength));

  view.setUint32(0, 1179011410, true); // RIFF
  view.setUint32(4, view.buffer.byteLength - 8, true);
  view.setUint32(8, 1163280727, true); // WAVE
  view.setUint32(12, 544501094, true); // fmt
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, numChannels * 2 * sampleRate, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(36, 1635017060, true); // data
  view.setUint32(40, 2 * bufferLength, true);

  let p = headerLength;
  for (let i = 0; i < bufferLength; i++) {
    const v = buffer[i];
    if (v >= 1) {
      view.setInt16(p, 32767, true);
    } else if (v <= -1) {
      view.setInt16(p, -32768, true);
    } else {
      view.setInt16(p, (v * 32768) | 0, true);
    }
    p += 2;
  }

  return view.buffer;
}

async function phonemizeChunk(
  text: string,
  espeakVoice: string,
  piperWasmBuf: ArrayBuffer,
  piperDataBuf: ArrayBuffer,
  signal?: AbortSignal
): Promise<number[]> {
  throwIfAborted(signal);

  const inputJson = JSON.stringify([{ text: text.trim() }]);
  const capturedIds: number[] = [];
  const stderrLines: string[] = [];

  const mod = await raceWithAbortAndTimeout(
    createPiperPhonemize({
      wasmBinary: piperWasmBuf,
      getPreloadedPackage: () => piperDataBuf,
      print: (line: string) => {
        try {
          const parsed = JSON.parse(line);
          if (Array.isArray(parsed?.phoneme_ids)) {
            for (const id of parsed.phoneme_ids) {
              if (typeof id === 'number') capturedIds.push(id);
            }
          }
        } catch {
          // Ignore non-JSON stdout lines
        }
      },
      printErr: (msg: string) => {
        if (msg) stderrLines.push(String(msg));
      }
    }),
    15_000,
    'Inițializarea fonemizatorului a expirat.',
    signal
  );

  throwIfAborted(signal);

  mod.callMain([
    '-l',
    espeakVoice || 'ro',
    '--input',
    inputJson,
    '--espeak_data',
    '/espeak-ng-data'
  ]);

  if (capturedIds.length === 0) {
    const detail = stderrLines.length > 0 ? ` (${stderrLines[0]})` : '';
    throw new Error(`Fonemizarea nu a produs sunete${detail}.`);
  }

  return capturedIds;
}

export async function synthesizeWithBrowserPiper(
  text: string,
  voiceId: string,
  onProgress?: (statusText: string) => void,
  signal?: AbortSignal
): Promise<Blob> {
  throwIfAborted(signal);

  const voiceSpec =
    BROWSER_PIPER_VOICES.find((v) => v.id === voiceId) || BROWSER_PIPER_VOICES[0];
  const shortVoiceName = voiceSpec.label.split('—')[0].trim();

  // 1. Ensure ONNX Runtime WASM binary (cached in OPFS, exposed via Blob URL)
  const useSimd = supportsWasmSimd();
  const ortFileName = useSimd ? 'ort-wasm-simd.wasm' : 'ort-wasm.wasm';
  const ortUrls = useSimd ? ORT_SIMD_URLS : ORT_BASIC_URLS;

  if (!ortWasmBlobUrl) {
    onProgress?.('Se pregătește motorul audio ONNX...');
    const ortWasmBuf = await ensureCachedBuffer(
      ortFileName,
      ortUrls,
      1_000_000,
      false,
      (loaded, total) => {
        onProgress?.(formatDownloadStatus('Se descarcă motorul ONNX', loaded, total));
      },
      signal,
      false
    );
    ortWasmBlobUrl = URL.createObjectURL(
      new Blob([ortWasmBuf], { type: 'application/wasm' })
    );
  }

  // 2. Ensure Piper phonemizer WASM + eSpeak data (cached in OPFS)
  onProgress?.('Se pregătește dicționarul fonetic...');
  const piperWasmBuf = await ensureCachedBuffer(
    'piper_phonemize.wasm',
    PIPER_WASM_URLS,
    100_000,
    false,
    (loaded, total) => {
      onProgress?.(formatDownloadStatus('Se descarcă fonemizatorul', loaded, total));
    },
    signal,
    true
  );

  const piperDataBuf = await ensureCachedBuffer(
    'piper_phonemize.data',
    PIPER_DATA_URLS,
    5_000_000,
    false,
    (loaded, total) => {
      onProgress?.(formatDownloadStatus('Se descarcă dicționarul fonetic', loaded, total));
    },
    signal,
    true
  );

  // 3. Import ONNX Runtime & configure background proxy Worker (1 thread = no COOP/COEP needed, UI never freezes)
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
        opts: { executionProviders: string[] }
      ) => Promise<{
        run: (feeds: Record<string, unknown>) => Promise<{ output: { data: Float32Array } }>;
        release?: () => Promise<void>;
      }>;
    };
  };

  if (ort.env) {
    if ('allowLocalModels' in ort.env) ort.env.allowLocalModels = false;
    if (ort.env.wasm) {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = true;
      ort.env.wasm.simd = useSimd;
      ort.env.wasm.initTimeout = 30_000;
      ort.env.wasm.wasmPaths = {
        'ort-wasm-simd.wasm': ortWasmBlobUrl,
        'ort-wasm.wasm': ortWasmBlobUrl
      };
    }
  }

  // 4. Load / create ONNX InferenceSession in background worker for selected voice
  if (!cachedSessionState || cachedSessionState.voiceId !== voiceSpec.id) {
    if (cachedSessionState?.session?.release) {
      await cachedSessionState.session.release().catch(() => {});
    }
    cachedSessionState = null;

    const onnxFilename = `${voiceSpec.id}.onnx`;
    const jsonFilename = `${onnxFilename}.json`;

    onProgress?.(`Se pregătește vocea ${shortVoiceName}...`);
    const configBuf = await ensureCachedBuffer(
      jsonFilename,
      [`${voiceSpec.onnxUrl}.json`],
      100,
      true,
      undefined,
      signal,
      true
    );
    const config = JSON.parse(new TextDecoder().decode(configBuf)) as PiperModelConfig;

    // Do not pin 60-114 MB .onnx models in JS RAM; OPFS caches them on disk and Worker holds the session
    const modelBuf = await ensureCachedBuffer(
      onnxFilename,
      [voiceSpec.onnxUrl],
      1_000_000,
      false,
      (loaded, total) => {
        onProgress?.(formatDownloadStatus(`Se descarcă vocea ${shortVoiceName}`, loaded, total));
      },
      signal,
      false
    );

    throwIfAborted(signal);
    onProgress?.(`Se inițializează vocea ${shortVoiceName} (poate dura 5–15 sec)...`);
    await yieldToUi();

    const modelBytes = new Uint8Array(modelBuf);
    const sessionPromise = ort.InferenceSession.create(modelBytes, {
      executionProviders: ['wasm']
    });

    const session = await raceWithAbortAndTimeout(
      sessionPromise,
      45_000,
      `Încărcarea modelului ${shortVoiceName} a depășit limita de memorie/timp a dispozitivului.`,
      signal
    ).catch((err) => {
      // If aborted or timed out while worker finishes creating session, release it when settled
      sessionPromise.then((s) => s.release?.().catch(() => {})).catch(() => {});
      throw err;
    });

    cachedSessionState = {
      voiceId: voiceSpec.id,
      session,
      config
    };
  }

  const { session, config } = cachedSessionState;
  const chunks = splitIntoChunks(text);
  if (chunks.length === 0) {
    throw new Error('Nu există text de citit.');
  }

  const pcms: Float32Array[] = [];
  const noiseScale = config.inference?.noise_scale ?? 0.667;
  const lengthScale = config.inference?.length_scale ?? 1.0;
  const noiseW = config.inference?.noise_w ?? 0.8;
  const hasSpeakerId = Boolean(
    config.speaker_id_map && Object.keys(config.speaker_id_map).length > 0
  );

  for (let i = 0; i < chunks.length; i++) {
    throwIfAborted(signal);
    onProgress?.(
      chunks.length > 1
        ? `Se generează pronunția (${i + 1}/${chunks.length})...`
        : 'Se generează pronunția românească...'
    );
    await yieldToUi();

    const phonemeIds = await phonemizeChunk(
      chunks[i],
      config.espeak?.voice || 'ro',
      piperWasmBuf,
      piperDataBuf,
      signal
    );

    throwIfAborted(signal);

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

    const result = await raceWithAbortAndTimeout(
      session.run(feeds),
      45_000,
      'Sinteza audio a expirat pe acest dispozitiv.',
      signal
    );
    pcms.push(result.output.data);
  }

  throwIfAborted(signal);

  const totalLength = pcms.reduce((sum, pcm) => sum + pcm.length, 0);
  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (const pcm of pcms) {
    merged.set(pcm, offset);
    offset += pcm.length;
  }

  const sampleRate = config.audio?.sample_rate || 22050;
  return new Blob([pcm2wav(merged, 1, sampleRate)], { type: 'audio/x-wav' });
}
