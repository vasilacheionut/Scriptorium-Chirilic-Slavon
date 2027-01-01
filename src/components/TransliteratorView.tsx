import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Columns2,
  Copy,
  Download,
  Pencil,
  RefreshCw,
  Settings2,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
  Volume2
} from 'lucide-react';
import {
  analyzeInterlinear,
  cyrillicToLatin,
  DecodeMode,
  Direction,
  InterlinearToken,
  latinToCyrillic,
  OrthoStyle,
  preparePhoneticForSpeech
} from '../utils/transliteration';
import { EXAMPLES } from '../data/paleography';
import {
  BROWSER_PIPER_VOICES,
  BrowserTtsCacheStats,
  clearBrowserTtsCache,
  downloadBrowserPiperVoice,
  getBrowserTtsCacheStats,
  getCachedBrowserVoiceIds,
  synthesizeWithBrowserPiper
} from '../utils/browserTts';
import { copyToClipboard } from '../utils/clipboard';
import { splitIntoSentences, TextSegment } from '../utils/sentences';
import { VirtualKeyboard } from './VirtualKeyboard';
import { InterlinearPanel } from './InterlinearPanel';
import { ParallelVerifyPanel } from './ParallelVerifyPanel';

interface TransliteratorViewProps {
  inputText: string;
  setInputText: (value: string) => void;
  direction: Direction;
  setDirection: (dir: Direction) => void;
  orthoStyle: OrthoStyle;
  setOrthoStyle: (style: OrthoStyle) => void;
  decodeMode: DecodeMode;
  setDecodeMode: (mode: DecodeMode) => void;
  onOpenNumeral?: (cyrillic: string) => void;
  onNotify: (msg: string) => void;
  followSeed?: { id: number; autoPlay: boolean; label: string } | null;
  onConsumeFollowSeed?: () => void;
}

interface ServerVoiceMeta {
  id: string;
  label: string;
  engine: string;
}

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function countWords(s: string): number {
  const trimmed = s.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export const TransliteratorView: React.FC<TransliteratorViewProps> = ({
  inputText,
  setInputText,
  direction,
  setDirection,
  orthoStyle,
  setOrthoStyle,
  decodeMode,
  setDecodeMode,
  onOpenNumeral,
  onNotify,
  followSeed,
  onConsumeFollowSeed
}) => {
  const [outputView, setOutputView] = useState<'text' | 'follow' | 'interlinear'>('text');
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number | null>(null);
  const [selectedToken, setSelectedToken] = useState<InterlinearToken | null>(null);
  const [isUpper, setIsUpper] = useState<boolean>(true);
  const [pronunciationMode, setPronunciationMode] = useState<'ro' | 'slav'>('ro');
  const [speechRate, setSpeechRate] = useState<number>(0.95);
  const [ttsEngine, setTtsEngine] = useState<'server' | 'piper_browser' | 'system'>('piper_browser');
  const [selectedPiperBrowserVoice, setSelectedPiperBrowserVoice] =
    useState<string>('ro_RO-mihai-medium');
  const [cachedPiperVoices, setCachedPiperVoices] = useState<string[]>([]);
  const [cacheStats, setCacheStats] = useState<BrowserTtsCacheStats>({
    voiceCount: 0,
    clipCount: 0
  });
  const [ttsProgressMsg, setTtsProgressMsg] = useState<string | null>(null);
  const [ttsProgressPct, setTtsProgressPct] = useState<number | null>(null);
  const [ttsErrorMsg, setTtsErrorMsg] = useState<{
    text: string;
    lang: 'ro' | 'slav';
    detail: string;
  } | null>(null);
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedBrowserVoiceIdx, setSelectedBrowserVoiceIdx] = useState<number>(0);
  const [serverVoices, setServerVoices] = useState<ServerVoiceMeta[]>([]);
  const [selectedServerVoice, setSelectedServerVoice] = useState<string>('alina');
  const [hasServerTTS, setHasServerTTS] = useState<boolean>(false);
  const [connectedServerBase, setConnectedServerBase] = useState<string | null>(null);
  const [serverBaseUrl, setServerBaseUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('scriptorium_server_url') || 'http://127.0.0.1:8000';
    } catch {
      return 'http://127.0.0.1:8000';
    }
  });
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isDownloadingVoice, setIsDownloadingVoice] = useState<boolean>(false);
  const [hasPendingAudio, setHasPendingAudio] = useState<boolean>(false);
  const [audioPanelOpen, setAudioPanelOpen] = useState<boolean>(false);
  const [mobileKeyboardOpen, setMobileKeyboardOpen] = useState<boolean>(false);
  const [keyboardLayout, setKeyboardLayout] = useState<'chirilic' | 'romana'>('chirilic');
  const [copiedSlot, setCopiedSlot] = useState<'left' | 'right' | null>(null);
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg'>(() => {
    try {
      const saved = localStorage.getItem('scriptorium_font_scale');
      if (saved === 'sm' || saved === 'lg') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'md';
  });

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const inputTextRef = useRef<string>(inputText);
  inputTextRef.current = inputText;
  const isUpperRef = useRef<boolean>(isUpper);
  isUpperRef.current = isUpper;

  const copyTimerRef = useRef<number | null>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const audioQueueRef = useRef<string[]>([]);
  const pendingQueueRef = useRef<{ urls: string[]; rate: number } | null>(null);
  const isPlayingChunkRef = useRef<boolean>(false);
  const synthesisFinishedRef = useRef<boolean>(true);
  const speechRateRef = useRef<number>(speechRate);
  speechRateRef.current = speechRate;
  const activeSpeechRequestRef = useRef<{ text: string; lang: 'ro' | 'slav' } | null>(null);
  const pendingFollowRef = useRef<{ side: 'left' | 'right'; index: number } | null>(null);
  const activeSentenceIdxRef = useRef<number | null>(null);
  activeSentenceIdxRef.current = activeSentenceIdx;
  const consumedSeedIdRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('scriptorium_font_scale', fontScale);
    } catch {
      // Ignore storage errors
    }
  }, [fontScale]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const deferredInput = useDeferredValue(inputText);

  const outputText = useMemo(() => {
    return direction === 'lat2cyr'
      ? latinToCyrillic(deferredInput, orthoStyle)
      : cyrillicToLatin(deferredInput, decodeMode);
  }, [deferredInput, direction, orthoStyle, decodeMode]);

  const interlinearTokens = useMemo(() => {
    if (outputView !== 'interlinear') return [];
    return analyzeInterlinear(deferredInput, direction, orthoStyle, decodeMode);
  }, [deferredInput, direction, orthoStyle, decodeMode, outputView]);

  const inputSentences = useMemo(() => splitIntoSentences(deferredInput), [deferredInput]);
  const outputSentences = useMemo<TextSegment[]>(() => {
    if (outputView !== 'follow') return [];
    return inputSentences.map((seg) => ({
      ...seg,
      text:
        direction === 'lat2cyr'
          ? latinToCyrillic(seg.text, orthoStyle)
          : cyrillicToLatin(seg.text, decodeMode)
    }));
  }, [inputSentences, direction, orthoStyle, decodeMode, outputView]);

  const stats = useMemo(
    () => ({
      leftChars: inputText.length,
      leftWords: countWords(inputText),
      rightChars: outputText.length,
      rightWords: countWords(outputText)
    }),
    [inputText, outputText]
  );

  const manuscriptTextClass =
    fontScale === 'sm'
      ? 'text-[0.95rem] sm:text-base leading-[1.6]'
      : fontScale === 'lg'
        ? 'text-[1.2rem] sm:text-[1.38rem] leading-[1.78]'
        : 'text-base sm:text-[1.12rem] leading-[1.68]';

  const hasNativeRoVoice = useMemo(
    () => browserVoices.some((v) => v.lang.toLowerCase().startsWith('ro')),
    [browserVoices]
  );

  const activeExampleId = useMemo(() => {
    const trimmed = inputText.trim();
    const match = EXAMPLES.find((e) => e.text === trimmed);
    return match?.id ?? null;
  }, [inputText]);

  const loadBrowserVoices = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const list = window.speechSynthesis.getVoices();
    const sorted = [...list].sort((a, b) => {
      const aRo = a.lang.toLowerCase().startsWith('ro') ? 0 : 1;
      const bRo = b.lang.toLowerCase().startsWith('ro') ? 0 : 1;
      return aRo - bRo;
    });
    setBrowserVoices(sorted);
    if (sorted.length > 0) {
      setSelectedBrowserVoiceIdx(0);
    }
  }, []);

  const refreshCacheInfo = useCallback(async () => {
    const [cached, summary] = await Promise.all([
      getCachedBrowserVoiceIds(),
      getBrowserTtsCacheStats()
    ]);
    setCachedPiperVoices(cached);
    setCacheStats(summary);
  }, []);

  const checkServerTTS = useCallback(
    async (explicitBaseUrl?: string) => {
      const isGitHubPages =
        typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');

      if (isGitHubPages && !explicitBaseUrl) {
        setHasServerTTS(false);
        return false;
      }

      const base = (explicitBaseUrl ?? '').replace(/\/+$/, '');
      if (base) {
        try {
          const parsed = new URL(base);
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            setHasServerTTS(false);
            onNotify('Adresa serverului trebuie să înceapă cu http:// sau https://.');
            return false;
          }
        } catch {
          setHasServerTTS(false);
          onNotify('Adresa serverului PC nu este validă (ex. http://127.0.0.1:8000).');
          return false;
        }
      }
      const statusAbort = new AbortController();
      const timeoutId = window.setTimeout(() => statusAbort.abort(), 4000);
      try {
        const resp = await fetch(`${base}/api/tts-status`, { signal: statusAbort.signal });
        const contentType = resp.headers.get('content-type') || '';
        if (!resp.ok || !contentType.includes('application/json')) {
          setHasServerTTS(false);
          return false;
        }
        const data = await resp.json();
        if (data.server_tts && Array.isArray(data.voices) && data.voices.length > 0) {
          const detailed: ServerVoiceMeta[] = Array.isArray(data.voices_detail)
            ? data.voices_detail
            : data.voices.map((v: string) => ({
                id: v,
                label: v.charAt(0).toUpperCase() + v.slice(1),
                engine: 'server'
              }));
          setServerVoices(detailed);
          setConnectedServerBase(base);
          if (base) {
            setServerBaseUrl(base);
            try {
              localStorage.setItem('scriptorium_server_url', base);
            } catch {
              // Ignore
            }
          }
          setHasServerTTS(true);
          setTtsEngine('server');
          setSelectedServerVoice((prev) =>
            detailed.some((v) => v.id === prev) ? prev : detailed[0].id
          );
          return true;
        }
        setHasServerTTS(false);
        setConnectedServerBase(null);
        return false;
      } catch {
        setHasServerTTS(false);
        setConnectedServerBase(null);
        return false;
      } finally {
        window.clearTimeout(timeoutId);
      }
    },
    [onNotify]
  );

  const stopAudio = useCallback(() => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (currentAudioRef.current) {
      currentAudioRef.current.onended = null;
      currentAudioRef.current.onerror = null;
      currentAudioRef.current.pause();
      currentAudioRef.current.src = '';
      currentAudioRef.current = null;
    }
    for (const url of audioQueueRef.current) {
      URL.revokeObjectURL(url);
    }
    audioQueueRef.current = [];
    if (pendingQueueRef.current) {
      for (const url of pendingQueueRef.current.urls) {
        URL.revokeObjectURL(url);
      }
      pendingQueueRef.current = null;
    }
    isPlayingChunkRef.current = false;
    synthesisFinishedRef.current = true;
    pendingFollowRef.current = null;
    setHasPendingAudio(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setTtsProgressMsg(null);
    setTtsProgressPct(null);
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    loadBrowserVoices();
    void refreshCacheInfo();
    void checkServerTTS();
    const synth =
      typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
    if (synth) {
      if (typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', loadBrowserVoices);
      } else {
        synth.onvoiceschanged = loadBrowserVoices;
      }
    }
    return () => {
      if (synth) {
        if (typeof synth.removeEventListener === 'function') {
          synth.removeEventListener('voiceschanged', loadBrowserVoices);
        } else if (synth.onvoiceschanged === loadBrowserVoices) {
          synth.onvoiceschanged = null;
        }
      }
      stopAudio();
    };
  }, [checkServerTTS, loadBrowserVoices, refreshCacheInfo, stopAudio]);

  const pumpAudioQueue = async (rate: number, activeSignal?: AbortSignal) => {
    if (isPlayingChunkRef.current) return;
    const nextUrl = audioQueueRef.current.shift();
    if (!nextUrl) {
      if (synthesisFinishedRef.current) {
        setIsSpeaking(false);
        setTtsProgressMsg(null);
        setTtsProgressPct(null);
      }
      return;
    }
    if (activeSignal?.aborted) {
      URL.revokeObjectURL(nextUrl);
      return;
    }

    isPlayingChunkRef.current = true;
    const audio = currentAudioRef.current ?? new Audio();
    currentAudioRef.current = audio;
    audio.muted = false;
    audio.volume = 1;
    audio.src = nextUrl;
    audio.playbackRate = rate;
    audio.preservesPitch = true;

    const finishChunk = () => {
      URL.revokeObjectURL(nextUrl);
      isPlayingChunkRef.current = false;
      if (!activeSignal?.aborted) {
        void pumpAudioQueue(speechRateRef.current, activeSignal);
      }
    };

    audio.onended = finishChunk;
    audio.onerror = finishChunk;

    try {
      await audio.play();
    } catch (err) {
      isPlayingChunkRef.current = false;
      if (err instanceof Error && err.name === 'NotAllowedError') {
        const remaining = [nextUrl, ...audioQueueRef.current];
        audioQueueRef.current = [];
        pendingQueueRef.current = { urls: remaining, rate };
        setHasPendingAudio(true);
        setIsSpeaking(false);
        setTtsProgressPct(null);
        setTtsProgressMsg('Audio pregătit — apasă «Redă audio».');
        return;
      }
      URL.revokeObjectURL(nextUrl);
      void pumpAudioQueue(speechRateRef.current, activeSignal);
    }
  };

  const playPendingAudio = async () => {
    const pendingFollow = pendingFollowRef.current;
    if (pendingFollow) {
      pendingFollowRef.current = null;
      setHasPendingAudio(false);
      setTtsProgressMsg(null);
      void startFollowAlong(pendingFollow.side, pendingFollow.index);
      return;
    }
    const pending = pendingQueueRef.current;
    if (!pending || pending.urls.length === 0) return;
    pendingQueueRef.current = null;
    setHasPendingAudio(false);
    audioQueueRef.current.push(...pending.urls);
    setIsSpeaking(true);
    setTtsProgressMsg(null);
    await pumpAudioQueue(pending.rate, ttsAbortRef.current?.signal);
  };

  const speakWithSystemVoice = (textToRead: string, langMode: 'ro' | 'slav') => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onNotify('Redarea vocală nu este suportată în acest browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(textToRead);
    if (langMode === 'slav') {
      const slavVoice = browserVoices.find(
        (v) => v.lang.toLowerCase().startsWith('ru') || v.lang.toLowerCase().startsWith('bg')
      );
      if (slavVoice) utter.voice = slavVoice;
      utter.lang = 'ru-RU';
    } else {
      const roVoice = browserVoices[selectedBrowserVoiceIdx]?.lang.toLowerCase().startsWith('ro')
        ? browserVoices[selectedBrowserVoiceIdx]
        : browserVoices.find((v) => v.lang.toLowerCase().startsWith('ro'));
      if (roVoice) utter.voice = roVoice;
      utter.lang = 'ro-RO';
    }
    utter.rate = speechRate;
    utter.onstart = () => setIsSpeaking(true);
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const speakText = async (rawText: string, langMode: 'ro' | 'slav') => {
    if (!rawText.trim()) {
      onNotify('Nu există text de citit.');
      return;
    }
    stopAudio();
    setTtsErrorMsg(null);

    try {
      const primer = new Audio(SILENT_WAV_DATA_URI);
      primer.volume = 0;
      currentAudioRef.current = primer;
      void primer.play().catch(() => {});
    } catch {
      // Ignore audio primer error
    }

    const controller = new AbortController();
    ttsAbortRef.current = controller;
    const textToRead = preparePhoneticForSpeech(rawText, langMode, decodeMode);
    activeSpeechRequestRef.current = { text: textToRead, lang: langMode };

    if (ttsEngine === 'server' && hasServerTTS) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        onNotify('Ești offline — folosesc vocea locală Piper din browser.');
      } else {
        const selectedMeta = serverVoices.find((v) => v.id === selectedServerVoice);
        const voiceToUse =
          langMode === 'slav' && selectedMeta?.engine !== 'gemini' ? 'slav' : selectedServerVoice;
        const base = (connectedServerBase ?? '').replace(/\/+$/, '');
        const activeMeta = serverVoices.find((v) => v.id === voiceToUse);
        const activeVoiceLabel = activeMeta?.label.split('(')[0].trim() || voiceToUse;
        const isGeminiVoice = activeMeta?.engine === 'gemini';
        try {
          setIsSpeaking(true);
          synthesisFinishedRef.current = false;
          setTtsProgressMsg(
            isGeminiVoice
              ? `Se generează audio cu Gemini TTS (${activeVoiceLabel})...`
              : `Se generează audio pe server (${activeVoiceLabel})...`
          );
          setTtsProgressPct(45);
          const resp = await fetch(`${base}/api/tts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: textToRead, voice: voiceToUse, rate: speechRate }),
            signal: controller.signal
          });
          if (!resp.ok) {
            const errPayload = (await resp.json().catch(() => null)) as { error?: string } | null;
            throw new Error(errPayload?.error || 'Eroare server TTS');
          }
          const wasTruncated = resp.headers.get('X-Text-Truncated') === 'true';
          const maxChars = resp.headers.get('X-Max-Chars') || '3500';
          const blob = await resp.blob();
          if (controller.signal.aborted) return;
          synthesisFinishedRef.current = true;
          setTtsProgressMsg(null);
          setTtsProgressPct(null);
          if (wasTruncated) {
            onNotify(`Textul depășește ${maxChars} caractere — se redă primul fragment.`);
          }
          audioQueueRef.current.push(URL.createObjectURL(blob));
          await pumpAudioQueue(isGeminiVoice ? speechRate : 1.0, controller.signal);
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            synthesisFinishedRef.current = true;
            setIsSpeaking(false);
            setTtsProgressMsg(null);
            setTtsProgressPct(null);
            return;
          }
          synthesisFinishedRef.current = true;
          setIsSpeaking(false);
          setTtsProgressMsg(null);
          setTtsProgressPct(null);
          if (isGeminiVoice) {
            const detail =
              err instanceof Error && err.message
                ? err.message
                : 'Vocea Gemini TTS nu a răspuns momentan. Alege Alina/Emil sau încearcă din nou.';
            setTtsErrorMsg({ text: textToRead, lang: langMode, detail });
            return;
          }
          const fallbackLabel =
            connectedServerBase === ''
              ? 'Serverul vocal nu a răspuns; trec pe vocea românească Piper din browser.'
              : 'Serverul PC nu a răspuns; trec pe vocea românească Piper din browser.';
          onNotify(fallbackLabel);
        }
      }
    }

    if (ttsEngine === 'piper_browser' || (ttsEngine === 'server' && !hasServerTTS)) {
      const piperVoiceId =
        langMode === 'slav' ? 'ru_RU-dmitri-medium' : selectedPiperBrowserVoice;
      try {
        setIsSpeaking(true);
        synthesisFinishedRef.current = false;

        await synthesizeWithBrowserPiper(
          textToRead,
          piperVoiceId,
          (status, pct) => {
            if (!controller.signal.aborted) {
              setTtsProgressMsg(status);
              if (pct !== undefined) setTtsProgressPct(pct);
            }
          },
          controller.signal,
          (chunkBlob) => {
            if (controller.signal.aborted) return;
            audioQueueRef.current.push(URL.createObjectURL(chunkBlob));
            void pumpAudioQueue(speechRateRef.current, controller.signal);
          }
        );

        if (controller.signal.aborted) return;
        synthesisFinishedRef.current = true;
        void refreshCacheInfo();

        if (!isPlayingChunkRef.current && audioQueueRef.current.length === 0) {
          setIsSpeaking(false);
        }
        setTtsProgressMsg(null);
        setTtsProgressPct(null);
        return;
      } catch (err) {
        synthesisFinishedRef.current = true;
        if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
          setIsSpeaking(false);
          setTtsProgressMsg(null);
          setTtsProgressPct(null);
          return;
        }
        setIsSpeaking(false);
        setTtsProgressMsg(null);
        setTtsProgressPct(null);
        const msg = err instanceof Error ? err.message : 'Eroare la sinteza vocală în browser.';
        setTtsErrorMsg({ text: textToRead, lang: langMode, detail: msg });
        return;
      }
    }

    if (controller.signal.aborted) return;
    speakWithSystemVoice(textToRead, langMode);
  };

  const playBlobAndWait = (
    blob: Blob,
    rate: number,
    signal: AbortSignal
  ): Promise<'ended' | 'aborted' | 'blocked' | 'error'> => {
    return new Promise((resolve) => {
      if (signal.aborted) {
        resolve('aborted');
        return;
      }
      const url = URL.createObjectURL(blob);
      const audio = currentAudioRef.current ?? new Audio();
      currentAudioRef.current = audio;
      audio.muted = false;
      audio.volume = 1;
      audio.src = url;
      audio.playbackRate = rate;
      audio.preservesPitch = true;

      let settled = false;
      const done = (status: 'ended' | 'aborted' | 'blocked' | 'error') => {
        if (settled) return;
        settled = true;
        signal.removeEventListener('abort', onAbort);
        audio.onended = null;
        audio.onerror = null;
        URL.revokeObjectURL(url);
        resolve(status);
      };

      const onAbort = () => {
        audio.pause();
        done('aborted');
      };

      signal.addEventListener('abort', onAbort, { once: true });
      audio.onended = () => done('ended');
      audio.onerror = () => done('error');

      audio.play().catch((err) => {
        if (signal.aborted) {
          done('aborted');
        } else if (err instanceof Error && err.name === 'NotAllowedError') {
          done('blocked');
        } else {
          done('error');
        }
      });
    });
  };

  const speakSentenceWithSystem = (
    textToRead: string,
    langMode: 'ro' | 'slav',
    signal: AbortSignal
  ): Promise<'ended' | 'aborted'> => {
    return new Promise((resolve) => {
      if (signal.aborted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve('aborted');
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(textToRead);
      if (langMode === 'slav') {
        const slavVoice = browserVoices.find(
          (v) => v.lang.toLowerCase().startsWith('ru') || v.lang.toLowerCase().startsWith('bg')
        );
        if (slavVoice) utter.voice = slavVoice;
        utter.lang = 'ru-RU';
      } else {
        const roVoice = browserVoices[selectedBrowserVoiceIdx]?.lang.toLowerCase().startsWith('ro')
          ? browserVoices[selectedBrowserVoiceIdx]
          : browserVoices.find((v) => v.lang.toLowerCase().startsWith('ro'));
        if (roVoice) utter.voice = roVoice;
        utter.lang = 'ro-RO';
      }
      utter.rate = speechRateRef.current;

      let settled = false;
      const done = (status: 'ended' | 'aborted') => {
        if (settled) return;
        settled = true;
        signal.removeEventListener('abort', onAbort);
        resolve(status);
      };
      const onAbort = () => {
        window.speechSynthesis.cancel();
        done('aborted');
      };
      signal.addEventListener('abort', onAbort, { once: true });
      utter.onend = () => done('ended');
      utter.onerror = () => done(signal.aborted ? 'aborted' : 'ended');
      window.speechSynthesis.speak(utter);
    });
  };

  const startFollowAlong = async (side: 'left' | 'right', startIdx = 0) => {
    const rawSource = inputTextRef.current;
    const baseSegments = splitIntoSentences(rawSource);
    if (baseSegments.length === 0) {
      onNotify('Nu există text de citit.');
      return;
    }

    const safeStart = Math.max(0, Math.min(startIdx, baseSegments.length - 1));
    const readingCyrillic =
      (side === 'left' && direction === 'cyr2lat') || (side === 'right' && direction === 'lat2cyr');
    const langMode: 'ro' | 'slav' = readingCyrillic ? pronunciationMode : 'ro';
    const targetTexts = baseSegments.map((seg) => {
      const display =
        side === 'left'
          ? seg.text
          : direction === 'lat2cyr'
            ? latinToCyrillic(seg.text, orthoStyle)
            : cyrillicToLatin(seg.text, decodeMode);
      return preparePhoneticForSpeech(display, langMode, decodeMode);
    });

    stopAudio();
    setTtsErrorMsg(null);
    setOutputView('follow');
    setActiveSentenceIdx(safeStart);

    try {
      const primer = new Audio(SILENT_WAV_DATA_URI);
      primer.volume = 0;
      currentAudioRef.current = primer;
      void primer.play().catch(() => {});
    } catch {
      // Ignore primer errors
    }

    const controller = new AbortController();
    ttsAbortRef.current = controller;
    setIsSpeaking(true);

    let activeEngine: 'server' | 'piper_browser' | 'system' =
      ttsEngine === 'server' && !hasServerTTS ? 'piper_browser' : ttsEngine;

    if (activeEngine === 'server' && typeof navigator !== 'undefined' && !navigator.onLine) {
      onNotify('Ești offline — folosesc vocea locală Piper din browser.');
      activeEngine = 'piper_browser';
    }

    // 1. Server TTS (Edge + Gemini) with parallel next-sentence prefetching
    if (activeEngine === 'server') {
      const selectedMeta = serverVoices.find((v) => v.id === selectedServerVoice);
      const voiceToUse =
        langMode === 'slav' && selectedMeta?.engine !== 'gemini' ? 'slav' : selectedServerVoice;
      const base = (connectedServerBase ?? '').replace(/\/+$/, '');
      const activeMeta = serverVoices.find((v) => v.id === voiceToUse);
      const activeVoiceLabel = activeMeta?.label.split('(')[0].trim() || voiceToUse;
      const isGeminiVoice = activeMeta?.engine === 'gemini';

      const fetchSentenceBlob = async (idx: number): Promise<Blob> => {
        const resp = await fetch(`${base}/api/tts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: targetTexts[idx],
            voice: voiceToUse,
            rate: speechRateRef.current
          }),
          signal: controller.signal
        });
        if (!resp.ok) {
          const errPayload = (await resp.json().catch(() => null)) as { error?: string } | null;
          throw new Error(errPayload?.error || 'Eroare server TTS');
        }
        return resp.blob();
      };

      let prefetchedIdx = -1;
      let prefetchedPromise: Promise<Blob> | null = null;
      let fellBackToPiper = false;
      let resumeIdx = safeStart;

      for (let i = safeStart; i < targetTexts.length; i++) {
        if (controller.signal.aborted) break;
        const sentenceText = targetTexts[i];
        if (!sentenceText) continue;

        setActiveSentenceIdx(i);
        activeSpeechRequestRef.current = { text: sentenceText, lang: langMode };
        setTtsProgressMsg(
          isGeminiVoice
            ? `Gemini TTS (${activeVoiceLabel}) · Fraza ${i + 1} / ${targetTexts.length}`
            : `${activeVoiceLabel} · Fraza ${i + 1} / ${targetTexts.length}`
        );
        setTtsProgressPct(Math.round(((i + 1) / targetTexts.length) * 100));

        try {
          const currentPromise =
            prefetchedIdx === i && prefetchedPromise ? prefetchedPromise : fetchSentenceBlob(i);
          const blob = await currentPromise;
          if (controller.signal.aborted) break;

          // Prefetch next sentence concurrently while this sentence plays
          if (i + 1 < targetTexts.length && targetTexts[i + 1]) {
            prefetchedIdx = i + 1;
            prefetchedPromise = fetchSentenceBlob(i + 1).catch(() => {
              // Retry lazily on the next loop step
              prefetchedIdx = -1;
              return Promise.reject(new Error('prefetch_failed'));
            });
            prefetchedPromise.catch(() => {});
          }

          const status = await playBlobAndWait(
            blob,
            isGeminiVoice ? speechRateRef.current : 1.0,
            controller.signal
          );
          if (status === 'aborted') break;
          if (status === 'blocked') {
            pendingFollowRef.current = { side, index: i };
            setHasPendingAudio(true);
            setIsSpeaking(false);
            setTtsProgressPct(null);
            setTtsProgressMsg(`Fraza ${i + 1} pregătită — apasă «Redă audio».`);
            return;
          }
        } catch (err) {
          if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
            break;
          }
          if (isGeminiVoice) {
            const detail =
              err instanceof Error && err.message
                ? err.message
                : 'Vocea Gemini TTS nu a răspuns momentan. Alege Alina/Emil sau încearcă din nou.';
            setIsSpeaking(false);
            setTtsProgressMsg(null);
            setTtsProgressPct(null);
            setTtsErrorMsg({ text: sentenceText, lang: langMode, detail });
            return;
          }
          onNotify('Serverul vocal nu a răspuns; continui cu vocea Piper din browser.');
          fellBackToPiper = true;
          resumeIdx = i;
          break;
        }
      }

      if (!fellBackToPiper) {
        if (!controller.signal.aborted) {
          setIsSpeaking(false);
          setTtsProgressMsg(null);
          setTtsProgressPct(null);
        }
        return;
      }
      activeEngine = 'piper_browser';
      if (resumeIdx > safeStart) {
        setActiveSentenceIdx(resumeIdx);
      }
    }

    // 2. Piper Neural (in browser) sentence by sentence
    if (activeEngine === 'piper_browser') {
      const piperVoiceId =
        langMode === 'slav' ? 'ru_RU-dmitri-medium' : selectedPiperBrowserVoice;
      const startIndex = activeSentenceIdxRef.current ?? safeStart;

      for (let i = startIndex; i < targetTexts.length; i++) {
        if (controller.signal.aborted) break;
        const sentenceText = targetTexts[i];
        if (!sentenceText) continue;

        setActiveSentenceIdx(i);
        activeSpeechRequestRef.current = { text: sentenceText, lang: langMode };
        setTtsProgressMsg(`Piper Neural · Fraza ${i + 1} / ${targetTexts.length}`);
        setTtsProgressPct(Math.round(((i + 1) / targetTexts.length) * 100));

        const sentenceBlobs: Blob[] = [];
        try {
          await synthesizeWithBrowserPiper(
            sentenceText,
            piperVoiceId,
            (status, pct) => {
              if (!controller.signal.aborted && pct !== undefined && pct < 100) {
                setTtsProgressMsg(`${status} (fraza ${i + 1}/${targetTexts.length})`);
                setTtsProgressPct(pct);
              }
            },
            controller.signal,
            (chunkBlob) => {
              sentenceBlobs.push(chunkBlob);
            }
          );
          if (controller.signal.aborted) break;
          void refreshCacheInfo();

          for (const blob of sentenceBlobs) {
            const status = await playBlobAndWait(
              blob,
              speechRateRef.current,
              controller.signal
            );
            if (status === 'aborted') return;
            if (status === 'blocked') {
              pendingFollowRef.current = { side, index: i };
              setHasPendingAudio(true);
              setIsSpeaking(false);
              setTtsProgressPct(null);
              setTtsProgressMsg(`Fraza ${i + 1} pregătită — apasă «Redă audio».`);
              return;
            }
          }
        } catch (err) {
          if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
            break;
          }
          setIsSpeaking(false);
          setTtsProgressMsg(null);
          setTtsProgressPct(null);
          const msg = err instanceof Error ? err.message : 'Eroare la sinteza vocală în browser.';
          setTtsErrorMsg({ text: sentenceText, lang: langMode, detail: msg });
          return;
        }
      }

      if (!controller.signal.aborted) {
        setIsSpeaking(false);
        setTtsProgressMsg(null);
        setTtsProgressPct(null);
      }
      return;
    }

    // 3. System voice (speechSynthesis) chained per sentence
    for (let i = safeStart; i < targetTexts.length; i++) {
      if (controller.signal.aborted) break;
      const sentenceText = targetTexts[i];
      if (!sentenceText) continue;

      setActiveSentenceIdx(i);
      activeSpeechRequestRef.current = { text: sentenceText, lang: langMode };
      setTtsProgressMsg(`Voce sistem · Fraza ${i + 1} / ${targetTexts.length}`);
      setTtsProgressPct(Math.round(((i + 1) / targetTexts.length) * 100));

      const status = await speakSentenceWithSystem(sentenceText, langMode, controller.signal);
      if (status === 'aborted') break;
    }

    if (!controller.signal.aborted) {
      setIsSpeaking(false);
      setTtsProgressMsg(null);
      setTtsProgressPct(null);
    }
  };

  const handleDownloadSelectedPiperVoice = async () => {
    if (isDownloadingVoice) {
      ttsAbortRef.current?.abort();
      return;
    }
    stopAudio();
    setTtsErrorMsg(null);
    const controller = new AbortController();
    ttsAbortRef.current = controller;
    setIsDownloadingVoice(true);
    const voiceSpec = BROWSER_PIPER_VOICES.find((v) => v.id === selectedPiperBrowserVoice);
    const shortName = voiceSpec ? voiceSpec.label.split('(')[0].trim() : 'vocea';
    try {
      const saved = await downloadBrowserPiperVoice(
        selectedPiperBrowserVoice,
        (status, pct) => {
          if (!controller.signal.aborted) {
            setTtsProgressMsg(status);
            if (pct !== undefined) setTtsProgressPct(pct);
          }
        },
        controller.signal
      );
      await refreshCacheInfo();
      if (!controller.signal.aborted) {
        setTtsProgressMsg(null);
        setTtsProgressPct(null);
        onNotify(
          saved
            ? `Vocea ${shortName} a fost descărcată și salvată în browser.`
            : `Vocea ${shortName} a fost descărcată (browserul nu permite stocare persistentă OPFS).`
        );
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        const msg = err instanceof Error ? err.message : 'Eroare la descărcarea vocii.';
        onNotify(`Descărcarea vocii ${shortName} a eșuat: ${msg}`);
      }
      setTtsProgressMsg(null);
      setTtsProgressPct(null);
    } finally {
      setIsDownloadingVoice(false);
    }
  };

  const handleCopy = async (text: string, label: string, slot: 'left' | 'right') => {
    if (!text) {
      onNotify('Nu există text de copiat.');
      return;
    }
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedSlot(slot);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedSlot(null), 1800);
      onNotify(label);
    } else {
      onNotify('Nu s-a putut copia automat în clipboard.');
    }
  };

  const handleExportTxt = () => {
    if (!outputText.trim()) {
      onNotify('Nu există rezultat de exportat.');
      return;
    }
    const content = [
      'SCRIPTORIUM CHIRILIC & SLAVON — EXPORT TEXT',
      `Direcție: ${direction === 'lat2cyr' ? 'Română → Chirilică' : 'Chirilică / Slavonă → Română'}`,
      '------------------------------------------------------------',
      '',
      'TEXT SURSĂ:',
      inputText,
      '',
      'REZULTAT TRANSLITERAT:',
      outputText
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'scriptorium-transliterare.txt';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify('Fișierul text a fost descărcat.');
  };

  const handleSwap = () => {
    const nextDir: Direction = direction === 'lat2cyr' ? 'cyr2lat' : 'lat2cyr';
    if (nextDir === 'cyr2lat') {
      setDecodeMode(orthoStyle === 'slavon' ? 'slavonic' : 'romanian');
    }
    if (outputText.trim()) {
      setInputText(outputText);
    }
    setDirection(nextDir);
    setSelectedToken(null);
    setActiveSentenceIdx(null);
    setTtsErrorMsg(null);
  };

  const swapRef = useRef(handleSwap);
  swapRef.current = handleSwap;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        swapRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const insertCharAtCursor = useCallback(
    (ch: string, exact = false) => {
      const current = inputTextRef.current;
      const disp =
        exact || !isUpperRef.current || ch === '҃' || ch === '҂' ? ch : ch.toUpperCase();
      const el = inputRef.current;
      if (!el) {
        setInputText(current + disp);
        return;
      }
      const start = el.selectionStart ?? current.length;
      const end = el.selectionEnd ?? current.length;
      const nextVal = current.slice(0, start) + disp + current.slice(end);
      setInputText(nextVal);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + disp.length, start + disp.length);
      });
    },
    [setInputText]
  );

  const backspaceAtCursor = useCallback(() => {
    const current = inputTextRef.current;
    if (!current) return;
    const el = inputRef.current;
    if (!el) {
      setInputText(Array.from(current).slice(0, -1).join(''));
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    if (start !== end) {
      const nextVal = current.slice(0, start) + current.slice(end);
      setInputText(nextVal);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start, start);
      });
      return;
    }
    if (start === 0) return;
    const before = Array.from(current.slice(0, start));
    before.pop();
    const newBefore = before.join('');
    setInputText(newBefore + current.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(newBefore.length, newBefore.length);
    });
  }, [setInputText]);

  const speakTextRef = useRef(speakText);
  speakTextRef.current = speakText;
  const pronunciationModeRef = useRef(pronunciationMode);
  pronunciationModeRef.current = pronunciationMode;
  const directionRef = useRef(direction);
  directionRef.current = direction;

  const toggleUpper = useCallback(() => setIsUpper((v) => !v), []);
  const toggleMobileKeyboard = useCallback(() => setMobileKeyboardOpen((v) => !v), []);
  const speakRightToken = useCallback((txt: string) => {
    const lang: 'ro' | 'slav' =
      directionRef.current === 'lat2cyr' ? pronunciationModeRef.current : 'ro';
    void speakTextRef.current(txt, lang);
  }, []);

  const startFollowAlongRef = useRef(startFollowAlong);
  startFollowAlongRef.current = startFollowAlong;

  const preferredFollowSide: 'left' | 'right' =
    pronunciationMode === 'slav'
      ? direction === 'lat2cyr'
        ? 'right'
        : 'left'
      : direction === 'lat2cyr'
        ? 'left'
        : 'right';

  const handleSelectSentence = useCallback(
    (idx: number) => {
      void startFollowAlongRef.current(preferredFollowSide, idx);
    },
    [preferredFollowSide]
  );

  useEffect(() => {
    if (!followSeed || consumedSeedIdRef.current === followSeed.id) return;
    consumedSeedIdRef.current = followSeed.id;
    setOutputView('follow');
    setPronunciationMode('ro');
    setSelectedToken(null);
    setActiveSentenceIdx(0);
    setTtsErrorMsg(null);
    onConsumeFollowSeed?.();
    if (followSeed.autoPlay) {
      const timer = window.setTimeout(() => {
        void startFollowAlongRef.current('left', 0);
      }, 120);
      return () => window.clearTimeout(timer);
    } else {
      onNotify(`Povestirea „${followSeed.label}” a fost încărcată.`);
    }
  }, [followSeed, onConsumeFollowSeed, onNotify]);

  const unifiedVoiceValue = useMemo(() => {
    if (ttsEngine === 'server' && hasServerTTS) {
      return `server:${selectedServerVoice}`;
    }
    if (ttsEngine === 'piper_browser') {
      return `piper:${selectedPiperBrowserVoice}`;
    }
    return `system:${selectedBrowserVoiceIdx}`;
  }, [
    ttsEngine,
    hasServerTTS,
    selectedServerVoice,
    selectedPiperBrowserVoice,
    selectedBrowserVoiceIdx
  ]);

  const handleUnifiedVoiceChange = useCallback((value: string) => {
    const sep = value.indexOf(':');
    if (sep === -1) return;
    const prefix = value.slice(0, sep);
    const id = value.slice(sep + 1);
    setTtsErrorMsg(null);
    if (prefix === 'server') {
      setTtsEngine('server');
      setSelectedServerVoice(id);
    } else if (prefix === 'piper') {
      setTtsEngine('piper_browser');
      setSelectedPiperBrowserVoice(id);
    } else if (prefix === 'system') {
      setTtsEngine('system');
      setSelectedBrowserVoiceIdx(Number(id) || 0);
    }
  }, []);

  const showPronunciationToggle = direction === 'cyr2lat' || orthoStyle === 'slavon';
  const leftPanelTitle =
    direction === 'lat2cyr' ? 'Română (Alfabet Latin)' : 'Chirilică / Slavonă';
  const rightPanelTitle =
    direction === 'lat2cyr'
      ? orthoStyle === 'slavon'
        ? 'Chirilică (Stil Slavon)'
        : orthoStyle === 'tranzitie'
          ? 'Alfabet de Tranziție'
          : 'Chirilică Românească'
      : 'Transliterare în Română';
  const SPEED_OPTIONS = [0.85, 0.95, 1.0, 1.15];

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0">
      {/* Compact Unified Workspace Control Deck */}
      <section className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl p-3.5 sm:p-4 space-y-3 min-w-0">
        {/* Row 1: Direction + Swap + Orthography / Decode */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto min-w-0">
            <div
              role="group"
              aria-label="Direcție transliterare"
              className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto p-1 bg-[var(--bg-paper-muted)] rounded-lg border border-[var(--border-hairline)] gap-0.5"
            >
              <button
                type="button"
                onClick={() => setDirection('lat2cyr')}
                aria-pressed={direction === 'lat2cyr'}
                className={`text-center px-3 sm:px-4 py-2 min-h-[42px] sm:min-h-[36px] text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  direction === 'lat2cyr'
                    ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                }`}
              >
                Română → Chirilică
              </button>
              <button
                type="button"
                onClick={() => setDirection('cyr2lat')}
                aria-pressed={direction === 'cyr2lat'}
                className={`text-center px-3 sm:px-4 py-2 min-h-[42px] sm:min-h-[36px] text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  direction === 'cyr2lat'
                    ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                }`}
              >
                <span className="sm:hidden">Chirilică → RO</span>
                <span className="hidden sm:inline">Chirilică / Slavonă → Română</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSwap}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-3.5 py-2 min-h-[42px] sm:min-h-[40px] text-sm font-medium border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper-inset)] text-[var(--ink)] hover:border-[var(--accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98]"
              title="Interschimbă textele și inversează direcția (Ctrl+Shift+S)"
            >
              <ArrowLeftRight className="w-4 h-4 text-[var(--accent)]" />
              <span>Interschimbă</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto min-w-0">
            {direction === 'lat2cyr' ? (
              <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 text-sm text-[var(--ink-secondary)] w-full sm:w-auto min-w-0">
                <span className="font-medium whitespace-nowrap text-xs sm:text-sm">Ortografie:</span>
                <select
                  value={orthoStyle}
                  onChange={(e) => setOrthoStyle(e.target.value as OrthoStyle)}
                  className="w-full sm:w-auto min-w-0 max-w-full px-3 py-2 min-h-[42px] sm:min-h-[40px] text-sm bg-[var(--bg-paper-inset)] text-[var(--ink)] border border-[var(--border-hairline)] rounded-lg"
                >
                  <option value="clasic">Chirilică Clasică (Coresi / Sec. XVII)</option>
                  <option value="slavon">Stil Slavon (ѡ, і, ѧ, ѫ, ъ final)</option>
                  <option value="tranzitie">Alfabet de Tranziție (1830–1860)</option>
                </select>
              </label>
            ) : (
              <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 text-sm text-[var(--ink-secondary)] w-full sm:w-auto min-w-0">
                <span className="font-medium whitespace-nowrap text-xs sm:text-sm">Decodare:</span>
                <select
                  value={decodeMode}
                  onChange={(e) => setDecodeMode(e.target.value as DecodeMode)}
                  className="w-full sm:w-auto min-w-0 max-w-full px-3 py-2 min-h-[42px] sm:min-h-[40px] text-sm bg-[var(--bg-paper-inset)] text-[var(--ink)] border border-[var(--border-hairline)] rounded-lg"
                >
                  <option value="romanian">Chirilică Românească (ке→che, ъ→ă)</option>
                  <option value="slavonic">Slavonă Bisericească (ке→ce, fără ъ final)</option>
                </select>
              </label>
            )}
          </div>
        </div>

        {/* Row 2: Always-visible Unified Grouped Voice Picker + Speed + Parallel Mode Toggle */}
        <div className="pt-2.5 border-t border-[var(--border-soft)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 min-w-0">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 min-w-0 flex-1">
            <label className="flex items-center gap-2 text-sm text-[var(--ink-secondary)] w-full sm:w-auto min-w-0">
              <Volume2 className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
              <span className="font-medium whitespace-nowrap text-xs sm:text-sm shrink-0">
                Voce:
              </span>
              <select
                value={unifiedVoiceValue}
                onChange={(e) => handleUnifiedVoiceChange(e.target.value)}
                disabled={isDownloadingVoice}
                aria-label="Alege vocea de citire"
                className="flex-1 sm:flex-none min-w-0 sm:min-w-[230px] max-w-full px-2.5 py-2 min-h-[42px] sm:min-h-[38px] text-sm font-medium bg-[var(--bg-paper-inset)] text-[var(--ink)] border border-[var(--border-hairline)] rounded-lg disabled:opacity-60"
              >
                {hasServerTTS && serverVoices.length > 0 && (
                  <optgroup
                    label={
                      connectedServerBase === ''
                        ? 'Server Neural (Rapid)'
                        : 'Server Python PC'
                    }
                  >
                    {serverVoices.map((v) => (
                      <option key={`server:${v.id}`} value={`server:${v.id}`}>
                        {v.label}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="Offline în browser (Piper)">
                  {BROWSER_PIPER_VOICES.filter((v) => v.lang === 'ro').map((v) => {
                    const isCached = cachedPiperVoices.includes(v.id);
                    return (
                      <option key={`piper:${v.id}`} value={`piper:${v.id}`}>
                        {v.label} · {isCached ? 'Descărcată' : v.sizeHint}
                      </option>
                    );
                  })}
                </optgroup>
                <optgroup label="Sistem / Dispozitiv">
                  {browserVoices.length === 0 ? (
                    <option value="system:0">Voce implicită browser</option>
                  ) : (
                    browserVoices.map((v, idx) => (
                      <option key={`system:${v.name}-${idx}`} value={`system:${idx}`}>
                        {v.name} ({v.lang})
                      </option>
                    ))
                  )}
                </optgroup>
              </select>
            </label>

            {ttsEngine === 'piper_browser' &&
              (!cachedPiperVoices.includes(selectedPiperBrowserVoice) || isDownloadingVoice) && (
                <button
                  type="button"
                  onClick={handleDownloadSelectedPiperVoice}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[40px] sm:min-h-[38px] text-xs font-medium border border-[var(--accent-border)] rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap shrink-0"
                  title="Descarcă și salvează modelul vocal în browser"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isDownloadingVoice ? 'Anulează' : 'Descarcă voce'}</span>
                </button>
              )}

            {/* Compact Speed Presets */}
            <div
              role="group"
              aria-label="Viteză citire"
              className="inline-flex items-center p-0.5 bg-[var(--bg-paper-muted)] rounded-lg border border-[var(--border-hairline)] self-start sm:self-auto shrink-0"
            >
              {SPEED_OPTIONS.map((rate) => {
                const active = Math.abs(speechRate - rate) < 0.01;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setSpeechRate(rate)}
                    aria-pressed={active}
                    className={`px-2 py-1 min-h-[32px] text-xs font-mono-data rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--bg-paper)] text-[var(--accent)] font-semibold shadow-xs'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {rate === 1 ? '1×' : `${rate.toFixed(2).replace(/0$/, '')}×`}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 w-full lg:w-auto shrink-0">
            <button
              type="button"
              onClick={() => {
                setOutputView((prev) => {
                  if (prev === 'follow') return 'text';
                  setActiveSentenceIdx((cur) => cur ?? (inputSentences.length > 0 ? 0 : null));
                  return 'follow';
                });
              }}
              aria-pressed={outputView === 'follow'}
              className={`flex-1 lg:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] sm:min-h-[38px] text-xs sm:text-sm font-medium border rounded-lg cursor-pointer whitespace-nowrap transition-colors ${
                outputView === 'follow'
                  ? 'border-[var(--accent)] bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink)] hover:border-[var(--accent)]'
              }`}
            >
              <Columns2 className="w-4 h-4 shrink-0" />
              <span>Compară pe fraze</span>
            </button>

            <button
              type="button"
              onClick={() => setAudioPanelOpen((prev) => !prev)}
              aria-expanded={audioPanelOpen}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] sm:min-h-[38px] text-xs sm:text-sm font-medium border rounded-lg cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                audioPanelOpen
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
              }`}
              title="Setări avansate pentru voce și server"
            >
              <Settings2 className="w-4 h-4 shrink-0" />
              <span>Avansat</span>
            </button>
          </div>
        </div>

        {/* Row 3: Examples Strip */}
        <div className="pt-2.5 border-t border-[var(--border-soft)] flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 min-w-0">
          <span className="text-xs font-medium text-[var(--ink-muted)] whitespace-nowrap shrink-0">
            Texte de probă:
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:flex-wrap sm:overflow-visible w-full min-w-0">
            {EXAMPLES.map((ex) => {
              const isActive = activeExampleId === ex.id;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    stopAudio();
                    setDirection(ex.direction);
                    setDecodeMode(ex.decodeMode ?? 'romanian');
                    setInputText(ex.text);
                    setSelectedToken(null);
                    setActiveSentenceIdx(outputView === 'follow' ? 0 : null);
                    setTtsErrorMsg(null);
                  }}
                  aria-pressed={isActive}
                  title={ex.sourceInfo}
                  className={`px-3 py-1.5 min-h-[38px] sm:min-h-[32px] text-xs sm:text-sm rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
                  }`}
                >
                  {ex.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Collapsible Advanced Audio Settings (power-user options only) */}
        {audioPanelOpen && (
          <div className="pt-3 border-t border-[var(--border-soft)] space-y-3 min-w-0 animate-view-enter">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 min-w-0">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 text-sm text-[var(--ink-secondary)] min-w-0">
                {showPronunciationToggle && (
                  <label className="flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-medium whitespace-nowrap">
                      Pronunție chirilică:
                    </span>
                    <select
                      value={pronunciationMode}
                      onChange={(e) => setPronunciationMode(e.target.value as 'ro' | 'slav')}
                      className="px-2.5 py-1.5 min-h-[36px] text-xs sm:text-sm bg-[var(--bg-paper-inset)] text-[var(--ink)] border border-[var(--border-hairline)] rounded-lg"
                    >
                      <option value="ro">Română (recomandat)</option>
                      <option value="slav">Slavă / Rusă</option>
                    </select>
                  </label>
                )}

                {!hasServerTTS && (
                  <div className="flex items-center gap-1.5 flex-1 sm:flex-none min-w-0">
                    <input
                      type="url"
                      value={serverBaseUrl}
                      onChange={(e) => setServerBaseUrl(e.target.value)}
                      aria-label="Adresă server Python PC"
                      placeholder="http://127.0.0.1:8000"
                      className="w-full sm:w-48 px-2.5 py-1.5 min-h-[36px] text-xs bg-[var(--bg-paper-inset)] text-[var(--ink)] border border-[var(--border-hairline)] rounded-lg font-[var(--font-mono)]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const target = serverBaseUrl.trim() || 'http://127.0.0.1:8000';
                        const ok = await checkServerTTS(target);
                        onNotify(
                          ok
                            ? `Conectat la serverul Python (${target}).`
                            : `Serverul PC nu a răspuns pe ${target}.`
                        );
                      }}
                      className="px-3 py-1.5 min-h-[36px] text-xs font-medium border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper-inset)] hover:border-[var(--accent)] text-[var(--ink)] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Conectează PC
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    const okLocal = await checkServerTTS();
                    if (!okLocal && connectedServerBase) {
                      await checkServerTTS(connectedServerBase);
                    }
                    loadBrowserVoices();
                    await refreshCacheInfo();
                    onNotify('Lista vocilor a fost reîmprospătată.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium border border-[var(--border-hairline)] rounded-lg hover:border-[var(--accent)] bg-[var(--bg-paper-inset)] text-[var(--ink-secondary)] cursor-pointer shrink-0"
                  title="Reîncarcă vocile disponibile"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reîncarcă voci</span>
                </button>
              </div>

              <label className="flex items-center gap-3 text-sm text-[var(--ink-secondary)] shrink-0">
                <span className="whitespace-nowrap tabular-nums text-xs sm:text-sm">
                  Viteză fină: <strong className="text-[var(--ink)]">{speechRate.toFixed(2)}×</strong>
                </span>
                <input
                  type="range"
                  min="0.7"
                  max="1.3"
                  step="0.05"
                  value={speechRate}
                  onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                  className="w-32 h-6 accent-[#8b231a] dark:accent-[#e06c5b] cursor-pointer"
                />
              </label>
            </div>

            {(cacheStats.voiceCount > 0 || cacheStats.clipCount > 0 || hasNativeRoVoice) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)] pt-1">
                {(cacheStats.voiceCount > 0 || cacheStats.clipCount > 0) ? (
                  <span className="tabular-nums">
                    Cache local Piper: {cacheStats.voiceCount} voci · {cacheStats.clipCount} fragmente
                    audio
                  </span>
                ) : (
                  <span />
                )}
                <div className="flex flex-wrap items-center gap-3">
                  {hasNativeRoVoice && ttsEngine !== 'system' && (
                    <button
                      type="button"
                      onClick={() => {
                        setTtsEngine('system');
                        onNotify('Comutat la vocea nativă română a dispozitivului.');
                      }}
                      className="font-medium text-[var(--ink-secondary)] hover:text-[var(--accent)] underline underline-offset-2 cursor-pointer"
                    >
                      Vocea dispozitivului (ro-RO)
                    </button>
                  )}
                  {(cacheStats.voiceCount > 0 || cacheStats.clipCount > 0) && (
                    <button
                      type="button"
                      onClick={async () => {
                        await clearBrowserTtsCache();
                        await refreshCacheInfo();
                        onNotify('Cache-ul audio local a fost golit.');
                      }}
                      className="font-medium text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Golește cache
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Always-visible audio progress / error feedback */}
        {(ttsProgressMsg || hasPendingAudio) && (
          <div className="space-y-1.5 pt-2 border-t border-[var(--border-soft)]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[var(--accent)] tabular-nums">
              <span>{ttsProgressMsg}</span>
              <div className="flex flex-wrap items-center gap-2">
                {ttsEngine === 'piper_browser' &&
                  hasNativeRoVoice &&
                  activeSpeechRequestRef.current &&
                  !hasPendingAudio && (
                    <button
                      type="button"
                      onClick={() => {
                        const req = activeSpeechRequestRef.current;
                        stopAudio();
                        setTtsEngine('system');
                        if (req) speakWithSystemVoice(req.text, req.lang);
                      }}
                      className="px-2.5 py-1 min-h-[32px] text-xs font-medium border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink)] rounded-md hover:border-[var(--accent)] cursor-pointer whitespace-nowrap"
                    >
                      Redă instant (ro-RO)
                    </button>
                  )}
                {hasPendingAudio && (
                  <button
                    type="button"
                    onClick={playPendingAudio}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] rounded-lg hover:bg-[#6e1a12] cursor-pointer whitespace-nowrap"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Redă audio</span>
                  </button>
                )}
              </div>
            </div>
            {ttsProgressPct !== null && (
              <div className="w-full h-1.5 bg-[var(--bg-paper-muted)] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[var(--accent)] transition-all duration-200"
                  style={{ width: `${Math.max(4, Math.min(100, ttsProgressPct))}%` }}
                />
              </div>
            )}
          </div>
        )}

        {ttsErrorMsg && (
          <div className="p-3 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-xs text-[var(--accent)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="leading-snug">{ttsErrorMsg.detail}</span>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {ttsEngine === 'piper_browser' &&
                (selectedPiperBrowserVoice === 'ro_RO-raluca-high' ||
                  selectedPiperBrowserVoice === 'ro_RO-liana-high') && (
                  <button
                    type="button"
                    onClick={() => {
                      setTtsErrorMsg(null);
                      setSelectedPiperBrowserVoice('ro_RO-mihai-medium');
                      onNotify('Voce comutată la Mihai (63 MB, rapid pe mobil).');
                    }}
                    className="px-3 py-1.5 min-h-[36px] text-xs font-medium border border-[var(--accent)] bg-[var(--bg-paper)] text-[var(--accent)] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Încearcă Mihai (63 MB)
                  </button>
                )}
              {ttsEngine === 'server' &&
                hasServerTTS &&
                serverVoices.some((v) => v.id === 'alina') &&
                selectedServerVoice !== 'alina' && (
                  <button
                    type="button"
                    onClick={() => {
                      setTtsErrorMsg(null);
                      setSelectedServerVoice('alina');
                      onNotify('Voce comutată la Alina (server neural). Apasă Ascultă.');
                    }}
                    className="px-3 py-1.5 min-h-[36px] text-xs font-medium border border-[var(--accent)] bg-[var(--bg-paper)] text-[var(--accent)] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Încearcă Alina (server)
                  </button>
                )}
              <button
                type="button"
                onClick={() => {
                  const errPayload = ttsErrorMsg;
                  setTtsErrorMsg(null);
                  setTtsEngine('system');
                  speakWithSystemVoice(errPayload.text, errPayload.lang);
                }}
                className="px-3 py-1.5 min-h-[36px] text-xs font-medium bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] rounded-lg hover:bg-[#6e1a12] cursor-pointer whitespace-nowrap shrink-0"
              >
                Folosește vocea sistemului
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Aligned Parallel Sentence-by-Sentence Mode OR Dual Edit/Inspect Panels */}
      {outputView === 'follow' ? (
        <div className="space-y-3 animate-view-enter min-w-0">
          {/* Single Unambiguous Playback & Comparison Bar */}
          {inputSentences.length > 0 && (
            <section
              aria-label="Control lectură paralelă"
              className="bg-[var(--bg-paper)] border border-[var(--gold-border)] rounded-xl px-3.5 sm:px-4 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    const prev = Math.max(0, (activeSentenceIdx ?? 0) - 1);
                    void startFollowAlong(preferredFollowSide, prev);
                  }}
                  disabled={(activeSentenceIdx ?? 0) <= 0}
                  aria-label="Fraza anterioară"
                  title="Fraza anterioară"
                  className="w-9 h-9 grid place-items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink)] hover:border-[var(--accent)] disabled:opacity-40 cursor-pointer transition-colors shrink-0"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isSpeaking) {
                      stopAudio();
                    } else {
                      void startFollowAlong(preferredFollowSide, activeSentenceIdx ?? 0);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 min-h-[36px] text-xs sm:text-sm font-medium rounded-lg bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] hover:bg-[#6e1a12] cursor-pointer whitespace-nowrap transition-colors shrink-0"
                >
                  {isSpeaking ? (
                    <>
                      <Square className="w-3.5 h-3.5" />
                      <span>Oprește</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4" />
                      <span>Ascultă</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.min(inputSentences.length - 1, (activeSentenceIdx ?? 0) + 1);
                    void startFollowAlong(preferredFollowSide, next);
                  }}
                  disabled={(activeSentenceIdx ?? 0) >= inputSentences.length - 1}
                  aria-label="Fraza următoare"
                  title="Fraza următoare"
                  className="w-9 h-9 grid place-items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink)] hover:border-[var(--accent)] disabled:opacity-40 cursor-pointer transition-colors shrink-0"
                >
                  <SkipForward className="w-4 h-4" />
                </button>

                <span className="text-xs sm:text-sm font-semibold text-[var(--accent)] tabular-nums whitespace-nowrap ml-1">
                  Fraza {(activeSentenceIdx ?? 0) + 1} / {inputSentences.length}
                </span>
                <div className="hidden sm:block w-24 h-1.5 bg-[var(--bg-paper-muted)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)] transition-all duration-200"
                    style={{
                      width: `${Math.max(4, Math.min(100, (((activeSentenceIdx ?? 0) + 1) / inputSentences.length) * 100))}%`
                    }}
                  />
                </div>
                <span className="hidden xl:inline text-xs text-[var(--ink-muted)] truncate">
                  Atinge orice rând pentru a sări direct la frază
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {showPronunciationToggle && (
                  <div
                    role="group"
                    aria-label="Pronunție chirilică"
                    className="inline-flex p-0.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-paper-muted)]"
                  >
                    <button
                      type="button"
                      onClick={() => setPronunciationMode('ro')}
                      aria-pressed={pronunciationMode === 'ro'}
                      className={`px-2 py-1 text-xs font-medium rounded-md cursor-pointer ${
                        pronunciationMode === 'ro'
                          ? 'bg-[var(--bg-paper)] text-[var(--accent)] shadow-xs'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      RO
                    </button>
                    <button
                      type="button"
                      onClick={() => setPronunciationMode('slav')}
                      aria-pressed={pronunciationMode === 'slav'}
                      className={`px-2 py-1 text-xs font-medium rounded-md cursor-pointer ${
                        pronunciationMode === 'slav'
                          ? 'bg-[var(--bg-paper)] text-[var(--accent)] shadow-xs'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      Slavă
                    </button>
                  </div>
                )}

                <div
                  role="group"
                  aria-label="Mărime text manuscris"
                  className="inline-flex items-center border border-[var(--border-hairline)] rounded-lg overflow-hidden bg-[var(--bg-paper-inset)]"
                >
                  <button
                    type="button"
                    onClick={() => setFontScale((s) => (s === 'lg' ? 'md' : 'sm'))}
                    disabled={fontScale === 'sm'}
                    title="Micșorează textul"
                    aria-label="Micșorează textul"
                    className="px-2.5 py-1 min-w-[32px] min-h-[34px] text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-paper-muted)] disabled:opacity-35 cursor-pointer"
                  >
                    A−
                  </button>
                  <button
                    type="button"
                    onClick={() => setFontScale((s) => (s === 'sm' ? 'md' : 'lg'))}
                    disabled={fontScale === 'lg'}
                    title="Mărește textul"
                    aria-label="Mărește textul"
                    className="px-2.5 py-1 min-w-[32px] min-h-[34px] text-xs font-medium border-l border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-paper-muted)] disabled:opacity-35 cursor-pointer"
                  >
                    A+
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopy(outputText, 'Rezultatul a fost copiat.', 'right')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap"
                >
                  {copiedSlot === 'right' ? (
                    <Check className="w-3.5 h-3.5 text-[#16592c] dark:text-[#5cc47f]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">{copiedSlot === 'right' ? 'Copiat' : 'Copiază'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportTxt}
                  title="Exportă .txt"
                  aria-label="Exportă .txt"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    stopAudio();
                    setOutputView('text');
                    setActiveSentenceIdx(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap"
                  title="Înapoi la editarea textului"
                >
                  <Pencil className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Editează</span>
                </button>
              </div>
            </section>
          )}

          <ParallelVerifyPanel
            leftSegments={inputSentences}
            rightSegments={outputSentences}
            activeIndex={activeSentenceIdx}
            isSpeaking={isSpeaking}
            onSelectSentence={handleSelectSentence}
            leftTitle={leftPanelTitle}
            rightTitle={rightPanelTitle}
            direction={direction}
            textClassName={manuscriptTextClass}
          />
        </div>
      ) : (
        /* Dual Manuscript Edit / Interlinear Panels */
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-stretch min-w-0">
          {/* Left Source Panel */}
          <div className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] focus-within:border-[var(--accent)] rounded-xl flex flex-col overflow-hidden min-w-0 transition-colors">
            <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 bg-[var(--bg-paper-muted)] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--accent)] m-0 leading-tight">
                {leftPanelTitle}
              </h2>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-xs text-[var(--ink-muted)] tabular-nums whitespace-nowrap">
                  {stats.leftWords} cuv. · {stats.leftChars} car.
                </span>
                <div
                  role="group"
                  aria-label="Mărime text manuscris"
                  className="inline-flex items-center border border-[var(--border-hairline)] rounded-md overflow-hidden bg-[var(--bg-paper)]"
                >
                  <button
                    type="button"
                    onClick={() => setFontScale((s) => (s === 'lg' ? 'md' : 'sm'))}
                    disabled={fontScale === 'sm'}
                    title="Micșorează textul"
                    aria-label="Micșorează textul"
                    className="px-2.5 py-1 min-w-[32px] min-h-[32px] text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-paper-muted)] disabled:opacity-35 cursor-pointer"
                  >
                    A−
                  </button>
                  <button
                    type="button"
                    onClick={() => setFontScale((s) => (s === 'sm' ? 'md' : 'lg'))}
                    disabled={fontScale === 'lg'}
                    title="Mărește textul (util pentru semne titlo)"
                    aria-label="Mărește textul"
                    className="px-2.5 py-1 min-w-[32px] min-h-[32px] text-xs font-medium border-l border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-paper-muted)] disabled:opacity-35 cursor-pointer"
                  >
                    A+
                  </button>
                </div>
              </div>
            </div>

            <textarea
              ref={inputRef}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              spellCheck={false}
              placeholder={
                direction === 'lat2cyr'
                  ? 'Scrie sau lipește aici textul în limba română...'
                  : 'Lipește aici textul chirilic sau slavon pentru descifrare...'
              }
              className={`w-full min-h-[210px] sm:min-h-[320px] flex-1 p-4 sm:p-5 bg-[var(--bg-paper)] text-[var(--ink)] placeholder:text-[var(--ink-muted)]/70 border-0 resize-y focus:outline-none ${manuscriptTextClass}`}
            />

            <div className="px-3.5 sm:px-4 py-2.5 bg-[var(--bg-paper-muted)]/60 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
                <button
                  type="button"
                  onClick={() => void startFollowAlong('left', 0)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-[36px] text-sm font-medium border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Volume2 className="w-4 h-4 text-[var(--accent)]" />
                  <span>Ascultă</span>
                </button>
                {isSpeaking && (
                  <button
                    type="button"
                    onClick={stopAudio}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 min-h-[42px] sm:min-h-[36px] text-sm border border-[var(--accent)] text-[var(--accent)] rounded-lg bg-[var(--bg-paper)] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>Oprește</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => void handleCopy(inputText, 'Textul sursă a fost copiat.', 'left')}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-[36px] text-sm border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  {copiedSlot === 'left' ? (
                    <Check className="w-4 h-4 text-[#16592c] dark:text-[#5cc47f]" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>{copiedSlot === 'left' ? 'Copiat' : 'Copiază'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopAudio();
                    setInputText('');
                    setSelectedToken(null);
                    setActiveSentenceIdx(null);
                  }}
                  className="inline-flex items-center justify-center px-3 py-2 min-w-[44px] min-h-[42px] sm:min-w-[36px] sm:min-h-[36px] text-sm border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper)] hover:border-[var(--accent)] hover:text-[var(--accent)] text-[var(--ink-muted)] cursor-pointer shrink-0 transition-colors"
                  title="Șterge textul"
                  aria-label="Șterge textul"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Output Panel */}
          <div className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl flex flex-col overflow-hidden min-w-0">
            <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 bg-[var(--bg-paper-muted)] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--accent)] m-0 leading-tight">
                {rightPanelTitle}
              </h2>
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
                <span className="text-xs text-[var(--ink-muted)] tabular-nums whitespace-nowrap">
                  {stats.rightWords} cuv. · {stats.rightChars} car.
                </span>
                <div className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto p-0.5 bg-[var(--bg-paper-inset)] rounded-md border border-[var(--border-hairline)]">
                  <button
                    type="button"
                    onClick={() => setOutputView('text')}
                    aria-pressed={outputView === 'text'}
                    className={`px-2 sm:px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap text-center ${
                      outputView === 'text'
                        ? 'bg-[var(--bg-paper)] text-[var(--ink)] font-semibold shadow-xs'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    Text
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSentenceIdx((cur) => cur ?? (inputSentences.length > 0 ? 0 : null));
                      setOutputView('follow');
                    }}
                    aria-pressed={false}
                    className="px-2 sm:px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap text-center text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  >
                    Urmărire
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutputView('interlinear')}
                    aria-pressed={outputView === 'interlinear'}
                    className={`px-2 sm:px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap text-center ${
                      outputView === 'interlinear'
                        ? 'bg-[var(--bg-paper)] text-[var(--ink)] font-semibold shadow-xs'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    Interliniar
                  </button>
                </div>
              </div>
            </div>

            {outputView === 'text' ? (
              <textarea
                readOnly
                value={outputText}
                placeholder="Rezultatul transliterării apare automat aici..."
                className={`w-full min-h-[210px] sm:min-h-[320px] flex-1 p-4 sm:p-5 bg-[var(--bg-paper-inset)] text-[var(--ink)] placeholder:text-[var(--ink-muted)]/70 border-0 resize-y focus:outline-none ${manuscriptTextClass}`}
              />
            ) : (
              <InterlinearPanel
                tokens={interlinearTokens}
                selectedToken={selectedToken}
                onSelectToken={setSelectedToken}
                direction={direction}
                onSpeakToken={speakRightToken}
                onOpenNumeral={onOpenNumeral}
              />
            )}

            <div className="px-3.5 sm:px-4 py-2.5 bg-[var(--bg-paper-muted)]/60 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
                {direction === 'cyr2lat' ? (
                  <button
                    type="button"
                    onClick={() => void startFollowAlong('right', 0)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-[36px] text-sm font-medium border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Volume2 className="w-4 h-4 text-[var(--accent)]" />
                    <span>Ascultă</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSentenceIdx((cur) => cur ?? (inputSentences.length > 0 ? 0 : null));
                      setOutputView('follow');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-[36px] text-sm font-medium border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Columns2 className="w-4 h-4 text-[var(--accent)]" />
                    <span>Compară pe fraze</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleExportTxt}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-[36px] text-sm border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  title="Descarcă textul și rezultatul în format .txt"
                >
                  <Download className="w-4 h-4" />
                  <span>Exportă .txt</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy(outputText, 'Rezultatul a fost copiat.', 'right')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-[36px] text-sm font-medium bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] rounded-lg hover:bg-[#6e1a12] dark:hover:bg-[#9c2f21] cursor-pointer whitespace-nowrap shrink-0 transition-colors active:scale-[0.98]"
                >
                  {copiedSlot === 'right' ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>{copiedSlot === 'right' ? 'Copiat' : 'Copiază'}</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Memoized Virtual Old Cyrillic Keyboard */}
      <VirtualKeyboard
        layout={keyboardLayout}
        onLayoutChange={setKeyboardLayout}
        isUpper={isUpper}
        onToggleUpper={toggleUpper}
        mobileOpen={mobileKeyboardOpen}
        onToggleMobileOpen={toggleMobileKeyboard}
        onInsert={insertCharAtCursor}
        onBackspace={backspaceAtCursor}
      />

      {/* Airy Editorial Reference Strip (hairline dividers, no nested box soup) */}
      <section className="pt-5 sm:pt-6 border-t border-[var(--border-hairline)] grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
        <article className="space-y-1.5">
          <h4 className="font-display text-xl font-semibold text-[var(--accent)] m-0">
            01. Română în Chirilică
          </h4>
          <p className="text-sm text-[var(--ink-secondary)] m-0 leading-relaxed">
            Textele românești dintre secolele XVI–XIX foloseau alfabetul chirilic adaptat foneticii
            noastre: <strong>ъ</strong> (<em>ă</em>), <strong>ѫ/ꙟ</strong> (<em>î/â</em>),{' '}
            <strong>ѣ</strong> (<em>ea</em>), <strong>ц</strong> (<em>ț</em>), <strong>ч</strong> (
            <em>ce/ci</em>) și <strong>ке/ки/ге/ги</strong> (<em>che/chi/ghe/ghi</em>).
          </p>
        </article>

        <article className="space-y-1.5 md:pl-8 md:border-l md:border-[var(--border-hairline)]">
          <h4 className="font-display text-xl font-semibold text-[var(--accent)] m-0">
            02. Descifrare Slavonă &amp; Titlo
          </h4>
          <p className="text-sm text-[var(--ink-secondary)] m-0 leading-relaxed">
            Recunoaște automat literele arhaice (
            <strong>ѣ, ѧ, ѫ, ꙋ, ѡ, ѿ, ѕ, ѯ, ѱ, ѳ, ѵ</strong>), abrevierile bisericești cu{' '}
            <em>titlo</em> (ex. <strong>іи҃съ</strong> → Iisus, <strong>цр҃ствіе</strong> →
            împărăție) și cifrele chirilice din fila dedicată.
          </p>
        </article>

        <article className="space-y-1.5 md:pl-8 md:border-l md:border-[var(--border-hairline)]">
          <h4 className="font-display text-xl font-semibold text-[var(--accent)] m-0">
            03. Voci Neurale &amp; Offline
          </h4>
          <p className="text-sm text-[var(--ink-secondary)] m-0 leading-relaxed">
            Redare rapidă prin serverul integrat (<strong>Alina, Emil, Dmitry</strong> și{' '}
            <strong>Gemini 2.5 TTS</strong>: Kore, Zephyr, Charon, Fenrir) sau local în browser cu
            vocile Piper (<strong>Mihai, Liana, Sanda, Lili, Raluca</strong>).
          </p>
        </article>
      </section>
    </div>
  );
};
