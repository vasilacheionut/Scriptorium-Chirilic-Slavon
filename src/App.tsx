import { useEffect, useRef, useState } from 'react';
import { EXAMPLES } from './data/paleography';
import { DecodeMode, Direction, OrthoStyle } from './utils/transliteration';
import { TransliteratorView } from './components/TransliteratorView';
import { NumeralsView } from './components/NumeralsView';
import { GuideView } from './components/GuideView';
import { AuditView } from './components/AuditView';

type TabId = 'transliterator' | 'numerals' | 'guide' | 'audit';

const STORAGE_KEYS = {
  text: 'scriptorium_input_text',
  direction: 'scriptorium_direction',
  ortho: 'scriptorium_ortho_style',
  decode: 'scriptorium_decode_mode'
} as const;

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('transliterator');

  const [inputText, setInputText] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.text);
      return saved !== null ? saved : EXAMPLES[0].text;
    } catch {
      return EXAMPLES[0].text;
    }
  });

  const [direction, setDirection] = useState<Direction>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.direction);
      return saved === 'cyr2lat' ? 'cyr2lat' : 'lat2cyr';
    } catch {
      return 'lat2cyr';
    }
  });

  const [orthoStyle, setOrthoStyle] = useState<OrthoStyle>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ortho);
      if (saved === 'slavon' || saved === 'tranzitie') return saved;
      return 'clasic';
    } catch {
      return 'clasic';
    }
  });

  const [decodeMode, setDecodeMode] = useState<DecodeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.decode);
      return saved === 'slavonic' ? 'slavonic' : 'romanian';
    } catch {
      return 'romanian';
    }
  });

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2600);
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.text, inputText);
    } catch {
      // Ignore storage quota errors
    }
  }, [inputText]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.direction, direction);
    } catch {
      // Ignore storage errors
    }
  }, [direction]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ortho, orthoStyle);
    } catch {
      // Ignore storage errors
    }
  }, [orthoStyle]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.decode, decodeMode);
    } catch {
      // Ignore storage errors
    }
  }, [decodeMode]);

  const navItems: Array<{ id: TabId; label: string }> = [
    { id: 'transliterator', label: 'Transliterator' },
    { id: 'numerals', label: 'Cifre Chirilice' },
    { id: 'guide', label: 'Ghid Paleografic' },
    { id: 'audit', label: 'Audit & Cod' }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f2eb] text-[#1c1917] overflow-x-hidden">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="border-b border-[#ddd6c8] bg-[#fcfbf7]">
        <div className="max-w-[1320px] mx-auto px-3.5 sm:px-6 py-2.5 sm:py-4 flex items-center justify-between gap-2 sm:gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('transliterator');
            }}
            className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0 no-underline"
          >
            <span
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-gradient-to-br from-[#8b231a] to-[#59140e] text-[#f9e8c9] border-2 border-[#b08438] grid place-items-center text-lg sm:text-xl font-bold shrink-0"
              aria-hidden="true"
            >
              Ѫ
            </span>
            <span className="font-[var(--font-display)] text-xl sm:text-2xl font-bold tracking-tight text-[#8b231a] whitespace-nowrap">
              Scriptorium
            </span>
          </a>

          <nav
            aria-label="Navigare principală"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-[#8b231a] text-[#8b231a]'
                      : 'border-transparent text-[#57514b] hover:text-[#1c1917]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('audit')}
              className="px-3 sm:px-4 py-2 min-h-[38px] sm:min-h-0 text-xs sm:text-sm font-medium bg-[#8b231a] text-[#fcfbf7] rounded-lg hover:bg-[#6d1912] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cod Îmbunătățit
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="md:hidden border-t border-[#ece6da] px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3.5 py-2 min-h-[40px] text-sm font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-[#8b231a] text-[#fcfbf7]'
                    : 'bg-[#f5f2eb] text-[#57514b] hover:text-[#1c1917]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6 min-w-0">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between gap-1.5 sm:gap-4 border-b border-[#ddd6c8] pb-3 sm:pb-4">
          <h1 className="font-[var(--font-display)] text-2xl sm:text-4xl font-semibold text-[#1c1917] m-0 [text-wrap:balance]">
            Scriptorium Chirilic &amp; Slavon
          </h1>
          <p className="text-xs sm:text-sm text-[#6b655e] m-0">
            Transliterare bidirecțională · Decodare titlo &amp; cifre chirilice · Atelier paleografic
          </p>
        </div>

        {activeTab === 'transliterator' && (
          <TransliteratorView
            inputText={inputText}
            setInputText={setInputText}
            direction={direction}
            setDirection={setDirection}
            orthoStyle={orthoStyle}
            setOrthoStyle={setOrthoStyle}
            decodeMode={decodeMode}
            setDecodeMode={setDecodeMode}
            onNotify={notify}
          />
        )}

        {activeTab === 'numerals' && <NumeralsView onNotify={notify} />}

        {activeTab === 'guide' && <GuideView />}

        {activeTab === 'audit' && <AuditView onNotify={notify} />}
      </main>

      <footer className="border-t border-[#ddd6c8] bg-[#fcfbf7] py-4 px-4 sm:px-6 text-xs text-[#6b655e]">
        <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-3 text-center sm:text-left">
          <span>Scriptorium Chirilic &amp; Slavon</span>
          <span>Română (Latin) ↔ Chirilică Românească &amp; Slavonă Bisericească</span>
        </div>
      </footer>

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-50 px-4 py-2.5 text-sm text-center sm:text-left bg-[#1c1917] text-[#fcfbf7] border border-[#3d3733] rounded-lg shadow-lg"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
