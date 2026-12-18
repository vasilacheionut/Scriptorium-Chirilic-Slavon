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
    id: 'ro_RO-liana-high',
    label: 'Liana (High · Lent mobil)',
    lang: 'ro',
    sizeHint: '114 MB',
    urls: [
      ...localVoiceUrls('ro_RO-liana-high.onnx'),
      'https://huggingface.co/eduardem/piper-liana-romanian/resolve/main/voices/liana-high/ro_RO-liana-high.onnx'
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
    label: 'Raluca (High · Lent mobil)',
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
let activeWorker: Worker | null = null;
let workerLoadedVoiceId: string | null = null;
let nextRequestId = 1;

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

function terminateActiveWorker(): void {
  if (activeWorker) {
    activeWorker.terminate();
    activeWorker = null;
  }
  workerLoadedVoiceId = null;
}

function getOrCreateWorker(): Worker {
  if (!activeWorker) {
    activeWorker = new Worker(new URL('../workers/piperWorker.ts', import.meta.url), {
      type: 'module'
    });
  }
  return activeWorker;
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
  terminateActiveWorker();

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
    window.setTimeout(resolve, 16);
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

/**
 * Ensures a large binary file (such as a 63-114 MB .onnx voice model) is present in OPFS
 * without holding it in main-thread memory when OPFS is available. Returns an ArrayBuffer
 * ONLY if OPFS was unavailable/failed so the caller can transfer it to the Worker.
 */
async function ensureModelInOpfsOrReturnBuffer(
  filename: string,
  urls: string[],
  minBytes: number,
  onProgress?: (loadedBytes: number, totalBytes: number) => void,
  signal?: AbortSignal
): Promise<{ savedInOpfs: boolean; fallbackBuffer?: ArrayBuffer }> {
  throwIfAborted(signal);

  const dir = await getOpfsSubdir('piper', true);
  if (dir) {
    try {
      const handle = await dir.getFileHandle(filename);
      const file = await handle.getFile();
      if (file.size >= minBytes) {
        return { savedInOpfs: true };
      }
      await dir.removeEntry(filename).catch(() => {});
    } catch {
      await dir.removeEntry(filename).catch(() => {});
    }
  }

  const buf = await fetchBufferWithProgress(urls, minBytes, onProgress, signal);

  if (dir) {
    try {
      const handle = await dir.getFileHandle(filename, { create: true });
      const writable = await handle.createWritable();
      await writable.write(new Blob([buf]));
      await writable.close();
      return { savedInOpfs: true };
    } catch {
      // Fall back to transferring buffer directly to the Worker
    }
  }

  return { savedInOpfs: false, fallbackBuffer: buf };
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

  // Keep the very first chunk short (<= 38 chars) so mobile VITS starts audio quickly,
  // and subsequent chunks <= 58 chars to avoid O(N^2) attention bottlenecks on single-core WASM.
  const clauses = trimmed.match(/[^.!?,;:…\n]+[.!?,;:…]*\s*/g) ?? [trimmed];
  const chunks: string[] = [];
  let current = '';

  const pushCurrent = () => {
    const c = current.trim();
    if (c) chunks.push(c);
    current = '';
  };

  for (const clause of clauses) {
    const limit = chunks.length === 0 ? 38 : 58;
    if (current && (current + clause).length > limit) {
      pushCurrent();
    }
    const activeLimit = chunks.length === 0 ? 38 : 58;
    if (clause.length > activeLimit) {
      pushCurrent();
      let piece = '';
      for (const word of clause.split(/\s+/)) {
        const wordLimit = chunks.length === 0 ? 38 : 58;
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

export async function downloadBrowserPiperVoice(
  voiceId: string,
  onProgress?: (statusText: string, percent?: number) => void,
  signal?: AbortSignal
): Promise<boolean> {
  throwIfAborted(signal);
  const voiceSpec =
    BROWSER_PIPER_VOICES.find((v) => v.id === voiceId) || BROWSER_PIPER_VOICES[0];
  const shortVoiceName = voiceSpec.label.split('(')[0].trim();

  const useSimd = supportsWasmSimd();
  const ortFileName = useSimd ? 'ort-wasm-simd.wasm' : 'ort-wasm.wasm';
  const ortUrls = useSimd ? ORT_SIMD_URLS : ORT_BASIC_URLS;

  onProgress?.('Se pregătește motorul audio ONNX...', 5);
  await ensureModelInOpfsOrReturnBuffer(
    ortFileName,
    ortUrls,
    1_000_000,
    (loaded, total) => {
      const info = formatDownloadStatus('Se descarcă motorul ONNX', loaded, total);
      onProgress?.(info.label, info.pct !== undefined ? Math.round(info.pct * 0.15) : undefined);
    },
    signal
  );

  onProgress?.('Se pregătește dicționarul fonetic...', 18);
  await ensureCachedBuffer(
    'piper_phonemize.wasm',
    PIPER_WASM_URLS,
    100_000,
    false,
    (loaded, total) => {
      const info = formatDownloadStatus('Se descarcă fonemizatorul', loaded, total);
      onProgress?.(info.label, info.pct !== undefined ? 15 + Math.round(info.pct * 0.1) : undefined);
    },
    signal,
    false
  );

  await ensureCachedBuffer(
    'piper_phonemize.data',
    PIPER_DATA_URLS,
    5_000_000,
    false,
    (loaded, total) => {
      const info = formatDownloadStatus('Se descarcă dicționarul fonetic', loaded, total);
      onProgress?.(info.label, info.pct !== undefined ? 25 + Math.round(info.pct * 0.2) : undefined);
    },
    signal,
    false
  );

  const onnxFilename = `${voiceSpec.id}.onnx`;
  const jsonFilename = `${onnxFilename}.json`;

  onProgress?.(`Se descarcă configurația ${shortVoiceName}...`, 48);
  await ensureCachedBuffer(
    jsonFilename,
    voiceSpec.urls.map((u) => `${u}.json`),
    100,
    true,
    undefined,
    signal,
    false
  );

  const modelRes = await ensureModelInOpfsOrReturnBuffer(
    onnxFilename,
    voiceSpec.urls,
    1_000_000,
    (loaded, total) => {
      const info = formatDownloadStatus(`Se descarcă vocea ${shortVoiceName}`, loaded, total);
      onProgress?.(info.label, info.pct !== undefined ? 50 + Math.round(info.pct * 0.48) : undefined);
    },
    signal
  );

  onProgress?.(`Vocea ${shortVoiceName} a fost salvată.`, 100);
  return modelRes.savedInOpfs;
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

  // 0. Instant replay from OPFS clip cache
  const cachedClip = await readCachedClip(voiceSpec.id, text);
  if (cachedClip) {
    onProgress?.(`Redare instantanee din cache (${shortVoiceName})`, 100);
    onChunkReady?.(cachedClip, 0, 1);
    return cachedClip;
  }

  // 1. Ensure ONNX Runtime WASM binary is cached in OPFS (or held for Worker transfer)
  const useSimd = supportsWasmSimd();
  const ortFileName = useSimd ? 'ort-wasm-simd.wasm' : 'ort-wasm.wasm';
  const ortUrls = useSimd ? ORT_SIMD_URLS : ORT_BASIC_URLS;

  let ortWasmBufForTransfer: ArrayBuffer | undefined;
  onProgress?.('Se pregătește motorul audio ONNX...', 5);
  const ortOpfsReady = await ensureModelInOpfsOrReturnBuffer(
    ortFileName,
    ortUrls,
    1_000_000,
    (loaded, total) => {
      const info = formatDownloadStatus('Se descarcă motorul ONNX', loaded, total);
      onProgress?.(info.label, info.pct !== undefined ? Math.round(info.pct * 0.15) : undefined);
    },
    signal
  );
  if (!ortOpfsReady.savedInOpfs) {
    ortWasmBufForTransfer = ortOpfsReady.fallbackBuffer;
  }

  // 2. Ensure Piper phonemizer WASM + eSpeak data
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

  // 3. Ensure selected voice config + ONNX model are in OPFS (or held for transfer if OPFS unavailable)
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

  let modelBufForTransfer: ArrayBuffer | undefined;
  if (workerLoadedVoiceId !== voiceSpec.id) {
    const modelRes = await ensureModelInOpfsOrReturnBuffer(
      onnxFilename,
      voiceSpec.urls,
      1_000_000,
      (loaded, total) => {
        const info = formatDownloadStatus(`Se descarcă vocea ${shortVoiceName}`, loaded, total);
        onProgress?.(info.label, info.pct !== undefined ? 50 + Math.round(info.pct * 0.35) : undefined);
      },
      signal
    );
    if (!modelRes.savedInOpfs) {
      modelBufForTransfer = modelRes.fallbackBuffer;
    }
  }

  // 4. Split & phonemize chunks
  const chunks = splitIntoChunks(text);
  if (chunks.length === 0) {
    throw new Error('Nu există text de citit.');
  }

  onProgress?.('Se analizează fonetica textului...', 86);
  await yieldToUi();

  const phonemeChunks = await phonemizeBatch(
    chunks,
    config.espeak?.voice || 'ro',
    piperWasmBuf,
    piperDataBuf,
    signal
  );

  throwIfAborted(signal);

  // 5. Execute ONNX model inside dedicated Web Worker (zero silent hangs, zero UI freeze)
  const worker = getOrCreateWorker();
  const requestId = nextRequestId++;
  const sampleRate = config.audio?.sample_rate || 22050;
  const pcms: Float32Array[] = new Array(phonemeChunks.length);

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    let currentBaseLabel = `Se inițializează vocea ${shortVoiceName}`;
    let currentPct = 88;
    let elapsedSec = 0;

    onProgress?.(`${currentBaseLabel}...`, currentPct);

    const tickTimer = window.setInterval(() => {
      if (settled || signal?.aborted) return;
      elapsedSec += 1;
      onProgress?.(`${currentBaseLabel} · ${elapsedSec}s...`, currentPct);
    }, 1000);

    let inactivityTimer: number | undefined;
    const resetInactivityTimer = (ms: number, timeoutMessage: string) => {
      if (inactivityTimer !== undefined) window.clearTimeout(inactivityTimer);
      inactivityTimer = window.setTimeout(() => {
        if (settled) return;
        terminateActiveWorker();
        fail(new Error(timeoutMessage));
      }, ms);
    };

    const cleanup = () => {
      window.clearInterval(tickTimer);
      if (inactivityTimer !== undefined) window.clearTimeout(inactivityTimer);
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      worker.removeEventListener('messageerror', onMessageError);
      signal?.removeEventListener('abort', onAbort);
    };

    const succeed = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const onAbort = () => {
      terminateActiveWorker();
      fail(createAbortError());
    };

    const onError = (ev: ErrorEvent) => {
      terminateActiveWorker();
      const detail = ev.message ? ` (${ev.message})` : '';
      fail(new Error(`Motorul vocal din browser s-a oprit${detail}. Încearcă vocea Mihai sau vocea sistemului.`));
    };

    const onMessageError = () => {
      terminateActiveWorker();
      fail(new Error('Comunicarea cu motorul vocal a eșuat pe acest dispozitiv.'));
    };

    const onMessage = (ev: MessageEvent) => {
      const data = ev.data as
        | { type: 'progress'; requestId: number; stage: 'init' | 'chunk'; chunkIndex?: number; chunkTotal?: number }
        | { type: 'chunk'; requestId: number; chunkIndex: number; chunkTotal: number; pcm: Float32Array; sampleRate: number }
        | { type: 'done'; requestId: number }
        | { type: 'error'; requestId: number; message: string };

      if (!data || data.requestId !== requestId || settled) return;

      if (data.type === 'progress') {
        elapsedSec = 0;
        if (data.stage === 'init') {
          currentBaseLabel = `Se inițializează vocea ${shortVoiceName}`;
          currentPct = 88;
          resetInactivityTimer(
            90_000,
            `Încărcarea vocii ${shortVoiceName} a depășit limita de memorie/timp a telefonului.`
          );
        } else {
          const idx = data.chunkIndex ?? 0;
          const total = data.chunkTotal ?? phonemeChunks.length;
          currentBaseLabel =
            total > 1 ? `Se sintetizează (${idx + 1}/${total})` : `Se sintetizează cu ${shortVoiceName}`;
          currentPct = 90 + Math.round(((idx + 0.4) / total) * 9);
          resetInactivityTimer(
            90_000,
            `Vocea ${shortVoiceName} rulează prea lent pe acest dispozitiv. Încearcă Mihai (63 MB) sau vocea sistemului.`
          );
        }
        onProgress?.(`${currentBaseLabel}...`, currentPct);
        return;
      }

      if (data.type === 'chunk') {
        workerLoadedVoiceId = voiceSpec.id;
        pcms[data.chunkIndex] = data.pcm;
        if (onChunkReady) {
          const chunkWav = new Blob([pcm2wav(data.pcm, 1, data.sampleRate || sampleRate)], {
            type: 'audio/x-wav'
          });
          onChunkReady(chunkWav, data.chunkIndex, data.chunkTotal);
        }
        return;
      }

      if (data.type === 'done') {
        workerLoadedVoiceId = voiceSpec.id;
        succeed();
        return;
      }

      if (data.type === 'error') {
        workerLoadedVoiceId = null;
        fail(new Error(data.message || 'Eroare la sinteza vocală în browser.'));
      }
    };

    signal?.addEventListener('abort', onAbort, { once: true });
    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    worker.addEventListener('messageerror', onMessageError);

    resetInactivityTimer(
      90_000,
      `Sinteza vocală cu ${shortVoiceName} a depășit timpul maxim pe acest dispozitiv.`
    );

    const transfer: Transferable[] = [];
    if (ortWasmBufForTransfer) transfer.push(ortWasmBufForTransfer);
    if (modelBufForTransfer) transfer.push(modelBufForTransfer);

    worker.postMessage(
      {
        type: 'synthesize',
        requestId,
        voiceId: voiceSpec.id,
        config,
        phonemeChunks,
        ortWasmFilename: ortFileName,
        ortWasmBuf: ortWasmBufForTransfer,
        modelBuf: modelBufForTransfer,
        useSimd
      },
      transfer
    );
  });

  throwIfAborted(signal);

  const validPcms = pcms.filter((p): p is Float32Array => Boolean(p && p.length > 0));
  const totalLength = validPcms.reduce((sum, pcm) => sum + pcm.length, 0);
  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (const pcm of validPcms) {
    merged.set(pcm, offset);
    offset += pcm.length;
  }

  const fullBlob = new Blob([pcm2wav(merged, 1, sampleRate)], { type: 'audio/x-wav' });
  await writeCachedClip(voiceSpec.id, text, fullBlob);
  return fullBlob;
}
