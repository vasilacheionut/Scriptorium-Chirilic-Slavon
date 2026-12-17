import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Copy,
  Download,
  RefreshCw,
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
  EXAMPLES,
  SPECIAL_KEYBOARD_CHARS
} from '../data/paleography';
import {
  BROWSER_PIPER_VOICES,
  getCachedBrowserVoiceIds,
  synthesizeWithBrowserPiper
} from '../utils/browserTts';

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
  const [selectedPiperBrowserVoice, setSelectedPiperBrowserVoice] = useState<string>('ro_RO-mihai-medium');
  const [cachedPiperVoices, setCachedPiperVoices] = useState<string[]>([]);
  const [ttsProgressMsg, setTtsProgressMsg] = useState<string | null>(null);
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedBrowserVoiceIdx, setSelectedBrowserVoiceIdx] = useState<number>(0);
  const [serverVoices, setServerVoices] = useState<ServerVoiceMeta[]>([]);
  const [selectedServerVoice, setSelectedServerVoice] = useState<string>('alina');
  const [hasServerTTS, setHasServerTTS] = useState<boolean>(false);
  const [serverBaseUrl, setServerBaseUrl] = useState<string>('');
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);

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

  const refreshCachedPiperVoices = async () => {
    const cached = await getCachedBrowserVoiceIds();
    setCachedPiperVoices(cached);
  };

  const checkServerTTS = async (explicitBaseUrl?: string) => {
    const isGitHubPages =
      typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');

    if (isGitHubPages && !explicitBaseUrl) {
      setHasServerTTS(false);
      return false;
    }

    const base = explicitBaseUrl ?? '';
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
        setServerBaseUrl(base);
        setHasServerTTS(true);
        setTtsEngine('server');
        if (!detailed.some((v) => v.id === selectedServerVoice)) {
          setSelectedServerVoice(detailed[0].id);
        }
        return true;
      } else {
        setHasServerTTS(false);
        return false;
      }
    } catch {
      setHasServerTTS(false);
      return false;
    }
  };

  useEffect(() => {
    loadBrowserVoices();
    refreshCachedPiperVoices();
    checkServerTTS();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadBrowserVoices;
    }
    return () => {
      stopAudio();
    };
  }, []);

  const stopAudio = () => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setTtsProgressMsg(null);
    setIsSpeaking(false);
  };

  const playAudioBlob = async (blob: Blob, rate: number) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.playbackRate = rate;
    audio.preservesPitch = true;
    currentAudioRef.current = audio;
    audio.onended = () => {
      URL.revokeObjectURL(url);
      setIsSpeaking(false);
      setTtsProgressMsg(null);
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      setIsSpeaking(false);
      setTtsProgressMsg(null);
    };
    await audio.play();
  };

  const speakText = async (rawText: string, langMode: 'ro' | 'slav') => {
    if (!rawText.trim()) {
      onNotify('Nu există text de citit.');
      return;
    }
    stopAudio();

    const textToRead = preparePhoneticForSpeech(rawText, langMode, decodeMode);

    // 1. Local Python server (Edge-TTS + local Piper) if connected
    if (ttsEngine === 'server' && hasServerTTS) {
      const voiceToUse = langMode === 'slav' ? 'slav' : selectedServerVoice;
      try {
        setIsSpeaking(true);
        setTtsProgressMsg(`Se generează audio pe server (${voiceToUse})...`);
        const resp = await fetch(`${serverBaseUrl}/api/tts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: textToRead, voice: voiceToUse, rate: speechRate })
        });
        if (!resp.ok) throw new Error('Eroare server TTS');
        const blob = await resp.blob();
        setTtsProgressMsg(null);
        await playAudioBlob(blob, 1.0);
        return;
      } catch {
        setIsSpeaking(false);
        setTtsProgressMsg(null);
        onNotify('Serverul local nu a răspuns; trec pe vocea românească din browser.');
      }
    }

    // 2. Browser Neural Piper WASM (works on GitHub Pages without any server!)
    if (ttsEngine === 'piper_browser' || (ttsEngine === 'server' && !hasServerTTS)) {
      const piperVoiceId =
        langMode === 'slav' ? 'ru_RU-dmitri-medium' : selectedPiperBrowserVoice;
      try {
        setIsSpeaking(true);
        const wavBlob = await synthesizeWithBrowserPiper(textToRead, piperVoiceId, (status) => {
          setTtsProgressMsg(status);
        });
        await refreshCachedPiperVoices();
        setTtsProgressMsg(null);
        await playAudioBlob(wavBlob, speechRate);
        return;
      } catch (err) {
        setIsSpeaking(false);
        setTtsProgressMsg(null);
        const msg = err instanceof Error ? err.message : 'Eroare Piper WASM';
        onNotify(`${msg} Se folosește vocea sistemului.`);
      }
    }

    // 3. System Web Speech API fallback
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(textToRead);
      if (langMode === 'slav') {
        const slavVoice = browserVoices.find((v) =>
          v.lang.toLowerCase().startsWith('ru') || v.lang.toLowerCase().startsWith('bg')
        );
        if (slavVoice) utter.voice = slavVoice;
        utter.lang = 'ru-RU';
      } else {
        const chosen = browserVoices[selectedBrowserVoiceIdx];
        if (chosen) utter.voice = chosen;
        utter.lang = 'ro-RO';
      }
      utter.rate = speechRate;
      utter.onstart = () => setIsSpeaking(true);
      utter.onend = () => setIsSpeaking(false);
      utter.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utter);
    } else {
      onNotify('Redarea vocală nu este suportată în acest browser.');
    }
  };

  const handleCopy = async (text: string, label: string) => {
    if (!text) {
      onNotify('Nu există text de copiat.');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      onNotify(label);
    } catch {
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
    URL.revokeObjectURL(url);
    onNotify('Fișierul text a fost descărcat.');
  };

  const handleSwap = () => {
    const nextDir: Direction = direction === 'lat2cyr' ? 'cyr2lat' : 'lat2cyr';
    if (outputText.trim()) {
      setInputText(outputText);
    }
    setDirection(nextDir);
    setSelectedToken(null);
  };

  const insertCharAtCursor = (ch: string) => {
    const disp = isUpper && ch !== '҃' && ch !== '҂' ? ch.toUpperCase() : ch;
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

  return (
    <div className="space-y-6">
      {/* Workspace Control Deck */}
      <section className="bg-[#fcfbf7] border border-[#ddd6c8] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Direcție transliterare"
              className="inline-flex items-center p-1 bg-[#ede7da] rounded-lg border border-[#ddd6c8]"
            >
              <button
                type="button"
                onClick={() => setDirection('lat2cyr')}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  direction === 'lat2cyr'
                    ? 'bg-[#8b231a] text-[#fcfbf7]'
                    : 'text-[#1c1917] hover:bg-[#e5ddcd]'
                }`}
              >
                Română → Chirilică
              </button>
              <button
                type="button"
                onClick={() => setDirection('cyr2lat')}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  direction === 'cyr2lat'
                    ? 'bg-[#8b231a] text-[#fcfbf7]'
                    : 'text-[#1c1917] hover:bg-[#e5ddcd]'
                }`}
              >
                Chirilică / Slavonă → Română
              </button>
            </div>

            <button
              type="button"
              onClick={handleSwap}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-[#ddd6c8] rounded-lg bg-[#fcfbf7] hover:border-[#8b231a] hover:bg-[#f7f1e7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Interschimbă textele și inversează direcția"
            >
              <ArrowLeftRight className="w-4 h-4 text-[#8b231a]" />
              <span>Interschimbă</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {direction === 'lat2cyr' ? (
              <label className="flex items-center gap-2 text-sm text-[#57514b]">
                <span className="font-medium whitespace-nowrap">Ortografie:</span>
                <select
                  value={orthoStyle}
                  onChange={(e) => setOrthoStyle(e.target.value as OrthoStyle)}
                  className="px-3 py-2 text-sm bg-[#fcfbf7] text-[#1c1917] border border-[#ddd6c8] rounded-lg focus-visible:outline-2 focus-visible:outline-[#8b231a]"
                >
                  <option value="clasic">Chirilică Românească Clasică (Coresi / Sec. XVII)</option>
                  <option value="slavon">Stil Slavon / Arhaic (ѡ, і, ѧ, ѫ, ъ final)</option>
                  <option value="tranzitie">Alfabet de Tranziție (Sec. XIX, 1830–1860)</option>
                </select>
              </label>
            ) : (
              <label className="flex items-center gap-2 text-sm text-[#57514b]">
                <span className="font-medium whitespace-nowrap">Recenzie decodare:</span>
                <select
                  value={decodeMode}
                  onChange={(e) => setDecodeMode(e.target.value as DecodeMode)}
                  className="px-3 py-2 text-sm bg-[#fcfbf7] text-[#1c1917] border border-[#ddd6c8] rounded-lg focus-visible:outline-2 focus-visible:outline-[#8b231a]"
                >
                  <option value="romanian">Chirilică Românească (ке→che, ге→ghe)</option>
                  <option value="slavonic">Slavonă Bisericească (ке→ce, titlo extins)</option>
                </select>
              </label>
            )}
          </div>
        </div>

        {/* Archival Examples Strip */}
        <div className="pt-3 border-t border-[#e8e2d5] flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-[#6b655e] mr-1 whitespace-nowrap">
            Texte de probă:
          </span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => {
                setDirection(ex.direction);
                if (ex.decodeMode) setDecodeMode(ex.decodeMode);
                setInputText(ex.text);
                setSelectedToken(null);
              }}
              title={ex.sourceInfo}
              className="px-3 py-1.5 text-sm border border-[#ddd6c8] rounded-lg bg-[#f9f6ef] hover:border-[#8b231a] hover:bg-[#f4ece0] text-[#1c1917] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {ex.label}
            </button>
          ))}
        </div>

        {/* Audio & Voice Controls */}
        <div className="pt-3 border-t border-[#e8e2d5] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-sm text-[#57514b]">
              <label className="flex items-center gap-2">
                <span className="font-medium whitespace-nowrap">Motor vocal:</span>
                <select
                  value={ttsEngine}
                  onChange={(e) =>
                    setTtsEngine(e.target.value as 'server' | 'piper_browser' | 'system')
                  }
                  className="px-2.5 py-1.5 text-sm bg-[#fcfbf7] text-[#1c1917] border border-[#ddd6c8] rounded-lg font-medium"
                >
                  <option value="piper_browser">
                    Voci Românești în Browser (Piper Neural — fără server)
                  </option>
                  <option value="server" disabled={!hasServerTTS}>
                    {hasServerTTS
                      ? `Server Python PC (${serverVoices.length} voci)`
                      : 'Server Python PC (neconectat)'}
                  </option>
                  <option value="system">Voce sistem (Web Speech API)</option>
                </select>
              </label>

              {ttsEngine === 'piper_browser' && (
                <label className="flex items-center gap-2">
                  <span>Voce română:</span>
                  <select
                    value={selectedPiperBrowserVoice}
                    onChange={(e) => setSelectedPiperBrowserVoice(e.target.value)}
                    className="px-2.5 py-1.5 text-sm bg-[#fcfbf7] text-[#1c1917] border border-[#ddd6c8] rounded-lg"
                  >
                    {BROWSER_PIPER_VOICES.filter((v) => v.lang === 'ro').map((v) => {
                      const isCached = cachedPiperVoices.includes(v.id);
                      return (
                        <option key={v.id} value={v.id}>
                          {v.label} {isCached ? '· În cache' : `· ${v.sizeHint}`}
                        </option>
                      );
                    })}
                  </select>
                </label>
              )}

              {ttsEngine === 'server' && hasServerTTS && (
                <label className="flex items-center gap-2">
                  <span>Voce server:</span>
                  <select
                    value={selectedServerVoice}
                    onChange={(e) => setSelectedServerVoice(e.target.value)}
                    className="px-2.5 py-1.5 text-sm bg-[#fcfbf7] text-[#1c1917] border border-[#ddd6c8] rounded-lg"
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
                <label className="flex items-center gap-2">
                  <span>Voce sistem:</span>
                  <select
                    value={selectedBrowserVoiceIdx}
                    onChange={(e) => setSelectedBrowserVoiceIdx(Number(e.target.value))}
                    className="px-2.5 py-1.5 text-sm bg-[#fcfbf7] text-[#1c1917] border border-[#ddd6c8] rounded-lg max-w-[230px]"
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

              {!hasServerTTS && (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await checkServerTTS('http://127.0.0.1:8000');
                    if (ok) {
                      onNotify('Conectat la serverul Python de pe PC (http://127.0.0.1:8000).');
                    } else {
                      onNotify(
                        'Serverul PC nu a răspuns pe http://127.0.0.1:8000 (verifică start.sh și versiunea cu CORS din Audit & Cod).'
                      );
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-medium border border-[#ddd6c8] rounded-lg bg-[#f9f6ef] hover:border-[#8b231a] text-[#1c1917] cursor-pointer whitespace-nowrap shrink-0"
                  title="Conectează aplicația live la server.py pornit pe calculatorul tău"
                >
                  Conectează server PC
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  checkServerTTS(serverBaseUrl || undefined);
                  loadBrowserVoices();
                  refreshCachedPiperVoices();
                  onNotify('Lista vocilor a fost reîmprospătată.');
                }}
                className="p-2 border border-[#ddd6c8] rounded-lg hover:border-[#8b231a] bg-[#fcfbf7] cursor-pointer"
                title="Reîncarcă vocile disponibile"
                aria-label="Reîncarcă vocile disponibile"
              >
                <RefreshCw className="w-4 h-4 text-[#57514b]" />
              </button>
            </div>

            <label className="flex items-center gap-3 text-sm text-[#57514b]">
              <span className="whitespace-nowrap tabular-nums">
                Viteză citire: <strong className="text-[#1c1917]">{speechRate.toFixed(2)}×</strong>
              </span>
              <input
                type="range"
                min="0.7"
                max="1.3"
                step="0.05"
                value={speechRate}
                onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                className="accent-[#8b231a] cursor-pointer"
              />
            </label>
          </div>

          {ttsProgressMsg && (
            <div className="text-xs font-medium text-[#8b231a] tabular-nums">
              {ttsProgressMsg}
            </div>
          )}
        </div>
      </section>

      {/* Dual Manuscript Panels */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Left Panel */}
        <div className="bg-[#fcfbf7] border border-[#ddd6c8] rounded-xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-[#ede7da] border-b border-[#ddd6c8] flex items-center justify-between gap-3">
            <h2 className="font-[var(--font-display)] text-xl font-semibold text-[#8b231a] m-0">
              {direction === 'lat2cyr'
                ? 'Text în Română (Alfabet Latin)'
                : 'Text în Chirilică / Slavonă'}
            </h2>
            <span className="text-xs text-[#6b655e] tabular-nums whitespace-nowrap">
              {stats.leftWords} cuvinte · {stats.leftChars} caractere
            </span>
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
            className="w-full min-h-[290px] flex-1 p-5 text-[1.15rem] leading-[1.7] bg-[#fcfbf7] text-[#1c1917] border-0 resize-y focus:outline-none"
          />

          <div className="px-4 py-3 bg-[#f6f1e6] border-t border-[#ddd6c8] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => speakText(inputText, leftLangMode)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-[#ddd6c8] rounded-lg bg-[#fcfbf7] hover:border-[#8b231a] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-4 h-4 text-[#8b231a]" />
                <span>Ascultă</span>
              </button>
              <select
                value={leftLangMode}
                onChange={(e) => setLeftLangMode(e.target.value as 'ro' | 'slav')}
                aria-label="Mod pronunție casetă stânga"
                className="px-2.5 py-2 text-sm bg-[#fcfbf7] border border-[#ddd6c8] rounded-lg"
              >
                <option value="ro">Română (fonetic automat)</option>
                <option value="slav">Slavă / Rusă (aproximare)</option>
              </select>
              {isSpeaking && (
                <button
                  type="button"
                  onClick={stopAudio}
                  className="inline-flex items-center gap-1 px-3 py-2 text-sm border border-[#8b231a] text-[#8b231a] rounded-lg bg-[#fcfbf7] cursor-pointer whitespace-nowrap shrink-0"
                  title="Oprește redarea"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Oprește</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy(inputText, 'Textul sursă a fost copiat.')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm border border-[#ddd6c8] rounded-lg bg-[#fcfbf7] hover:border-[#8b231a] cursor-pointer whitespace-nowrap shrink-0"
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
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-[#ddd6c8] rounded-lg bg-[#fcfbf7] hover:border-[#8b231a] text-[#57514b] cursor-pointer whitespace-nowrap shrink-0"
                title="Șterge textul"
                aria-label="Șterge textul"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel */}
        <div className="bg-[#fcfbf7] border border-[#ddd6c8] rounded-xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-[#ede7da] border-b border-[#ddd6c8] flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-[var(--font-display)] text-xl font-semibold text-[#8b231a] m-0">
              {direction === 'lat2cyr'
                ? 'Rezultat în Chirilică Românească'
                : 'Rezultat Transliterat în Română'}
            </h2>
            <div className="flex items-center gap-3">
              <span className="text-xs text-[#6b655e] tabular-nums whitespace-nowrap">
                {stats.rightWords} cuvinte · {stats.rightChars} caractere
              </span>
              <div className="inline-flex p-0.5 bg-[#e3dccb] rounded-md border border-[#d4cbb7]">
                <button
                  type="button"
                  onClick={() => setOutputView('text')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    outputView === 'text'
                      ? 'bg-[#fcfbf7] text-[#1c1917]'
                      : 'text-[#57514b] hover:text-[#1c1917]'
                  }`}
                >
                  Text continuu
                </button>
                <button
                  type="button"
                  onClick={() => setOutputView('interlinear')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    outputView === 'interlinear'
                      ? 'bg-[#fcfbf7] text-[#1c1917]'
                      : 'text-[#57514b] hover:text-[#1c1917]'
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
              className="w-full min-h-[290px] flex-1 p-5 text-[1.15rem] leading-[1.7] bg-[#f9f6ef] text-[#1c1917] border-0 resize-y focus:outline-none"
            />
          ) : (
            <div className="min-h-[290px] flex-1 p-5 bg-[#f9f6ef] overflow-y-auto max-h-[420px] flex flex-col justify-between gap-4">
              {interlinearTokens.length === 0 ? (
                <p className="text-[#6b655e] text-base">
                  Introdu text în stânga pentru a vedea corespondența cuvânt cu cuvânt.
                </p>
              ) : (
                <div className="flex flex-wrap items-start gap-x-3 gap-y-4">
                  {interlinearTokens.map((tok) => {
                    if (!tok.isWord) return null;
                    const hasNote = Boolean(tok.titloEntry || tok.cyrillicNumber !== null);
                    const isSelected = selectedToken?.id === tok.id;
                    return (
                      <button
                        key={tok.id}
                        type="button"
                        onClick={() => setSelectedToken(isSelected ? null : tok)}
                        className={`text-left px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#8b231a] bg-[#f3e8e5]'
                            : hasNote
                              ? 'border-[#b99552] bg-[#faf4e4] hover:border-[#8b231a]'
                              : 'border-[#e4ddd0] bg-[#fcfbf7] hover:border-[#b5ab99]'
                        }`}
                      >
                        <div className="text-base font-medium text-[#1c1917] leading-snug">
                          {tok.source}
                        </div>
                        <div className="text-sm text-[#8b231a] leading-snug mt-0.5">
                          {tok.target}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedToken && (
                <div className="p-3.5 bg-[#fcfbf7] border border-[#ddd6c8] rounded-lg text-sm text-[#1c1917]">
                  <div className="font-medium text-[#8b231a]">
                    Analiză cuvânt: {selectedToken.source} → {selectedToken.target}
                  </div>
                  {selectedToken.titloEntry && (
                    <div className="mt-1 text-[#57514b]">
                      Abreviere cu titlo: <strong>{selectedToken.titloEntry.expansion}</strong> (
                      {selectedToken.titloEntry.meaningRo})
                    </div>
                  )}
                  {selectedToken.cyrillicNumber !== null &&
                    selectedToken.cyrillicNumber !== undefined && (
                      <div className="mt-1 text-[#57514b] tabular-nums">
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
                      <div className="mt-1 text-[#6b655e]">
                        Transliterare fonetică directă conform ortografiei selectate.
                      </div>
                    )}
                </div>
              )}
            </div>
          )}

          <div className="px-4 py-3 bg-[#f6f1e6] border-t border-[#ddd6c8] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => speakText(outputText, rightLangMode)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-[#ddd6c8] rounded-lg bg-[#fcfbf7] hover:border-[#8b231a] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-4 h-4 text-[#8b231a]" />
                <span>Ascultă</span>
              </button>
              <select
                value={rightLangMode}
                onChange={(e) => setRightLangMode(e.target.value as 'ro' | 'slav')}
                aria-label="Mod pronunție casetă dreapta"
                className="px-2.5 py-2 text-sm bg-[#fcfbf7] border border-[#ddd6c8] rounded-lg"
              >
                <option value="ro">Română (fonetic automat)</option>
                <option value="slav">Slavă / Rusă (aproximare)</option>
              </select>
              {isSpeaking && (
                <button
                  type="button"
                  onClick={stopAudio}
                  className="inline-flex items-center gap-1 px-3 py-2 text-sm border border-[#8b231a] text-[#8b231a] rounded-lg bg-[#fcfbf7] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Oprește</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportTxt}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm border border-[#ddd6c8] rounded-lg bg-[#fcfbf7] hover:border-[#8b231a] cursor-pointer whitespace-nowrap shrink-0"
                title="Descarcă textul și rezultatul în format .txt"
              >
                <Download className="w-4 h-4" />
                <span>Exportă .txt</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy(outputText, 'Rezultatul a fost copiat.')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium bg-[#8b231a] text-[#fcfbf7] rounded-lg hover:bg-[#6d1912] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Copy className="w-4 h-4" />
                <span>Copiază rezultatul</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Virtual Old Cyrillic Keyboard */}
      <section className="bg-[#fcfbf7] border border-[#ddd6c8] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-[var(--font-display)] text-xl font-semibold text-[#8b231a] m-0">
              Tastatură Virtuală — Caractere Chirilice Vechi și Semne Titlo
            </h3>
            <p className="text-sm text-[#6b655e] mt-0.5 mb-0">
              Apasă pe orice literă pentru a o insera la poziția cursorului în caseta din stânga.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsUpper((v) => !v)}
            className="px-4 py-2 text-sm font-medium border border-[#ddd6c8] rounded-lg bg-[#f9f6ef] hover:border-[#8b231a] cursor-pointer whitespace-nowrap shrink-0"
          >
            {isUpper ? 'Comută la minuscule' : 'Comută la majuscule'}
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <div className="text-xs font-medium text-[#6b655e] mb-2">
              Litere specifice chirilicei românești, slavone și semne diacritice (Titlo ◌҃, Mii ҂)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SPECIAL_KEYBOARD_CHARS.map((ch) => {
                const disp = isUpper && ch !== '҃' && ch !== '҂' ? ch.toUpperCase() : ch;
                const label = ch === '҃' ? '◌҃' : disp;
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => insertCharAtCursor(ch)}
                    title={
                      ch === '҃'
                        ? 'Semn Titlo (abreviere / cifră)'
                        : ch === '҂'
                          ? 'Semn de mii pentru cifre chirilice'
                          : `Inserează ${disp}`
                    }
                    className="min-w-[40px] h-10 px-2 text-lg font-medium bg-[#f9f6ef] border border-[#ddd6c8] rounded-lg hover:bg-[#8b231a] hover:text-[#fcfbf7] hover:border-[#8b231a] transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-[#ece6da]">
            <div className="text-xs font-medium text-[#6b655e] mb-2">
              Alfabet chirilic de bază
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BASE_KEYBOARD_CHARS.map((ch) => {
                const disp = isUpper ? ch.toUpperCase() : ch;
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => insertCharAtCursor(ch)}
                    title={`Inserează ${disp}`}
                    className="min-w-[40px] h-10 px-2 text-lg font-medium bg-[#f9f6ef] border border-[#ddd6c8] rounded-lg hover:bg-[#8b231a] hover:text-[#fcfbf7] hover:border-[#8b231a] transition-colors cursor-pointer"
                  >
                    {disp}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
