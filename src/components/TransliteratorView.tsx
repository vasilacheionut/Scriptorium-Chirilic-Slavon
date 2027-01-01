import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Keyboard,
  RefreshCw,
  SlidersHorizontal,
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
import {
  BASE_KEYBOARD_CHARS,
  CYRILLIC_KEYBOARD_MAP,
  EXAMPLES,
  ROMANIAN_DIGRAPH_KEYS,
  ROMANIAN_KEYBOARD_KEYS,
  SPECIAL_KEYBOARD_CHARS
} from '../data/paleography';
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

interface TransliteratorViewProps {
  inputText: string;
  setInputText: (value: string) => void;
  direction: Direction;
  setDirection: (dir: Direction) => void;
  orthoStyle: OrthoStyle;
  setOrthoStyle: (style: OrthoStyle) => void;
  decodeMode: DecodeMode;
  setDecodeMode: (mode: DecodeMode) => void;
  onNotify: (msg: string) => void;
}

interface ServerVoiceMeta {
  id: string;
  label: string;
  engine: string;
}

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export const TransliteratorView: React.FC<TransliteratorViewProps> = ({
  inputText,
  setInputText,
  direction,
  setDirection,
  orthoStyle,
  setOrthoStyle,
  decodeMode,
  setDecodeMode,
  onNotify
}) => {
  const [outputView, setOutputView] = useState<'text' | 'interlinear'>('text');
  const [selectedToken, setSelectedToken] = useState<InterlinearToken | null>(null);
  const [isUpper, setIsUpper] = useState<boolean>(true);
  const [leftLangMode, setLeftLangMode] = useState<'ro' | 'slav'>('ro');
  const [rightLangMode, setRightLangMode] = useState<'ro' | 'slav'>('ro');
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
  const [ttsErrorMsg, setTtsErrorMsg] = useState<{ text: string; lang: 'ro' | 'slav'; detail: string } | null>(null);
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
  const [mobileAudioOpen, setMobileAudioOpen] = useState<boolean>(false);
  const [mobileKeyboardOpen, setMobileKeyboardOpen] = useState<boolean>(false);
  const [keyboardLayout, setKeyboardLayout] = useState<'chirilic' | 'romana'>('chirilic');
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg'>(() => {
    try {
      const saved = localStorage.getItem('scriptorium_font_scale');
      if (saved === 'sm' || saved === 'lg') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'md';
  });

  useEffect(() => {
    try {
      localStorage.setItem('scriptorium_font_scale', fontScale);
    } catch {
      // Ignore storage errors
    }
  }, [fontScale]);

  const manuscriptTextClass =
    fontScale === 'sm'
      ? 'text-[0.95rem] sm:text-base leading-[1.6]'
      : fontScale === 'lg'
        ? 'text-[1.2rem] sm:text-[1.4rem] leading-[1.75]'
        : 'text-base sm:text-[1.15rem] leading-[1.65] sm:leading-[1.7]';

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const audioQueueRef = useRef<string[]>([]);
  const pendingQueueRef = useRef<{ urls: string[]; rate: number } | null>(null);
  const isPlayingChunkRef = useRef<boolean>(false);
  const synthesisFinishedRef = useRef<boolean>(true);
  const speechRateRef = useRef<number>(speechRate);
  speechRateRef.current = speechRate;
  const activeSpeechRequestRef = useRef<{ text: string; lang: 'ro' | 'slav' } | null>(null);

  const outputText = useMemo(() => {
    return direction === 'lat2cyr'
      ? latinToCyrillic(inputText, orthoStyle)
      : cyrillicToLatin(inputText, decodeMode);
  }, [inputText, direction, orthoStyle, decodeMode]);

  const interlinearTokens = useMemo(() => {
    if (outputView !== 'interlinear') return [];
    return analyzeInterlinear(inputText, direction, orthoStyle, decodeMode);
  }, [inputText, direction, orthoStyle, decodeMode, outputView]);

  const stats = useMemo(() => {
    const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);
    return {
      leftChars: inputText.length,
      leftWords: countWords(inputText),
      rightChars: outputText.length,
      rightWords: countWords(outputText)
    };
  }, [inputText, outputText]);

  const hasNativeRoVoice = useMemo(
    () => browserVoices.some((v) => v.lang.toLowerCase().startsWith('ro')),
    [browserVoices]
  );

  const loadBrowserVoices = () => {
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
  };

  const refreshCacheInfo = async () => {
    const [cached, summary] = await Promise.all([
      getCachedBrowserVoiceIds(),
      getBrowserTtsCacheStats()
    ]);
    setCachedPiperVoices(cached);
    setCacheStats(summary);
  };

  const checkServerTTS = async (explicitBaseUrl?: string) => {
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
    try {
      const resp = await fetch(`${base}/api/tts-status`);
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
        if (!detailed.some((v) => v.id === selectedServerVoice)) {
          setSelectedServerVoice(detailed[0].id);
        }
        return true;
      }
      setHasServerTTS(false);
      setConnectedServerBase(null);
      return false;
    } catch {
      setHasServerTTS(false);
      setConnectedServerBase(null);
      return false;
    }
  };

  useEffect(() => {
    loadBrowserVoices();
    refreshCacheInfo();
    checkServerTTS();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadBrowserVoices;
    }
    return () => {
      stopAudio();
    };
  }, []);

  const stopAudio = () => {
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
    setHasPendingAudio(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setTtsProgressMsg(null);
    setTtsProgressPct(null);
    setIsSpeaking(false);
  };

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
      const roVoice =
        browserVoices[selectedBrowserVoiceIdx]?.lang.toLowerCase().startsWith('ro')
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

    // Unlock a reusable Audio element synchronously inside the user gesture for mobile Chrome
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

    // 1. Built-in neural server TTS (Edge-TTS + Gemini 2.5 Flash Preview TTS) or connected PC server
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
            : 'Serverul PC nu a răspuns; trec pe vocea românească din browser.';
        onNotify(fallbackLabel);
      }
      }
    }

    // 2. Browser Neural Piper WASM (streams sentence-by-sentence, caches in OPFS)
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
          setTtsProgressMsg(null);
          setTtsProgressPct(null);
        } else {
          setTtsProgressMsg(null);
          setTtsProgressPct(null);
        }
        return;
      } catch (err) {
        synthesisFinishedRef.current = true;
        if (
          controller.signal.aborted ||
          (err instanceof Error && err.name === 'AbortError')
        ) {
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

    // 3. Explicit System Web Speech API mode
    speakWithSystemVoice(textToRead, langMode);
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

  const handleCopy = async (text: string, label: string) => {
    if (!text) {
      onNotify('Nu există text de copiat.');
      return;
    }
    const ok = await copyToClipboard(text);
    onNotify(ok ? label : 'Nu s-a putut copia automat în clipboard.');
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
    URL.revokeObjectURL(url);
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

  const insertCharAtCursor = (ch: string, exact = false) => {
    const disp = exact || !isUpper || ch === '҃' || ch === '҂' ? ch : ch.toUpperCase();
    const el = inputRef.current;
    if (!el) {
      setInputText(inputText + disp);
      return;
    }
    const start = el.selectionStart ?? inputText.length;
    const end = el.selectionEnd ?? inputText.length;
    const nextVal = inputText.slice(0, start) + disp + inputText.slice(end);
    setInputText(nextVal);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + disp.length, start + disp.length);
    });
  };

  const activeVoiceSummary = useMemo(() => {
    if (ttsEngine === 'server' && hasServerTTS) {
      const found = serverVoices.find((v) => v.id === selectedServerVoice);
      return found ? found.label.split('(')[0].trim() : selectedServerVoice;
    }
    if (ttsEngine === 'piper_browser') {
      const found = BROWSER_PIPER_VOICES.find((v) => v.id === selectedPiperBrowserVoice);
      return found ? found.label.split('(')[0].trim() : 'Voce Browser';
    }
    return browserVoices[selectedBrowserVoiceIdx]?.name || 'Voce sistem';
  }, [
    ttsEngine,
    hasServerTTS,
    serverVoices,
    selectedServerVoice,
    selectedPiperBrowserVoice,
    browserVoices,
    selectedBrowserVoiceIdx
  ]);

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      {/* Workspace Control Deck */}
      <section className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl p-3.5 sm:p-5 space-y-3 sm:space-y-4 min-w-0">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-4 min-w-0">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full lg:w-auto min-w-0">
            <div
              role="group"
              aria-label="Direcție transliterare"
              className="grid grid-cols-1 sm:inline-flex w-full sm:w-auto p-1 bg-[#ede7da] dark:bg-[#141210] rounded-lg border border-[#ddd6c8] dark:border-[#2e2a26] gap-1 sm:gap-0"
            >
              <button
                type="button"
                onClick={() => setDirection('lat2cyr')}
                className={`w-full sm:w-auto text-center px-3 sm:px-4 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  direction === 'lat2cyr'
                    ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                    : 'text-[#1c1917] dark:text-[#c2b9ac] hover:bg-[#e5ddcd] dark:hover:bg-[#221f1c]'
                }`}
              >
                Română → Chirilică
              </button>
              <button
                type="button"
                onClick={() => setDirection('cyr2lat')}
                className={`w-full sm:w-auto text-center px-3 sm:px-4 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  direction === 'cyr2lat'
                    ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                    : 'text-[#1c1917] dark:text-[#c2b9ac] hover:bg-[#e5ddcd] dark:hover:bg-[#221f1c]'
                }`}
              >
                Chirilică / Slavonă → Română
              </button>
            </div>

            <button
              type="button"
              onClick={handleSwap}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 text-sm font-medium border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#fcfbf7] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] hover:border-[#8b231a] dark:hover:border-[#c94a38] hover:bg-[#f7f1e7] dark:hover:bg-[#292420] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Interschimbă textele și inversează direcția (Ctrl+Shift+S)"
            >
              <ArrowLeftRight className="w-4 h-4 text-[#8b231a] dark:text-[#e26d5c]" />
              <span>Interschimbă</span>
            </button>
          </div>

          <div className="w-full lg:w-auto min-w-0">
            {direction === 'lat2cyr' ? (
              <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 text-sm text-[#57514b] dark:text-[#c2b9ac] w-full lg:w-auto min-w-0">
                <span className="font-medium whitespace-nowrap text-xs sm:text-sm">Ortografie:</span>
                <select
                  value={orthoStyle}
                  onChange={(e) => setOrthoStyle(e.target.value as OrthoStyle)}
                  className="w-full sm:w-auto min-w-0 max-w-full px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-sm bg-[#fcfbf7] dark:bg-[#141210] text-[#1c1917] dark:text-[#f2ede4] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg focus-visible:outline-2 focus-visible:outline-[#8b231a]"
                >
                  <option value="clasic">Chirilică Românească Clasică (Coresi / Sec. XVII)</option>
                  <option value="slavon">Stil Slavon / Arhaic (ѡ, і, ѧ, ѫ, ъ final)</option>
                  <option value="tranzitie">Alfabet de Tranziție (Sec. XIX, 1830–1860)</option>
                </select>
              </label>
            ) : (
              <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 text-sm text-[#57514b] dark:text-[#c2b9ac] w-full lg:w-auto min-w-0">
                <span className="font-medium whitespace-nowrap text-xs sm:text-sm">
                  Mod de decodare:
                </span>
                <select
                  value={decodeMode}
                  onChange={(e) => setDecodeMode(e.target.value as DecodeMode)}
                  className="w-full sm:w-auto min-w-0 max-w-full px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-sm bg-[#fcfbf7] dark:bg-[#141210] text-[#1c1917] dark:text-[#f2ede4] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg focus-visible:outline-2 focus-visible:outline-[#8b231a]"
                >
                  <option value="romanian">Chirilică Românească (ке→che, ъ→ă)</option>
                  <option value="slavonic">Slavonă Bisericească (ке→ce, fără ъ final)</option>
                </select>
              </label>
            )}
          </div>
        </div>

        {/* Archival Examples Strip */}
        <div className="pt-2.5 sm:pt-3 border-t border-[#e8e2d5] dark:border-[#2a2622] flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 min-w-0">
          <span className="text-xs sm:text-sm font-medium text-[#6b655e] dark:text-[#9c9284] whitespace-nowrap shrink-0">
            Texte de probă:
          </span>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:flex-wrap sm:overflow-visible w-full min-w-0">
            {EXAMPLES.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  setDirection(ex.direction);
                  setDecodeMode(ex.decodeMode ?? 'romanian');
                  setInputText(ex.text);
                  setSelectedToken(null);
                }}
                title={ex.sourceInfo}
                className="px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs sm:text-sm border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#f9f6ef] dark:bg-[#221f1c] hover:border-[#8b231a] dark:hover:border-[#c94a38] hover:bg-[#f4ece0] dark:hover:bg-[#2a2521] text-[#1c1917] dark:text-[#f2ede4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>

        {/* Audio & Voice Controls */}
        <div className="pt-2.5 sm:pt-3 border-t border-[#e8e2d5] dark:border-[#2a2622] space-y-3 min-w-0">
          {/* Mobile compact toggle header */}
          <button
            type="button"
            onClick={() => setMobileAudioOpen((prev) => !prev)}
            aria-expanded={mobileAudioOpen}
            className="sm:hidden w-full flex items-center justify-between gap-2 px-3 py-2.5 min-h-[44px] text-sm bg-[#f9f6ef] dark:bg-[#221f1c] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg text-[#1c1917] dark:text-[#f2ede4] cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <SlidersHorizontal className="w-4 h-4 text-[#8b231a] dark:text-[#e26d5c] shrink-0" />
              <span className="font-medium truncate">
                Voce: {activeVoiceSummary} · {speechRate.toFixed(2)}×
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#8b231a] dark:text-[#e26d5c] shrink-0">
              <span>{mobileAudioOpen ? 'Ascunde' : 'Setări'}</span>
              {mobileAudioOpen ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>

          <div className={`${mobileAudioOpen ? 'block' : 'hidden'} sm:block space-y-3 min-w-0`}>
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 sm:gap-4 min-w-0">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 text-sm text-[#57514b] dark:text-[#c2b9ac] w-full lg:w-auto min-w-0">
                <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 w-full sm:w-auto min-w-0">
                  <span className="font-medium whitespace-nowrap text-xs sm:text-sm">Motor vocal:</span>
                  <select
                    value={ttsEngine}
                    onChange={(e) =>
                      setTtsEngine(e.target.value as 'server' | 'piper_browser' | 'system')
                    }
                    className="w-full sm:w-auto min-w-0 max-w-full px-2.5 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-sm bg-[#fcfbf7] dark:bg-[#141210] text-[#1c1917] dark:text-[#f2ede4] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg font-medium"
                  >
                    <option value="server" disabled={!hasServerTTS}>
                      {hasServerTTS
                        ? connectedServerBase === ''
                          ? `Server Neural (${serverVoices.length} voci)`
                          : `Server Python PC (${serverVoices.length} voci)`
                        : 'Server vocal (neconectat)'}
                    </option>
                    <option value="piper_browser">Piper Neural (în browser)</option>
                    <option value="system">Voce sistem / browser (rezervă)</option>
                  </select>
                </label>

                {ttsEngine === 'piper_browser' && (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto min-w-0">
                    <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 w-full sm:w-auto min-w-0">
                      <span className="whitespace-nowrap text-xs sm:text-sm">Voce română:</span>
                      <select
                        value={selectedPiperBrowserVoice}
                        onChange={(e) => setSelectedPiperBrowserVoice(e.target.value)}
                        disabled={isDownloadingVoice}
                        className="w-full sm:w-auto min-w-0 max-w-full px-2.5 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-sm bg-[#fcfbf7] dark:bg-[#141210] text-[#1c1917] dark:text-[#f2ede4] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg disabled:opacity-60"
                      >
                        {BROWSER_PIPER_VOICES.filter((v) => v.lang === 'ro').map((v) => {
                          const isCached = cachedPiperVoices.includes(v.id);
                          return (
                            <option key={v.id} value={v.id}>
                              {v.label} · {isCached ? 'Descărcată' : v.sizeHint}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                    {(!cachedPiperVoices.includes(selectedPiperBrowserVoice) || isDownloadingVoice) && (
                      <button
                        type="button"
                        onClick={handleDownloadSelectedPiperVoice}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[42px] sm:min-h-0 text-xs font-medium border border-[#8b231a] dark:border-[#c94a38] rounded-lg bg-[#f9f6ef] dark:bg-[#221f1c] text-[#8b231a] dark:text-[#e26d5c] hover:bg-[#f3e8e5] dark:hover:bg-[#2f1d1b] cursor-pointer whitespace-nowrap shrink-0"
                        title="Descarcă și salvează modelul vocal în browser"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isDownloadingVoice ? 'Anulează' : 'Descarcă voce'}</span>
                      </button>
                    )}
                  </div>
                )}

                {ttsEngine === 'server' && hasServerTTS && (
                  <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 w-full sm:w-auto min-w-0">
                    <span className="whitespace-nowrap text-xs sm:text-sm">Voce server:</span>
                    <select
                      value={selectedServerVoice}
                      onChange={(e) => setSelectedServerVoice(e.target.value)}
                      className="w-full sm:w-auto min-w-0 max-w-full px-2.5 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-sm bg-[#fcfbf7] dark:bg-[#141210] text-[#1c1917] dark:text-[#f2ede4] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg"
                    >
                      {serverVoices.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {ttsEngine === 'system' && (
                  <label className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 w-full sm:w-auto min-w-0">
                    <span className="whitespace-nowrap text-xs sm:text-sm">Voce sistem:</span>
                    <select
                      value={selectedBrowserVoiceIdx}
                      onChange={(e) => setSelectedBrowserVoiceIdx(Number(e.target.value))}
                      className="w-full sm:w-auto min-w-0 max-w-full px-2.5 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-sm bg-[#fcfbf7] dark:bg-[#141210] text-[#1c1917] dark:text-[#f2ede4] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg sm:max-w-[230px]"
                    >
                      {browserVoices.length === 0 ? (
                        <option value={0}>Voce implicită browser</option>
                      ) : (
                        browserVoices.map((v, idx) => (
                          <option key={`${v.name}-${idx}`} value={idx}>
                            {v.name} ({v.lang})
                          </option>
                        ))
                      )}
                    </select>
                  </label>
                )}

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  {!hasServerTTS && (
                    <div className="flex items-center gap-1.5 flex-1 sm:flex-none min-w-0">
                      <input
                        type="url"
                        value={serverBaseUrl}
                        onChange={(e) => setServerBaseUrl(e.target.value)}
                        aria-label="Adresă server Python PC"
                        placeholder="http://127.0.0.1:8000"
                        className="hidden sm:block w-44 px-2.5 py-1.5 text-xs bg-[#fcfbf7] dark:bg-[#141210] text-[#1c1917] dark:text-[#f2ede4] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg font-[var(--font-mono)]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const target = serverBaseUrl.trim() || 'http://127.0.0.1:8000';
                          const ok = await checkServerTTS(target);
                          if (ok) {
                            onNotify(`Conectat la serverul Python (${target}).`);
                          } else {
                            onNotify(
                              `Serverul PC nu a răspuns pe ${target} (pornește start.sh cu versiunea din Audit & Cod).`
                            );
                          }
                        }}
                        className="flex-1 sm:flex-none px-3 py-2 min-h-[42px] sm:min-h-0 text-xs font-medium border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#f9f6ef] dark:bg-[#221f1c] hover:border-[#8b231a] dark:hover:border-[#c94a38] text-[#1c1917] dark:text-[#f2ede4] cursor-pointer whitespace-nowrap shrink-0"
                        title="Conectează aplicația la server.py pornit pe PC"
                      >
                        Conectează server PC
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
                    className="p-2.5 sm:p-2 min-w-[42px] min-h-[42px] sm:min-w-0 sm:min-h-0 grid place-items-center border border-[#ddd6c8] dark:border-[#38322d] rounded-lg hover:border-[#8b231a] dark:hover:border-[#c94a38] bg-[#fcfbf7] dark:bg-[#221f1c] cursor-pointer shrink-0"
                    title="Reîncarcă vocile disponibile"
                    aria-label="Reîncarcă vocile disponibile"
                  >
                    <RefreshCw className="w-4 h-4 text-[#57514b] dark:text-[#c2b9ac]" />
                  </button>
                </div>
              </div>

              <label className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 text-sm text-[#57514b] dark:text-[#c2b9ac] w-full lg:w-auto pt-1 sm:pt-0">
                <span className="whitespace-nowrap tabular-nums text-xs sm:text-sm">
                  Viteză citire:{' '}
                  <strong className="text-[#1c1917] dark:text-[#f2ede4]">{speechRate.toFixed(2)}×</strong>
                </span>
                <input
                  type="range"
                  min="0.7"
                  max="1.3"
                  step="0.05"
                  value={speechRate}
                  onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                  className="w-full sm:w-36 h-6 accent-[#8b231a] dark:accent-[#c94a38] cursor-pointer"
                />
              </label>
            </div>

            {ttsEngine === 'piper_browser' && (cacheStats.voiceCount > 0 || cacheStats.clipCount > 0 || hasNativeRoVoice) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6b655e] dark:text-[#9c9284] pt-1">
                {(cacheStats.voiceCount > 0 || cacheStats.clipCount > 0) && (
                  <span className="tabular-nums">
                    Cache local browser: {cacheStats.voiceCount} voci salvate · {cacheStats.clipCount} fragmente audio
                  </span>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  {hasNativeRoVoice && (
                    <button
                      type="button"
                      onClick={() => {
                        setTtsEngine('system');
                        onNotify('Comutat la vocea nativă română a dispozitivului.');
                      }}
                      className="text-xs font-medium text-[#57514b] dark:text-[#c2b9ac] hover:text-[#8b231a] dark:hover:text-[#e26d5c] underline underline-offset-2 cursor-pointer"
                    >
                      Comută la vocea telefonului (ro-RO)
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
                      className="text-xs font-medium text-[#8b231a] dark:text-[#e26d5c] hover:underline cursor-pointer"
                    >
                      Golește cache
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {(ttsProgressMsg || hasPendingAudio) && (
            <div className="space-y-1.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#8b231a] dark:text-[#e26d5c] tabular-nums">
                <span>{ttsProgressMsg}</span>
                <div className="flex flex-wrap items-center gap-2">
                  {ttsEngine === 'piper_browser' && hasNativeRoVoice && activeSpeechRequestRef.current && !hasPendingAudio && (
                    <button
                      type="button"
                      onClick={() => {
                        const req = activeSpeechRequestRef.current;
                        stopAudio();
                        setTtsEngine('system');
                        if (req) speakWithSystemVoice(req.text, req.lang);
                      }}
                      className="px-2.5 py-1 min-h-[32px] text-xs font-medium border border-[#ddd6c8] dark:border-[#38322d] bg-[#f9f6ef] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] rounded-md hover:border-[#8b231a] cursor-pointer whitespace-nowrap"
                    >
                      Redă instant (vocea ro-RO)
                    </button>
                  )}
                  {hasPendingAudio && (
                    <button
                      type="button"
                      onClick={playPendingAudio}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] rounded-lg hover:bg-[#6d1912] dark:hover:bg-[#992d1f] cursor-pointer whitespace-nowrap"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Redă audio</span>
                    </button>
                  )}
                </div>
              </div>
              {ttsProgressPct !== null && (
                <div className="w-full h-1.5 bg-[#ede7da] dark:bg-[#2a2622] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#8b231a] dark:bg-[#c94a38] transition-all duration-200"
                    style={{ width: `${Math.max(4, Math.min(100, ttsProgressPct))}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {ttsErrorMsg && (
            <div className="p-3 rounded-lg border border-[#d6a9a2] dark:border-[#632f28] bg-[#faf0ee] dark:bg-[#261816] text-xs text-[#6d1912] dark:text-[#f2b5ac] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span>{ttsErrorMsg.detail}</span>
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
                    className="px-3 py-1.5 min-h-[36px] text-xs font-medium border border-[#8b231a] dark:border-[#c94a38] bg-[#fcfbf7] dark:bg-[#221f1c] text-[#8b231a] dark:text-[#e26d5c] rounded-lg hover:bg-[#f3e8e5] dark:hover:bg-[#2f1d1b] cursor-pointer whitespace-nowrap shrink-0"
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
                    className="px-3 py-1.5 min-h-[36px] text-xs font-medium border border-[#8b231a] dark:border-[#c94a38] bg-[#fcfbf7] dark:bg-[#221f1c] text-[#8b231a] dark:text-[#e26d5c] rounded-lg hover:bg-[#f3e8e5] dark:hover:bg-[#2f1d1b] cursor-pointer whitespace-nowrap shrink-0"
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
                  className="px-3 py-1.5 min-h-[36px] text-xs font-medium bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] rounded-lg hover:bg-[#6d1912] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Folosește vocea sistemului
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Dual Manuscript Panels */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-stretch min-w-0">
        {/* Left Panel */}
        <div className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl flex flex-col overflow-hidden min-w-0">
          <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 bg-[#ede7da] dark:bg-[#221f1c] border-b border-[#ddd6c8] dark:border-[#2e2a26] flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0">
              {direction === 'lat2cyr'
                ? 'Text în Română (Alfabet Latin)'
                : 'Text în Chirilică / Slavonă'}
            </h2>
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-xs text-[#6b655e] dark:text-[#9c9284] tabular-nums whitespace-nowrap">
                {stats.leftWords} cuvinte · {stats.leftChars} caractere
              </span>
              <div
                role="group"
                aria-label="Mărime text manuscris"
                className="inline-flex items-center border border-[#d4cbb7] dark:border-[#38322d] rounded-md overflow-hidden bg-[#f9f6ef] dark:bg-[#141210]"
              >
                <button
                  type="button"
                  onClick={() => setFontScale((s) => (s === 'lg' ? 'md' : 'sm'))}
                  disabled={fontScale === 'sm'}
                  title="Micșorează textul"
                  aria-label="Micșorează textul"
                  className="px-2 py-1 text-xs font-medium text-[#57514b] dark:text-[#c2b9ac] hover:bg-[#e5ddcd] dark:hover:bg-[#221f1c] disabled:opacity-40 cursor-pointer"
                >
                  A−
                </button>
                <button
                  type="button"
                  onClick={() => setFontScale((s) => (s === 'sm' ? 'md' : 'lg'))}
                  disabled={fontScale === 'lg'}
                  title="Mărește textul (util pentru semne titlo)"
                  aria-label="Mărește textul"
                  className="px-2 py-1 text-xs font-medium border-l border-[#d4cbb7] dark:border-[#38322d] text-[#57514b] dark:text-[#c2b9ac] hover:bg-[#e5ddcd] dark:hover:bg-[#221f1c] disabled:opacity-40 cursor-pointer"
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
            placeholder={
              direction === 'lat2cyr'
                ? 'Scrie sau lipește aici textul în limba română...'
                : 'Lipește aici textul chirilic sau slavon pentru descifrare...'
            }
            className={`w-full min-h-[190px] sm:min-h-[290px] flex-1 p-3.5 sm:p-5 bg-[#fcfbf7] dark:bg-[#191715] text-[#1c1917] dark:text-[#f2ede4] placeholder:text-[#8c8276] border-0 resize-y focus:outline-none ${manuscriptTextClass}`}
          />

          <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 bg-[#f6f1e6] dark:bg-[#1f1c19] border-t border-[#ddd6c8] dark:border-[#2e2a26] flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
              <button
                type="button"
                onClick={() => speakText(inputText, leftLangMode)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-0 text-sm font-medium border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#fcfbf7] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] hover:border-[#8b231a] dark:hover:border-[#c94a38] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-4 h-4 text-[#8b231a] dark:text-[#e26d5c]" />
                <span>Ascultă</span>
              </button>
              <select
                value={leftLangMode}
                onChange={(e) => setLeftLangMode(e.target.value as 'ro' | 'slav')}
                aria-label="Mod pronunție casetă stânga"
                className="min-w-0 max-w-full flex-1 sm:flex-none px-2.5 py-2 min-h-[42px] sm:min-h-0 text-sm bg-[#fcfbf7] dark:bg-[#141210] text-[#1c1917] dark:text-[#f2ede4] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg"
              >
                <option value="ro">Română (fonetic automat)</option>
                <option value="slav">Slavă / Rusă (aproximare)</option>
              </select>
              {isSpeaking && (
                <button
                  type="button"
                  onClick={stopAudio}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 min-h-[42px] sm:min-h-0 text-sm border border-[#8b231a] dark:border-[#c94a38] text-[#8b231a] dark:text-[#e26d5c] rounded-lg bg-[#fcfbf7] dark:bg-[#221f1c] cursor-pointer whitespace-nowrap shrink-0"
                  title="Oprește redarea"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Oprește</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => handleCopy(inputText, 'Textul sursă a fost copiat.')}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-0 text-sm border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#fcfbf7] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] hover:border-[#8b231a] dark:hover:border-[#c94a38] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Copy className="w-4 h-4" />
                <span>Copiază</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  setInputText('');
                  setSelectedToken(null);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-w-[44px] min-h-[42px] sm:min-w-0 sm:min-h-0 text-sm border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#fcfbf7] dark:bg-[#221f1c] hover:border-[#8b231a] dark:hover:border-[#c94a38] text-[#57514b] dark:text-[#c2b9ac] cursor-pointer whitespace-nowrap shrink-0"
                title="Șterge textul"
                aria-label="Șterge textul"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel */}
        <div className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl flex flex-col overflow-hidden min-w-0">
          <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 bg-[#ede7da] dark:bg-[#221f1c] border-b border-[#ddd6c8] dark:border-[#2e2a26] flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0">
              {direction === 'lat2cyr'
                ? orthoStyle === 'slavon'
                  ? 'Rezultat în Chirilică (Stil Slavon)'
                  : orthoStyle === 'tranzitie'
                    ? 'Rezultat în Alfabet de Tranziție'
                    : 'Rezultat în Chirilică Românească'
                : 'Rezultat Transliterat în Română'}
            </h2>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-end">
              <span className="text-xs text-[#6b655e] dark:text-[#9c9284] tabular-nums whitespace-nowrap">
                {stats.rightWords} cuvinte · {stats.rightChars} caractere
              </span>
              <div className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto p-0.5 bg-[#e3dccb] dark:bg-[#141210] rounded-md border border-[#d4cbb7] dark:border-[#2e2a26]">
                <button
                  type="button"
                  onClick={() => setOutputView('text')}
                  aria-pressed={outputView === 'text'}
                  className={`px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap text-center ${
                    outputView === 'text'
                      ? 'bg-[#fcfbf7] dark:bg-[#2a2521] text-[#1c1917] dark:text-[#f2ede4]'
                      : 'text-[#57514b] dark:text-[#9c9284] hover:text-[#1c1917] dark:hover:text-[#f2ede4]'
                  }`}
                >
                  Text continuu
                </button>
                <button
                  type="button"
                  onClick={() => setOutputView('interlinear')}
                  aria-pressed={outputView === 'interlinear'}
                  className={`px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap text-center ${
                    outputView === 'interlinear'
                      ? 'bg-[#fcfbf7] dark:bg-[#2a2521] text-[#1c1917] dark:text-[#f2ede4]'
                      : 'text-[#57514b] dark:text-[#9c9284] hover:text-[#1c1917] dark:hover:text-[#f2ede4]'
                  }`}
                >
                  Analiză interliniară
                </button>
              </div>
            </div>
          </div>

          {outputView === 'text' ? (
            <textarea
              readOnly
              value={outputText}
              placeholder="Rezultatul transliterării apare automat aici..."
              className={`w-full min-h-[190px] sm:min-h-[290px] flex-1 p-3.5 sm:p-5 bg-[#f9f6ef] dark:bg-[#141210] text-[#1c1917] dark:text-[#f2ede4] placeholder:text-[#8c8276] border-0 resize-y focus:outline-none ${manuscriptTextClass}`}
            />
          ) : (
            <div className="min-h-[190px] sm:min-h-[290px] flex-1 p-3.5 sm:p-5 bg-[#f9f6ef] dark:bg-[#141210] overflow-y-auto max-h-[380px] sm:max-h-[420px] flex flex-col justify-between gap-4">
              {interlinearTokens.length === 0 ? (
                <p className="text-[#6b655e] dark:text-[#9c9284] text-base">
                  Introdu text în stânga pentru a vedea corespondența cuvânt cu cuvânt.
                </p>
              ) : (
                <div className="flex flex-wrap items-start gap-2 sm:gap-x-3 sm:gap-y-4">
                  {interlinearTokens.map((tok) => {
                    if (!tok.isWord) return null;
                    const hasNote = Boolean(tok.titloEntry || tok.cyrillicNumber !== null);
                    const isSelected = selectedToken?.id === tok.id;
                    return (
                      <button
                        key={tok.id}
                        type="button"
                        onClick={() => setSelectedToken(isSelected ? null : tok)}
                        className={`text-left px-2.5 py-2 sm:py-1.5 min-h-[44px] rounded-lg border transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#8b231a] dark:border-[#c94a38] bg-[#f3e8e5] dark:bg-[#2f1d1b]'
                            : hasNote
                              ? 'border-[#b99552] dark:border-[#8f6f35] bg-[#faf4e4] dark:bg-[#262015] hover:border-[#8b231a] dark:hover:border-[#c94a38]'
                              : 'border-[#e4ddd0] dark:border-[#2e2a26] bg-[#fcfbf7] dark:bg-[#1c1a17] hover:border-[#b5ab99] dark:hover:border-[#524a42]'
                        }`}
                      >
                        <div className="text-base font-medium text-[#1c1917] dark:text-[#f2ede4] leading-snug">
                          {tok.source}
                        </div>
                        <div className="text-sm text-[#8b231a] dark:text-[#e26d5c] leading-snug mt-0.5">
                          {tok.target}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedToken && (
                <div className="p-3.5 bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-lg text-sm text-[#1c1917] dark:text-[#f2ede4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-[#8b231a] dark:text-[#e26d5c]">
                      Analiză cuvânt: {selectedToken.source} → {selectedToken.target}
                    </div>
                    {selectedToken.titloEntry && (
                      <div className="mt-1 text-[#57514b] dark:text-[#c2b9ac]">
                        Abreviere cu titlo: <strong>{selectedToken.titloEntry.expansion}</strong> (
                        {selectedToken.titloEntry.meaningRo})
                      </div>
                    )}
                    {selectedToken.cyrillicNumber !== null &&
                      selectedToken.cyrillicNumber !== undefined && (
                        <div className="mt-1 text-[#57514b] dark:text-[#c2b9ac] tabular-nums">
                          Valoare numerică chirilică: <strong>{selectedToken.cyrillicNumber}</strong>
                          {selectedToken.cyrillicNumber > 5509 && (
                            <>
                              {' '}
                              · An d.Hr. (era bizantină):{' '}
                              <strong>{selectedToken.cyrillicNumber - 5508}</strong>
                            </>
                          )}
                        </div>
                      )}
                    {!selectedToken.titloEntry &&
                      (selectedToken.cyrillicNumber === null ||
                        selectedToken.cyrillicNumber === undefined) && (
                        <div className="mt-1 text-[#6b655e] dark:text-[#9c9284]">
                          Transliterare fonetică directă conform ortografiei selectate.
                        </div>
                      )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakText(
                        direction === 'lat2cyr' ? selectedToken.source : selectedToken.target,
                        rightLangMode
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-medium border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#f9f6ef] dark:bg-[#221f1c] hover:border-[#8b231a] dark:hover:border-[#c94a38] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#8b231a] dark:text-[#e26d5c]" />
                    <span>Pronunță cuvântul</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 bg-[#f6f1e6] dark:bg-[#1f1c19] border-t border-[#ddd6c8] dark:border-[#2e2a26] flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
              <button
                type="button"
                onClick={() => speakText(outputText, rightLangMode)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-0 text-sm font-medium border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#fcfbf7] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] hover:border-[#8b231a] dark:hover:border-[#c94a38] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-4 h-4 text-[#8b231a] dark:text-[#e26d5c]" />
                <span>Ascultă</span>
              </button>
              <select
                value={rightLangMode}
                onChange={(e) => setRightLangMode(e.target.value as 'ro' | 'slav')}
                aria-label="Mod pronunție casetă dreapta"
                className="min-w-0 max-w-full flex-1 sm:flex-none px-2.5 py-2 min-h-[42px] sm:min-h-0 text-sm bg-[#fcfbf7] dark:bg-[#141210] text-[#1c1917] dark:text-[#f2ede4] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg"
              >
                <option value="ro">Română (fonetic automat)</option>
                <option value="slav">Slavă / Rusă (aproximare)</option>
              </select>
              {isSpeaking && (
                <button
                  type="button"
                  onClick={stopAudio}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 min-h-[42px] sm:min-h-0 text-sm border border-[#8b231a] dark:border-[#c94a38] text-[#8b231a] dark:text-[#e26d5c] rounded-lg bg-[#fcfbf7] dark:bg-[#221f1c] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Oprește</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleExportTxt}
                className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[42px] sm:min-h-0 text-sm border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#fcfbf7] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] hover:border-[#8b231a] dark:hover:border-[#c94a38] cursor-pointer whitespace-nowrap shrink-0"
                title="Descarcă textul și rezultatul în format .txt"
              >
                <Download className="w-4 h-4" />
                <span>Exportă .txt</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy(outputText, 'Rezultatul a fost copiat.')}
                className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[42px] sm:min-h-0 text-sm font-medium bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] rounded-lg hover:bg-[#6d1912] dark:hover:bg-[#992d1f] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Copy className="w-4 h-4" />
                <span>Copiază rezultatul</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Virtual Old Cyrillic Keyboard */}
      <section className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl p-3.5 sm:p-5 space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 sm:gap-3">
          <div>
            <h3 className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0">
              Tastatură Virtuală — Caractere Chirilice Vechi și Semne Titlo
            </h3>
            <p className="text-xs sm:text-sm text-[#6b655e] dark:text-[#9c9284] mt-0.5 mb-0">
              Fiecare tastă afișează corespondența românească cu diacritice. Apasă pentru a insera la cursor.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileKeyboardOpen((prev) => !prev)}
              aria-expanded={mobileKeyboardOpen}
              className="sm:hidden flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[42px] text-sm font-medium border border-[#8b231a] dark:border-[#c94a38] rounded-lg bg-[#f9f6ef] dark:bg-[#221f1c] text-[#8b231a] dark:text-[#e26d5c] cursor-pointer whitespace-nowrap"
            >
              <Keyboard className="w-4 h-4" />
              <span>{mobileKeyboardOpen ? 'Ascunde tastatura' : 'Arată tastatura'}</span>
            </button>

            <div
              role="group"
              aria-label="Aspect tastatură virtuală"
              className={`${
                mobileKeyboardOpen ? 'grid' : 'hidden'
              } sm:inline-flex grid-cols-2 w-full sm:w-auto p-0.5 bg-[#ede7da] dark:bg-[#141210] rounded-lg border border-[#ddd6c8] dark:border-[#2e2a26] gap-0.5`}
            >
              <button
                type="button"
                onClick={() => setKeyboardLayout('chirilic')}
                className={`px-3 py-1.5 min-h-[38px] sm:min-h-0 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  keyboardLayout === 'chirilic'
                    ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                    : 'text-[#1c1917] dark:text-[#c2b9ac] hover:bg-[#e5ddcd] dark:hover:bg-[#221f1c]'
                }`}
              >
                Chirilică (→ română)
              </button>
              <button
                type="button"
                onClick={() => setKeyboardLayout('romana')}
                className={`px-3 py-1.5 min-h-[38px] sm:min-h-0 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  keyboardLayout === 'romana'
                    ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                    : 'text-[#1c1917] dark:text-[#c2b9ac] hover:bg-[#e5ddcd] dark:hover:bg-[#221f1c]'
                }`}
              >
                Română (A–Z + diacritice)
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsUpper((v) => !v)}
              className={`${
                mobileKeyboardOpen ? 'inline-flex' : 'hidden'
              } sm:inline-flex items-center justify-center px-3.5 py-2 min-h-[42px] sm:min-h-0 text-xs sm:text-sm font-medium border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#f9f6ef] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] hover:border-[#8b231a] dark:hover:border-[#c94a38] cursor-pointer whitespace-nowrap shrink-0`}
            >
              {isUpper ? 'Minuscule' : 'Majuscule'}
            </button>
          </div>
        </div>

        <div className={`${mobileKeyboardOpen ? 'block' : 'hidden'} sm:block space-y-3`}>
          {keyboardLayout === 'chirilic' ? (
            <>
              <div>
                <div className="text-xs font-medium text-[#6b655e] dark:text-[#9c9284] mb-2">
                  Litere specifice chirilicei românești, slavone și semne diacritice (Titlo ◌҃, Mii ҂)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SPECIAL_KEYBOARD_CHARS.map((ch) => {
                    const disp = isUpper && ch !== '҃' && ch !== '҂' ? ch.toUpperCase() : ch;
                    const label = ch === '҃' ? '◌҃' : disp;
                    const meta = CYRILLIC_KEYBOARD_MAP[ch];
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => insertCharAtCursor(ch)}
                        title={meta?.title ?? `Inserează ${disp}`}
                        className="group min-w-[46px] min-h-[48px] px-2 py-1 flex flex-col items-center justify-center bg-[#f9f6ef] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg hover:bg-[#8b231a] dark:hover:bg-[#b33929] hover:text-[#fcfbf7] hover:border-[#8b231a] dark:hover:border-[#b33929] transition-colors cursor-pointer"
                      >
                        <span className="text-lg font-medium leading-none">{label}</span>
                        <span className="text-[10px] leading-none mt-1 text-[#6b655e] dark:text-[#a89e90] group-hover:text-[#f9e8c9] whitespace-nowrap">
                          {meta?.hint ?? ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-[#ece6da] dark:border-[#2a2622]">
                <div className="text-xs font-medium text-[#6b655e] dark:text-[#9c9284] mb-2">
                  Alfabet chirilic de bază (cu echivalentul românesc)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {BASE_KEYBOARD_CHARS.map((ch) => {
                    const disp = isUpper ? ch.toUpperCase() : ch;
                    const meta = CYRILLIC_KEYBOARD_MAP[ch];
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => insertCharAtCursor(ch)}
                        title={meta?.title ?? `Inserează ${disp}`}
                        className="group min-w-[46px] min-h-[48px] px-2 py-1 flex flex-col items-center justify-center bg-[#f9f6ef] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg hover:bg-[#8b231a] dark:hover:bg-[#b33929] hover:text-[#fcfbf7] hover:border-[#8b231a] dark:hover:border-[#b33929] transition-colors cursor-pointer"
                      >
                        <span className="text-lg font-medium leading-none">{disp}</span>
                        <span className="text-[10px] leading-none mt-1 text-[#6b655e] dark:text-[#a89e90] group-hover:text-[#f9e8c9] whitespace-nowrap">
                          {meta?.hint ?? ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="text-xs font-medium text-[#6b655e] dark:text-[#9c9284] mb-2">
                  Diacritice românești și grupuri de litere (cu echivalentul chirilic)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ROMANIAN_DIGRAPH_KEYS.map((item) => {
                    const disp = isUpper
                      ? item.ch.charAt(0).toUpperCase() + item.ch.slice(1)
                      : item.ch;
                    return (
                      <button
                        key={item.ch}
                        type="button"
                        onClick={() => insertCharAtCursor(disp, true)}
                        title={item.title}
                        className={`group min-w-[48px] min-h-[48px] px-2.5 py-1 flex flex-col items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                          item.isDiacritic
                            ? 'bg-[#faf4e4] dark:bg-[#262015] text-[#8b231a] dark:text-[#f2c894] border-[#b99552] dark:border-[#8f6f35] hover:bg-[#8b231a] dark:hover:bg-[#b33929] hover:text-[#fcfbf7] hover:border-[#8b231a] dark:hover:border-[#b33929]'
                            : 'bg-[#f9f6ef] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] border-[#ddd6c8] dark:border-[#38322d] hover:bg-[#8b231a] dark:hover:bg-[#b33929] hover:text-[#fcfbf7] hover:border-[#8b231a] dark:hover:border-[#b33929]'
                        }`}
                      >
                        <span className="text-base font-semibold leading-none">{disp}</span>
                        <span className="text-[11px] leading-none mt-1 text-[#6b655e] dark:text-[#a89e90] group-hover:text-[#f9e8c9] whitespace-nowrap">
                          {item.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-[#ece6da] dark:border-[#2a2622]">
                <div className="text-xs font-medium text-[#6b655e] dark:text-[#9c9284] mb-2">
                  Alfabetul românesc complet (A–Z cu Ă, Â, Î, Ș, Ț → chirilică)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ROMANIAN_KEYBOARD_KEYS.map((item) => {
                    const disp = isUpper ? item.ch.toUpperCase() : item.ch;
                    return (
                      <button
                        key={item.ch}
                        type="button"
                        onClick={() => insertCharAtCursor(item.ch)}
                        title={item.title}
                        className={`group min-w-[46px] min-h-[48px] px-2 py-1 flex flex-col items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                          item.isDiacritic
                            ? 'bg-[#faf4e4] dark:bg-[#262015] text-[#8b231a] dark:text-[#f2c894] border-[#b99552] dark:border-[#8f6f35] hover:bg-[#8b231a] dark:hover:bg-[#b33929] hover:text-[#fcfbf7] hover:border-[#8b231a] dark:hover:border-[#b33929]'
                            : 'bg-[#f9f6ef] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] border-[#ddd6c8] dark:border-[#38322d] hover:bg-[#8b231a] dark:hover:bg-[#b33929] hover:text-[#fcfbf7] hover:border-[#8b231a] dark:hover:border-[#b33929]'
                        }`}
                      >
                        <span className="text-base font-semibold leading-none">{disp}</span>
                        <span className="text-[11px] leading-none mt-1 text-[#6b655e] dark:text-[#a89e90] group-hover:text-[#f9e8c9] whitespace-nowrap">
                          {item.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Educational Reference Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5">
        <article className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl p-4 sm:p-5 space-y-2">
          <h4 className="font-[var(--font-display)] text-lg font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0">
            1. Română în Chirilică
          </h4>
          <p className="text-sm text-[#3d3128] dark:text-[#c2b9ac] m-0 leading-relaxed">
            Textele românești dintre secolele XVI–XIX foloseau alfabetul chirilic adaptat foneticii
            noastre: <strong>ъ</strong> pentru <em>ă</em>, <strong>ѫ/ꙟ</strong> pentru <em>î/â</em>,{' '}
            <strong>ѣ</strong> pentru <em>ea</em>, <strong>ц</strong> pentru <em>ț</em>,{' '}
            <strong>ч</strong> pentru <em>ce/ci</em> și <strong>ке/ки/ге/ги</strong> pentru{' '}
            <em>che/chi/ghe/ghi</em>.
          </p>
        </article>

        <article className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl p-4 sm:p-5 space-y-2">
          <h4 className="font-[var(--font-display)] text-lg font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0">
            2. Descifrare Slavonă, Titlo &amp; Cifre
          </h4>
          <p className="text-sm text-[#3d3128] dark:text-[#c2b9ac] m-0 leading-relaxed">
            În modul <strong>Chirilică / Slavonă → Română</strong>, aplicația recunoaște literele
            arhaice (<strong>ѣ, ѧ, ѫ, ꙋ, ѡ, ѿ, ѕ, ѯ, ѱ, ѳ, ѵ</strong>), abrevierile cu{' '}
            <em>titlo</em> (ex. <strong>іи҃съ</strong> → Iisus, <strong>цр҃ствіе</strong> →
            împărăție) și cifrele chirilice din fila dedicată.
          </p>
        </article>

        <article className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl p-4 sm:p-5 space-y-2">
          <h4 className="font-[var(--font-display)] text-lg font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0">
            3. Voci Românești &amp; Cache Rapid
          </h4>
          <p className="text-sm text-[#3d3128] dark:text-[#c2b9ac] m-0 leading-relaxed">
            Serverul integrat oferă vocile neurale <strong>Alina și Emil</strong> (plus{' '}
            <strong>Dmitry</strong> pentru slavonă) și <strong>Gemini 2.5 Flash TTS</strong>{' '}
            (<strong>Kore, Zephyr, Charon, Fenrir</strong>), iar în browser poți descărca și salva
            local vocile Piper (<strong>Mihai, Liana, Sanda, Lili, Raluca</strong>).
          </p>
        </article>
      </section>
    </div>
  );
};
