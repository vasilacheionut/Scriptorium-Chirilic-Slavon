export interface BrowserPiperVoice {
  id: string;
  label: string;
  lang: 'ro' | 'slav';
  sizeHint: string;
  customOnnxUrl?: string;
}

export const BROWSER_PIPER_VOICES: BrowserPiperVoice[] = [
  {
    id: 'ro_RO-mihai-medium',
    label: 'Mihai — Română (Masculin)',
    lang: 'ro',
    sizeHint: '~60 MB'
  },
  {
    id: 'ro_RO-liana-high',
    label: 'Liana — Română (Feminin High)',
    lang: 'ro',
    sizeHint: '~114 MB',
    customOnnxUrl:
      'https://huggingface.co/eduardem/piper-liana-romanian/resolve/main/voices/liana-high/ro_RO-liana-high.onnx'
  },
  {
    id: 'ro_RO-raluca-high',
    label: 'Raluca — Română (Feminin High)',
    lang: 'ro',
    sizeHint: '~114 MB',
    customOnnxUrl:
      'https://huggingface.co/eduardem/piper-tts-romanian/resolve/main/voices/raluca/ro_RO-raluca-high.onnx'
  },
  {
    id: 'ro_RO-sanda-high',
    label: 'Sanda — Română (Feminin High)',
    lang: 'ro',
    sizeHint: '~114 MB',
    customOnnxUrl:
      'https://huggingface.co/eduardem/piper-tts-romanian/resolve/main/voices/sanda-high/ro_RO-sanda-high.onnx'
  },
  {
    id: 'ro_RO-lili-high',
    label: 'Lili — Română (Feminin High)',
    lang: 'ro',
    sizeHint: '~114 MB',
    customOnnxUrl:
      'https://huggingface.co/eduardem/piper-tts-romanian/resolve/main/voices/lili-high/ro_RO-lili-high.onnx'
  },
  {
    id: 'ru_RU-dmitri-medium',
    label: 'Dmitry — Slavă / Rusă (Masculin)',
    lang: 'slav',
    sizeHint: '~60 MB'
  }
];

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
        cached.push(name.replace(/\.onnx$/, ''));
      }
    }
  } catch {
    // Ignore OPFS iteration errors
  }
  return cached;
}

async function ensureOpfsFile(
  dir: FileSystemDirectoryHandle,
  filename: string,
  url: string,
  onProgress?: (pct: number) => void
): Promise<void> {
  try {
    await dir.getFileHandle(filename);
    return;
  } catch {
    // File not cached yet — download it
  }

  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Nu s-a putut descărca modelul vocal (${resp.status}).`);
  }

  const total = Number(resp.headers.get('Content-Length') || 0);
  const reader = resp.body?.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.length;
        if (onProgress && total > 0) {
          onProgress(Math.min(99, Math.round((loaded * 100) / total)));
        }
      }
    }
  } else {
    const buf = new Uint8Array(await resp.arrayBuffer());
    chunks.push(buf);
  }

  const blob = new Blob(chunks as BlobPart[], {
    type: resp.headers.get('Content-Type') || 'application/octet-stream'
  });
  const handle = await dir.getFileHandle(filename, { create: true });
  const writable = await handle.createWritable();
  await writable.write(blob);
  await writable.close();
  onProgress?.(100);
}

export async function synthesizeWithBrowserPiper(
  text: string,
  voiceId: string,
  onProgress?: (statusText: string) => void
): Promise<Blob> {
  const tts = await import('@mintplex-labs/piper-tts-web');
  const voiceSpec = BROWSER_PIPER_VOICES.find((v) => v.id === voiceId);

  if (voiceSpec?.customOnnxUrl) {
    const filename = `${voiceSpec.id}.onnx`;
    const jsonFilename = `${filename}.json`;
    (tts.PATH_MAP as Record<string, string>)[voiceSpec.id] = filename;

    const dir = await getPiperOpfsDir(true);
    if (!dir) {
      throw new Error('Browserul nu suportă stocarea OPFS pentru vocile offline.');
    }

    onProgress?.(`Pregătire voce ${voiceSpec.label}...`);
    await ensureOpfsFile(dir, jsonFilename, `${voiceSpec.customOnnxUrl}.json`);
    await ensureOpfsFile(dir, filename, voiceSpec.customOnnxUrl, (pct) => {
      onProgress?.(`Se descarcă vocea (${pct}%)...`);
    });
  }

  // Fix singleton reuse bug in @mintplex-labs/piper-tts-web when changing voiceId
  if (tts.TtsSession._instance && tts.TtsSession._instance.voiceId !== voiceId) {
    tts.TtsSession._instance = null;
  }

  onProgress?.('Se generează pronunția românească...');
  const wavBlob = await tts.predict(
    {
      text,
      voiceId
    },
    (p) => {
      if (p.total > 0 && p.url !== tts.INFERENCE_PROGRESS_URL) {
        const pct = Math.min(99, Math.round((p.loaded * 100) / p.total));
        onProgress?.(`Se descarcă vocea (${pct}%)...`);
      }
    }
  );

  return wavBlob;
}
