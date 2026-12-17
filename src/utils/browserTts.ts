import { createPiperPhonemize } from 'piper-phonemize-wasm';

export interface BrowserPiperVoice {
  id: string;
  label: string;
  lang: 'ro' | 'slav';
  sizeHint: string;
  urls: string[];
}

export interface BrowserTtsCacheStats {
  voiceCount: number;
  clipCount: number;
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

const BASE_PATH =
  typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
    ? import.meta.env.BASE_URL
    : './';

function localVoiceUrls(filename: string): string[] {
  const normalizedBase = BASE_PATH.endsWith('/') ? BASE_PATH : `${BASE_PATH}/`;
  return [`${normalizedBase}voci/${filename}`];
}

export const BROWSER_PIPER_VOICES: BrowserPiperVoice[] = [
  {
    id: 'ro_RO-mihai-medium',
    label: 'Mihai (Masculin)',
    lang: 'ro',
    sizeHint: '63 MB',
    urls: [
      ...localVoiceUrls('ro_RO-mihai-medium.onnx'),
      'https://huggingface.co/rhasspy/piper-voices/resolve/main/ro/ro_RO/mihai/medium/ro_RO-mihai-medium.onnx',
      'https://huggingface.co/diffusionstudio/piper-voices/resolve/main/ro/ro_RO/mihai/medium/ro_RO-mihai-medium.onnx'
    ]
  },
  {
    id: 'ro_RO-liana-medium',
    label: 'Liana (Feminin)',
    lang: 'ro',
    sizeHint: '63 MB',
    urls: [
      ...localVoiceUrls('ro_RO-liana-medium.onnx'),
      'https://huggingface.co/eduardem/piper-liana-romanian/resolve/main/voices/liana-medium/ro_RO-liana-medium.onnx'
    ]
  },
  {
    id: 'ro_RO-sanda-medium',
    label: 'Sanda (Feminin)',
    lang: 'ro',
    sizeHint: '63 MB',
    urls: [
      ...localVoiceUrls('ro_RO-sanda-medium.onnx'),
      'https://huggingface.co/eduardem/piper-tts-romanian/resolve/main/voices/sanda/ro_RO-sanda-medium.onnx'
    ]
  },
  {
    id: 'ro_RO-lili-medium',
    label: 'Lili (Feminin)',
    lang: 'ro',
    sizeHint: '63 MB',
    urls: [
      ...localVoiceUrls('ro_RO-lili-medium.onnx'),
      'https://huggingface.co/eduardem/piper-tts-romanian/resolve/main/voices/lili/ro_RO-lili-medium.onnx'
    ]
  },
  {
    id: 'ro_RO-raluca-high',
    label: 'Raluca (Feminin High)',
    lang: 'ro',
    sizeHint: '114 MB',
    urls: [
      ...localVoiceUrls('ro_RO-raluca-high.onnx'),
      'https://huggingface.co/eduardem/piper-tts-romanian/resolve/main/voices/raluca/ro_RO-raluca-high.onnx'
    ]
  },
  {
    id: 'ru_RU-dmitri-medium',
    label: 'Dmitry (Slavă / Rusă)',
    lang: 'slav',
    sizeHint: '60 MB',
    urls: [
      ...localVoiceUrls('ru_RU-dmitri-medium.onnx'),
      'https://huggingface.co/rhasspy/piper-voices/resolve/main/ru/ru_RU/dmitri/medium/ru_RU-dmitri-medium.onnx',
      'https://huggingface.co/diffusionstudio/piper-voices/resolve/main/ru/ru_RU/dmitri/medium/ru_RU-dmitri-medium.onnx'
    ]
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

async function getOpfsSubdir(name: string, create = false): Promise<FileSystemDirectoryHandle | null> {
  if (!isOpfsAvailable()) return null;
  try {
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle(name, { create });
  } catch {
    return null;
  }
}

export async function getCachedBrowserVoiceIds(): Promise<string[]> {
  const dir = await getOpfsSubdir('piper', false);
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

export async function getBrowserTtsCacheStats(): Promise<BrowserTtsCacheStats> {
  const voices = await getCachedBrowserVoiceIds();
  let clipCount = 0;
  const clipDir = await getOpfsSubdir('piper_clips', false);
  if (clipDir) {
    try {
      const entries = (clipDir as unknown as { keys: () => AsyncIterable<string> }).keys();
      for await (const name of entries) {
        if (name.endsWith('.wav')) clipCount++;
      }
    } catch {
      // Ignore
    }
  }
  return { voiceCount: voices.length, clipCount };
}

export async function clearBrowserTtsCache(): Promise<void> {
  memoryFileCache.clear();
  if (cachedSessionState?.session?.release) {
    await cachedSessionState.session.release().catch(() => {});
  }
  cachedSessionState = null;

  if (!isOpfsAvailable()) return;
  try {
    const root = await navigator.storage.getDirectory();
    await root.removeEntry('piper', { recursive: true }).catch(() => {});
    await root.removeEntry('piper_clips', { recursive: true }).catch(() => {});
  } catch {
    // Ignore cleanup errors
  }
}

function hashTextKey(voiceId: string, text: string): string {
  const input = `${voiceId}::${text.trim()}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x01000193);
  }
  return `${voiceId}_${(h1 >>> 0).toString(36)}_${(h2 >>> 0).toString(36)}.wav`;
}

async function readCachedClip(voiceId: string, text: string): Promise<Blob | null> {
  const dir = await getOpfsSubdir('piper_clips', false);
  if (!dir) return null;
  try {
    const handle = await dir.getFileHandle(hashTextKey(voiceId, text));
    const file = await handle.getFile();
    if (file.size > 44) {
      return file;
    }
  } catch {
    // Miss
  }
  return null;
}

async function writeCachedClip(voiceId: string, text: string, blob: Blob): Promise<void> {
  const dir = await getOpfsSubdir('piper_clips', true);
  if (!dir) return;
  try {
    // Keep clip cache tidy (max 25 recent clips)
    const keys: string[] = [];
    const entries = (dir as unknown as { keys: () => AsyncIterable<string> }).keys();
    for await (const name of entries) {
      if (name.endsWith('.wav')) keys.push(name);
    }
    if (keys.length >= 25) {
      for (const oldKey of keys.slice(0, keys.length - 24)) {
        await dir.removeEntry(oldKey).catch(() => {});
      }
    }
    const handle = await dir.getFileHandle(hashTextKey(voiceId, text), { create: true });
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
  } catch {
    // Non-fatal
  }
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

    const isLocalSameOrigin = !url.startsWith('http://') && !url.startsWith('https://');
    const connectTimeout = isLocalSameOrigin ? 4_000 : 20_000;
    const readTimeout = isLocalSameOrigin ? 8_000 : 25_000;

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
      resetStallTimer(connectTimeout);
      const resp = await fetch(url, { signal: attemptController.signal });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} la descărcare`);
      }

      // Guard against SPA 404 HTML fallback when probing local ./voci/
      const contentType = (resp.headers.get('Content-Type') || '').toLowerCase();
      if (isLocalSameOrigin && contentType.includes('text/html')) {
        throw new Error('Fișierul nu există în folderul local voci/.');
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
        resetStallTimer(readTimeout);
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
    window.setTimeout(resolve, 20);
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

  const dir = await getOpfsSubdir('piper', true);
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
      await dir.removeEntry(filename).catch(() => {});
    } catch {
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

function formatDownloadStatus(
  prefix: string,
  loaded: number,
  total: number
): { label: string; pct?: number } {
  if (total > 0) {
    const pct = Math.min(99, Math.round((loaded * 100) / total));
    return { label: `${prefix} (${pct}%)...`, pct };
  }
  const mb = (loaded / (1024 * 1024)).toFixed(1);
  return { label: `${prefix} (${mb} MB)...` };
}

function splitIntoChunks(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  // Split into short clause-sized segments (<= 60 chars) so mobile VITS inference
  // stays fast (quadratic attention savings) and first audio begins streaming promptly.
  const clauses = trimmed.match(/[^.!?,;:…\n]+[.!?,;:…]*\s*/g) ?? [trimmed];
  const chunks: string[] = [];
  let current = '';

  const pushCurrent = () => {
    const c = current.trim();
    if (c) chunks.push(c);
    current = '';
  };

  for (const clause of clauses) {
    const limit = chunks.length === 0 ? 55 : 68;
    if (current && (current + clause).length > limit) {
      pushCurrent();
    }
    const activeLimit = chunks.length === 0 ? 55 : 68;
    if (clause.length > activeLimit) {
      pushCurrent();
      let piece = '';
      for (const word of clause.split(/\s+/)) {
        const wordLimit = chunks.length === 0 ? 55 : 68;
        if (piece && `${piece} ${word}`.length > wordLimit) {
          const p = piece.trim();
          if (p) chunks.push(p);
          piece = word;
        } else {
          piece = piece ? `${piece} ${word}` : word;
        }
      }
      current = piece;
    } else {
      current += clause;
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

async function phonemizeBatch(
  chunks: string[],
  espeakVoice: string,
  piperWasmBuf: ArrayBuffer,
  piperDataBuf: ArrayBuffer,
  signal?: AbortSignal
): Promise<number[][]> {
  throwIfAborted(signal);

  // Unpack 18 MB /espeak-ng-data ONCE for all sentences in one pass
  const inputJson = JSON.stringify(chunks.map((c) => ({ text: c.trim() })));
  const sentencePhonemes: number[][] = [];
  const stderrLines: string[] = [];

  const mod = await raceWithAbortAndTimeout(
    createPiperPhonemize({
      wasmBinary: piperWasmBuf,
      getPreloadedPackage: () => piperDataBuf,
      print: (line: string) => {
        try {
          const parsed = JSON.parse(line);
          if (Array.isArray(parsed?.phoneme_ids)) {
            const ids = parsed.phoneme_ids.filter(
              (id: unknown): id is number => typeof id === 'number'
            );
            if (ids.length > 0) sentencePhonemes.push(ids);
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

  if (sentencePhonemes.length === 0) {
    const detail = stderrLines.length > 0 ? ` (${stderrLines[0]})` : '';
    throw new Error(`Fonemizarea nu a produs sunete${detail}.`);
  }

  return sentencePhonemes;
}

export async function synthesizeWithBrowserPiper(
  text: string,
  voiceId: string,
  onProgress?: (statusText: string, percent?: number) => void,
  signal?: AbortSignal,
  onChunkReady?: (chunkBlob: Blob, index: number, total: number) => void
): Promise<Blob> {
  throwIfAborted(signal);

  const voiceSpec =
    BROWSER_PIPER_VOICES.find((v) => v.id === voiceId) || BROWSER_PIPER_VOICES[0];
  const shortVoiceName = voiceSpec.label.split('(')[0].trim();

  // 0. Instant replay from OPFS tts_cache if already synthesized earlier
  const cachedClip = await readCachedClip(voiceSpec.id, text);
  if (cachedClip) {
    onProgress?.(`Redare instantanee din cache (${shortVoiceName})`, 100);
    onChunkReady?.(cachedClip, 0, 1);
    return cachedClip;
  }

  // 1. Ensure ONNX Runtime WASM binary (cached in OPFS, exposed via Blob URL)
  const useSimd = supportsWasmSimd();
  const ortFileName = useSimd ? 'ort-wasm-simd.wasm' : 'ort-wasm.wasm';
  const ortUrls = useSimd ? ORT_SIMD_URLS : ORT_BASIC_URLS;

  if (!ortWasmBlobUrl) {
    onProgress?.('Se pregătește motorul audio ONNX...', 5);
    const ortWasmBuf = await ensureCachedBuffer(
      ortFileName,
      ortUrls,
      1_000_000,
      false,
      (loaded, total) => {
        const info = formatDownloadStatus('Se descarcă motorul ONNX', loaded, total);
        onProgress?.(info.label, info.pct !== undefined ? Math.round(info.pct * 0.15) : undefined);
      },
      signal,
      false
    );
    ortWasmBlobUrl = URL.createObjectURL(
      new Blob([ortWasmBuf], { type: 'application/wasm' })
    );
  }

  // 2. Ensure Piper phonemizer WASM + eSpeak data (cached in OPFS)
  onProgress?.('Se pregătește dicționarul fonetic...', 18);
  const piperWasmBuf = await ensureCachedBuffer(
    'piper_phonemize.wasm',
    PIPER_WASM_URLS,
    100_000,
    false,
    (loaded, total) => {
      const info = formatDownloadStatus('Se descarcă fonemizatorul', loaded, total);
      onProgress?.(info.label, info.pct !== undefined ? 15 + Math.round(info.pct * 0.1) : undefined);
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
      const info = formatDownloadStatus('Se descarcă dicționarul fonetic', loaded, total);
      onProgress?.(info.label, info.pct !== undefined ? 25 + Math.round(info.pct * 0.2) : undefined);
    },
    signal,
    true
  );

  // 3. Import ONNX Runtime & configure background proxy Worker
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
      ) => Promise<{
        run: (feeds: Record<string, unknown>) => Promise<{ output: { data: Float32Array } }>;
        release?: () => Promise<void>;
      }>;
    };
  };

  if (ort.env) {
    if ('allowLocalModels' in ort.env) ort.env.allowLocalModels = false;
    if (ort.env.wasm) {
      const canThread =
        typeof SharedArrayBuffer !== 'undefined' &&
        typeof self !== 'undefined' &&
        Boolean(self.crossOriginIsolated);
      ort.env.wasm.numThreads = canThread ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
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

    onProgress?.(`Se pregătește vocea ${shortVoiceName}...`, 48);
    const configBuf = await ensureCachedBuffer(
      jsonFilename,
      voiceSpec.urls.map((u) => `${u}.json`),
      100,
      true,
      undefined,
      signal,
      true
    );
    const config = JSON.parse(new TextDecoder().decode(configBuf)) as PiperModelConfig;

    // Do not pin 63-114 MB .onnx models in JS RAM; OPFS caches them on disk and Worker holds the session
    const modelBuf = await ensureCachedBuffer(
      onnxFilename,
      voiceSpec.urls,
      1_000_000,
      false,
      (loaded, total) => {
        const info = formatDownloadStatus(`Se descarcă vocea ${shortVoiceName}`, loaded, total);
        onProgress?.(info.label, info.pct !== undefined ? 50 + Math.round(info.pct * 0.35) : undefined);
      },
      signal,
      false
    );

    throwIfAborted(signal);
    onProgress?.(`Se inițializează vocea ${shortVoiceName}...`, 88);
    await yieldToUi();

    const modelBytes = new Uint8Array(modelBuf);
    const sessionPromise = ort.InferenceSession.create(modelBytes, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
      enableCpuMemArena: true,
      enableMemPattern: true
    });

    const session = await raceWithAbortAndTimeout(
      sessionPromise,
      60_000,
      `Încărcarea modelului ${shortVoiceName} a depășit limita de memorie/timp a dispozitivului.`,
      signal
    ).catch((err) => {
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

  onProgress?.('Se analizează fonetica textului...', 90);
  await yieldToUi();

  const sentencePhonemes = await phonemizeBatch(
    chunks,
    config.espeak?.voice || 'ro',
    piperWasmBuf,
    piperDataBuf,
    signal
  );

  const pcms: Float32Array[] = [];
  const sampleRate = config.audio?.sample_rate || 22050;
  const noiseScale = config.inference?.noise_scale ?? 0.667;
  const lengthScale = config.inference?.length_scale ?? 1.0;
  const noiseW = config.inference?.noise_w ?? 0.8;
  const hasSpeakerId = Boolean(
    config.speaker_id_map && Object.keys(config.speaker_id_map).length > 0
  );

  for (let i = 0; i < sentencePhonemes.length; i++) {
    throwIfAborted(signal);
    const pct = 90 + Math.round(((i + 0.5) / sentencePhonemes.length) * 9);
    const baseLabel =
      sentencePhonemes.length > 1
        ? `Se sintetizează (${i + 1}/${sentencePhonemes.length})`
        : `Se sintetizează cu ${shortVoiceName}`;
    onProgress?.(`${baseLabel}...`, pct);
    await yieldToUi();

    const phonemeIds = sentencePhonemes[i];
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

    let elapsedSec = 0;
    const tickTimer = window.setInterval(() => {
      if (signal?.aborted) return;
      elapsedSec += 1;
      onProgress?.(`${baseLabel} · ${elapsedSec}s...`, pct);
    }, 1000);

    let result: { output: { data: Float32Array } };
    try {
      result = await raceWithAbortAndTimeout(
        session.run(feeds),
        150_000,
        'Sinteza audio a depășit timpul maxim pe acest dispozitiv.',
        signal
      );
    } finally {
      window.clearInterval(tickTimer);
    }

    const pcm = result.output.data;
    pcms.push(pcm);

    if (onChunkReady) {
      const chunkWav = new Blob([pcm2wav(pcm, 1, sampleRate)], { type: 'audio/x-wav' });
      onChunkReady(chunkWav, i, sentencePhonemes.length);
    }
  }

  throwIfAborted(signal);

  const totalLength = pcms.reduce((sum, pcm) => sum + pcm.length, 0);
  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (const pcm of pcms) {
    merged.set(pcm, offset);
    offset += pcm.length;
  }

  const fullBlob = new Blob([pcm2wav(merged, 1, sampleRate)], { type: 'audio/x-wav' });
  await writeCachedClip(voiceSpec.id, text, fullBlob);
  return fullBlob;
}
