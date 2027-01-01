import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { Constants, EdgeTTS } from '@andresaya/edge-tts';
import { GoogleGenAI } from '@google/genai';

interface ServerVoiceDef {
  id: string;
  name: string;
  label: string;
  engine: 'edge' | 'gemini';
  lang: 'ro' | 'slav';
}

const GEMINI_TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim() || '';
const audioAi = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const MAX_TEXT_LENGTH = 3500;
const MAX_CHUNK_LENGTH = 1200;
const CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const CACHE_MAX_FILES = 200;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const TTS_TIMEOUT_MS = 25_000;

const CACHE_DIR = path.resolve(os.tmpdir(), 'scriptorium-tts-cache');
const VOCI_DIR = path.resolve(__dirname, 'voci');
const DIST_DIR = path.resolve(__dirname, 'dist');

const EDGE_VOICES: Record<string, ServerVoiceDef> = {
  alina: {
    id: 'alina',
    name: 'ro-RO-AlinaNeural',
    label: 'Alina (Neural — Feminin, ro-RO)',
    engine: 'edge',
    lang: 'ro',
  },
  emil: {
    id: 'emil',
    name: 'ro-RO-EmilNeural',
    label: 'Emil (Neural — Masculin, ro-RO)',
    engine: 'edge',
    lang: 'ro',
  },
  slav: {
    id: 'slav',
    name: 'ru-RU-DmitryNeural',
    label: 'Dmitry (Neural — Slavă / Rusă)',
    engine: 'edge',
    lang: 'slav',
  },
};

const GEMINI_VOICES: Record<string, ServerVoiceDef> = {
  gemini_kore: {
    id: 'gemini_kore',
    name: 'Kore',
    label: 'Kore (Gemini TTS — Feminin, clar)',
    engine: 'gemini',
    lang: 'ro',
  },
  gemini_zephyr: {
    id: 'gemini_zephyr',
    name: 'Zephyr',
    label: 'Zephyr (Gemini TTS — Feminin, cald)',
    engine: 'gemini',
    lang: 'ro',
  },
  gemini_charon: {
    id: 'gemini_charon',
    name: 'Charon',
    label: 'Charon (Gemini TTS — Masculin, narativ)',
    engine: 'gemini',
    lang: 'ro',
  },
  gemini_fenrir: {
    id: 'gemini_fenrir',
    name: 'Fenrir',
    label: 'Fenrir (Gemini TTS — Masculin, profund)',
    engine: 'gemini',
    lang: 'ro',
  },
};

const ALL_SERVER_VOICES: Record<string, ServerVoiceDef> = audioAi
  ? { ...EDGE_VOICES, ...GEMINI_VOICES }
  : { ...EDGE_VOICES };

const ALLOWED_VOCI_FILES = new Set<string>([
  'ro_RO-mihai-medium.onnx',
  'ro_RO-mihai-medium.onnx.json',
  'ro_RO-liana-medium.onnx',
  'ro_RO-liana-medium.onnx.json',
  'ro_RO-liana-high.onnx',
  'ro_RO-liana-high.onnx.json',
  'ro_RO-sanda-medium.onnx',
  'ro_RO-sanda-medium.onnx.json',
  'ro_RO-lili-medium.onnx',
  'ro_RO-lili-medium.onnx.json',
  'ro_RO-raluca-high.onnx',
  'ro_RO-raluca-high.onnx.json',
  'ru_RU-dmitri-medium.onnx',
  'ru_RU-dmitri-medium.onnx.json',
]);

const inFlightSyntheses = new Map<string, Promise<Buffer>>();
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function ensureCacheDir(): void {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

async function pruneCache(): Promise<void> {
  try {
    ensureCacheDir();
    const entries = await fs.promises.readdir(CACHE_DIR, { withFileTypes: true });
    const now = Date.now();
    const files: Array<{ filePath: string; mtimeMs: number }> = [];

    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const fullPath = path.resolve(CACHE_DIR, entry.name);
      if (!fullPath.startsWith(CACHE_DIR + path.sep)) continue;
      try {
        const stat = await fs.promises.stat(fullPath);
        if (entry.name.endsWith('.tmp') && now - stat.mtimeMs > 5 * 60 * 1000) {
          await fs.promises.unlink(fullPath).catch(() => {});
          continue;
        }
        if (now - stat.mtimeMs > CACHE_MAX_AGE_MS) {
          await fs.promises.unlink(fullPath).catch(() => {});
          continue;
        }
        files.push({ filePath: fullPath, mtimeMs: stat.mtimeMs });
      } catch {
        // Ignore transient entry errors
      }
    }

    if (files.length > CACHE_MAX_FILES) {
      files.sort((a, b) => a.mtimeMs - b.mtimeMs);
      const excess = files.slice(0, files.length - CACHE_MAX_FILES);
      await Promise.all(excess.map((f) => fs.promises.unlink(f.filePath).catch(() => {})));
    }
  } catch {
    // Non-fatal cache maintenance error
  }
}

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  if (rateLimitBuckets.size > 2000) {
    for (const [key, bucket] of rateLimitBuckets.entries()) {
      if (bucket.resetAt <= now) {
        rateLimitBuckets.delete(key);
      }
    }
  }
  const existing = rateLimitBuckets.get(clientKey);
  if (!existing || existing.resetAt <= now) {
    rateLimitBuckets.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  existing.count += 1;
  return true;
}

function clampRate(rawRate: unknown): number {
  if (typeof rawRate !== 'number' && typeof rawRate !== 'string') return 0.95;
  const parsed = Number(rawRate);
  if (!Number.isFinite(parsed)) return 0.95;
  return Math.max(0.65, Math.min(1.4, parsed));
}

function normalizeSpeechText(raw: string): { text: string; truncated: boolean } {
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/ş/g, 'ș')
    .replace(/ţ/g, 'ț')
    .replace(/Ş/g, 'Ș')
    .replace(/Ţ/g, 'Ț')
    .replace(/\s+/g, ' ')
    .trim();
  const truncated = cleaned.length > MAX_TEXT_LENGTH;
  return { text: cleaned.slice(0, MAX_TEXT_LENGTH), truncated };
}

function splitSpeechChunks(text: string, maxLen: number): string[] {
  if (text.length <= maxLen) return [text];
  const sentences = text.match(/[^.!?…\n]+[.!?…]*\s*/g) ?? [text];
  const chunks: string[] = [];
  let current = '';

  const flush = () => {
    const trimmed = current.trim();
    if (trimmed) chunks.push(trimmed);
    current = '';
  };

  for (const sentence of sentences) {
    if (current && (current + sentence).length > maxLen) {
      flush();
    }
    if (sentence.length > maxLen) {
      flush();
      for (const word of sentence.split(/\s+/)) {
        if (!word) continue;
        if (current && `${current} ${word}`.length > maxLen) {
          flush();
          current = word.slice(0, maxLen);
        } else {
          current = current ? `${current} ${word}` : word.slice(0, maxLen);
        }
      }
    } else {
      current += sentence;
    }
  }
  flush();
  return chunks.length > 0 ? chunks : [text.slice(0, maxLen)];
}

async function synthesizeEdgeMp3(text: string, voice: ServerVoiceDef, rate: number): Promise<Buffer> {
  const pct = Math.round((rate - 1) * 100);
  const rateStr = `${pct >= 0 ? '+' : ''}${pct}%`;
  const chunks = splitSpeechChunks(text, MAX_CHUNK_LENGTH);
  const buffers: Buffer[] = [];

  for (const chunk of chunks) {
    const tts = new EdgeTTS({ timeout: TTS_TIMEOUT_MS });
    const result = await tts.generate(chunk, voice.name, {
      rate: rateStr,
      outputFormat: Constants.OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
      timeout: TTS_TIMEOUT_MS,
    });
    if (result.audio && result.audio.length > 0) {
      buffers.push(result.audio);
    }
  }

  if (buffers.length === 0) {
    throw new Error('Empty audio payload from TTS service');
  }
  return buffers.length === 1 ? buffers[0] : Buffer.concat(buffers);
}

function parseSampleRate(mimeType?: string): number {
  const match = mimeType?.match(/rate=(\d{4,6})/i);
  const parsed = match ? Number(match[1]) : 24000;
  return Number.isFinite(parsed) && parsed >= 8000 && parsed <= 48000 ? parsed : 24000;
}

function isRiffWav(buf: Buffer): boolean {
  return buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WAVE';
}

function wrapPcmAsWav(pcm: Buffer, sampleRate = 24000, channels = 1, bitsPerSample = 16): Buffer {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function extractWavPcm(buf: Buffer): { pcm: Buffer; sampleRate: number } {
  let offset = 12;
  let sampleRate = 24000;
  while (offset + 8 <= buf.length) {
    const chunkId = buf.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = buf.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    if (chunkId === 'fmt ' && chunkSize >= 16 && dataStart + 12 <= buf.length) {
      const parsedRate = buf.readUInt32LE(dataStart + 4);
      if (parsedRate >= 8000 && parsedRate <= 48000) sampleRate = parsedRate;
    } else if (chunkId === 'data') {
      return { pcm: buf.subarray(dataStart, Math.min(buf.length, dataStart + chunkSize)), sampleRate };
    }
    offset = dataStart + chunkSize + (chunkSize % 2);
  }
  return { pcm: buf.subarray(44), sampleRate };
}

async function synthesizeGeminiWav(text: string, voice: ServerVoiceDef): Promise<Buffer> {
  if (!audioAi) {
    throw new Error('Gemini API key not configured');
  }
  const chunks = splitSpeechChunks(text, MAX_CHUNK_LENGTH);
  const pcmParts: Buffer[] = [];
  let sampleRate = 24000;
  const language = voice.lang === 'slav' ? 'ru-RU' : 'ro-RO';

  for (const chunk of chunks) {
    const controller = new AbortController();
    const timeoutHandle = setTimeout(() => {
      controller.abort(new Error('Gemini TTS request timed out'));
    }, TTS_TIMEOUT_MS);

    let interaction;
    try {
      interaction = await audioAi.interactions.create(
        {
          model: GEMINI_TTS_MODEL,
          input: [
            {
              type: 'text',
              text: chunk,
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                language,
                voice: voice.name,
              },
            ],
          },
          store: false,
        },
        { signal: controller.signal, timeout: TTS_TIMEOUT_MS }
      );
    } catch (err) {
      if (controller.signal.aborted) {
        throw new Error('Gemini TTS request timed out');
      }
      throw err;
    } finally {
      clearTimeout(timeoutHandle);
    }

    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error('Empty audio payload from Gemini TTS');
    }
    const rawBuf = Buffer.from(audio.data, 'base64');
    if (rawBuf.length === 0) {
      throw new Error('Empty audio buffer from Gemini TTS');
    }

    if (isRiffWav(rawBuf)) {
      if (chunks.length === 1) return rawBuf;
      const extracted = extractWavPcm(rawBuf);
      sampleRate = extracted.sampleRate;
      pcmParts.push(extracted.pcm);
    } else {
      sampleRate = parseSampleRate(audio.mime_type);
      pcmParts.push(rawBuf);
    }
  }

  if (pcmParts.length === 0) {
    throw new Error('Empty audio payload from Gemini TTS');
  }
  const pcm = pcmParts.length === 1 ? pcmParts[0] : Buffer.concat(pcmParts);
  return wrapPcmAsWav(pcm, sampleRate, 1, 16);
}

interface SynthesizedAudio {
  buffer: Buffer;
  contentType: string;
}

async function getOrSynthesizeAudio(
  text: string,
  voice: ServerVoiceDef,
  rate: number
): Promise<SynthesizedAudio> {
  const isGemini = voice.engine === 'gemini';
  const ext = isGemini ? 'wav' : 'mp3';
  const contentType = isGemini ? 'audio/wav' : 'audio/mpeg';
  const cacheIdentity = isGemini
    ? `${GEMINI_TTS_MODEL}:${voice.id}:24k:${text}`
    : `${voice.id}:${rate.toFixed(2)}:96k:${text}`;

  const cacheKey = crypto
    .createHash('sha256')
    .update(cacheIdentity)
    .digest('hex')
    .slice(0, 32);

  const cachePath = path.resolve(CACHE_DIR, `${cacheKey}.${ext}`);
  if (!cachePath.startsWith(CACHE_DIR + path.sep)) {
    throw new Error('Invalid cache path');
  }

  try {
    const cached = await fs.promises.readFile(cachePath);
    if (cached.length > 0) {
      const now = new Date();
      void fs.promises.utimes(cachePath, now, now).catch(() => {});
      return { buffer: cached, contentType };
    }
  } catch {
    // Cache miss
  }

  const existingJob = inFlightSyntheses.get(cacheKey);
  if (existingJob) {
    const buffer = await existingJob;
    return { buffer, contentType };
  }

  const job = (async () => {
    const audioBuffer = isGemini
      ? await synthesizeGeminiWav(text, voice)
      : await synthesizeEdgeMp3(text, voice, rate);
    try {
      ensureCacheDir();
      const tmpName = `${cacheKey}.${crypto.randomBytes(6).toString('hex')}.tmp`;
      const tmpPath = path.resolve(CACHE_DIR, tmpName);
      if (tmpPath.startsWith(CACHE_DIR + path.sep)) {
        await fs.promises.writeFile(tmpPath, audioBuffer);
        await fs.promises.rename(tmpPath, cachePath).catch(async () => {
          await fs.promises.unlink(tmpPath).catch(() => {});
        });
      }
      void pruneCache();
    } catch {
      // Serving synthesized audio does not depend on disk cache write succeeding
    }
    return audioBuffer;
  })();

  inFlightSyntheses.set(cacheKey, job);
  try {
    const buffer = await job;
    return { buffer, contentType };
  } finally {
    inFlightSyntheses.delete(cacheKey);
  }
}

async function startServer(): Promise<void> {
  ensureCacheDir();
  void pruneCache();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const voicesDetail = Object.values(ALL_SERVER_VOICES).map(({ id, label, engine }) => ({
    id,
    label,
    engine,
  }));
  const voiceIds = voicesDetail.map((v) => v.id);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, status: 'ready' });
  });

  app.get('/api/tts-status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      server_tts: true,
      gemini_tts: Boolean(audioAi),
      gemini_model: audioAi ? GEMINI_TTS_MODEL : null,
      engine: audioAi ? 'node-edge-tts+gemini-tts' : 'node-edge-tts',
      voices: voiceIds,
      voices_detail: voicesDetail,
      max_chars: MAX_TEXT_LENGTH,
      message: `Server Neural TTS activ (${voiceIds.join(', ')})`,
    });
  });

  app.post('/api/tts', express.json({ limit: '32kb' }), async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Prea multe cereri audio. Încearcă din nou peste un minut.' });
      return;
    }

    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Format de cerere invalid.' });
      return;
    }

    const rawText = (body as Record<string, unknown>).text;
    const rawVoice = (body as Record<string, unknown>).voice;
    const rawRate = (body as Record<string, unknown>).rate;

    if (typeof rawText !== 'string') {
      res.status(400).json({ error: 'Textul trebuie să fie un șir de caractere.' });
      return;
    }

    const { text, truncated } = normalizeSpeechText(rawText);
    if (!text) {
      res.status(400).json({ error: 'Textul este gol.' });
      return;
    }

    const voiceKey = typeof rawVoice === 'string' && rawVoice.trim() ? rawVoice.trim().toLowerCase() : 'alina';
    if (!Object.prototype.hasOwnProperty.call(ALL_SERVER_VOICES, voiceKey)) {
      res.status(400).json({ error: 'Vocea solicitată nu este disponibilă pe server.' });
      return;
    }

    const voice = ALL_SERVER_VOICES[voiceKey];
    const rate = clampRate(rawRate);

    try {
      const { buffer, contentType } = await getOrSynthesizeAudio(text, voice, rate);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (truncated) {
        res.setHeader('X-Text-Truncated', 'true');
        res.setHeader('X-Max-Chars', String(MAX_TEXT_LENGTH));
      }
      res.status(200).send(buffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      const status =
        err && typeof err === 'object' && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      console.error(`[TTS:${voice.engine}] Synthesis failed:`, status || '', msg);

      if (voice.engine === 'gemini') {
        if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(msg)) {
          res.status(429).json({
            error: 'Limita Gemini TTS a fost atinsă momentan. Alege o voce Alina/Emil sau încearcă din nou mai târziu.',
          });
          return;
        }
        if (status === 403 || status === 401 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
          res.status(502).json({
            error: 'Cheia Gemini API din setările serverului nu este validă pentru TTS. Verifică Settings > Secrets.',
          });
          return;
        }
        if (/timed out|timeout|aborted/i.test(msg)) {
          res.status(504).json({
            error: 'Sinteza Gemini TTS a expirat. Încearcă din nou sau alege vocea Alina/Emil.',
          });
          return;
        }
      }

      res.status(502).json({
        error: 'Serviciul vocal nu a răspuns momentan. Încearcă din nou sau folosește altă voce.',
      });
    }
  });

  app.get('/voci/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (typeof filename !== 'string' || !ALLOWED_VOCI_FILES.has(filename)) {
      res.status(404).json({ error: 'Fișier vocal inexistent.' });
      return;
    }
    const resolved = path.resolve(VOCI_DIR, filename);
    if (!resolved.startsWith(VOCI_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Modelul vocal nu este stocat local pe server.' });
      return;
    }
    res.setHeader(
      'Content-Type',
      filename.endsWith('.json') ? 'application/json; charset=utf-8' : 'application/octet-stream'
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err) {
      const errType = (err as { type?: unknown }).type;
      if (errType === 'entity.too.large') {
        res.status(413).json({ error: 'Textul trimis este prea mare.' });
        return;
      }
      if (errType === 'entity.parse.failed') {
        res.status(400).json({ error: 'Format JSON invalid.' });
        return;
      }
    }
    console.error('[API] Unexpected error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Eroare internă de server.' });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint inexistent.' });
  });

  const configureStaticHeaders = (res: Response, filePath: string) => {
    const base = path.basename(filePath);
    if (base === 'sw.js' || base === 'manifest.webmanifest' || base === 'index.html') {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
  };

  const httpServer = http.createServer(app);

  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const disableHmr = process.env.DISABLE_HMR === 'true';
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: disableHmr ? false : { server: httpServer },
          ws: disableHmr ? false : { server: httpServer },
          watch: disableHmr ? null : {},
        },
        appType: 'spa',
      });
      if (disableHmr) {
        app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
          try {
            const result = await vite.transformRequest('/@vite/client');
            if (!result?.code) {
              next();
              return;
            }
            // Vite 8 still runs wsTransport.connect() and assumes ws exists in /@vite/client even when hmr:false and ws:false.
            const patched = result.code
              .replace('await wsTransport.connect(handlers);', 'return;')
              .replace('ws.send(JSON.stringify(data));', 'ws?.send(JSON.stringify(data));');
            res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            res.send(patched);
          } catch {
            next();
          }
        });
      }
      app.use(vite.middlewares);
    } catch (err) {
      if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
        app.use(express.static(DIST_DIR, { setHeaders: configureStaticHeaders }));
        app.get('*', (_req: Request, res: Response) => {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          res.sendFile(path.join(DIST_DIR, 'index.html'));
        });
      } else {
        throw err;
      }
    }
  } else {
    app.use(express.static(DIST_DIR, { setHeaders: configureStaticHeaders }));
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`[Scriptorium] Server activ pe http://${HOST}:${PORT} (voci: ${voiceIds.join(', ')})`);
  });
}

void startServer();
