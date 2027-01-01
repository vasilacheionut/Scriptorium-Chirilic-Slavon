import { useEffect, useRef, useState } from 'react';
import { BookOpen, Calculator, Code2, Languages, Moon, Sun } from 'lucide-react';
import { EXAMPLES } from './data/paleography';
import { DecodeMode, Direction, OrthoStyle } from './utils/transliteration';
import { TransliteratorView } from './components/TransliteratorView';
import { NumeralsView } from './components/NumeralsView';
import { GuideView } from './components/GuideView';
import { AuditView } from './components/AuditView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

type TabId = 'transliterator' | 'numerals' | 'guide' | 'audit';
type ThemeMode = 'light' | 'dark';

const STORAGE_KEYS = {
  text: 'scriptorium_input_text',
  direction: 'scriptorium_direction',
  ortho: 'scriptorium_ortho_style',
  decode: 'scriptorium_decode_mode',
  theme: 'scriptorium_theme'
} as const;

const REMOVED_SAMPLE_PREFIXES = [
  'Ѿтолѣ начатъ іи҃съ проповѣдати',
  'Ѿтоли начатъ іи҃съ проповѣдати',
  'Кꙋ врѣрѣ татълꙋи ши кꙋ ажꙋторюл',
  'Кꙋ кꙋвѫнтꙋл лꙋи дм҃нꙋл',
  'Mudromu i plemenitomu, i cistitomu'
];

const CYRILLIC_RE = /[\u0400-\u052F\u2DE0-\u2DFF\uA640-\uA69F]/;
const LATIN_RE = /[A-Za-zĂÂÎȘȚăâîșț]/;

function readInitialTab(): TabId {
  try {
    const param = new URLSearchParams(window.location.search).get('tab');
    if (
      param === 'transliterator' ||
      param === 'numerals' ||
      param === 'guide' ||
      param === 'audit'
    ) {
      return param;
    }
  } catch {
    // Ignore URL parsing errors
  }
  return 'transliterator';
}

function readInitialWorkspace(): {
  text: string;
  direction: Direction;
  decodeMode: DecodeMode;
} {
  try {
    const savedText = localStorage.getItem(STORAGE_KEYS.text);
    const savedDir = localStorage.getItem(STORAGE_KEYS.direction);
    const savedDecode = localStorage.getItem(STORAGE_KEYS.decode);

    const trimmed = savedText?.trim() ?? '';
    const isRemovedSample = REMOVED_SAMPLE_PREFIXES.some((prefix) =>
      trimmed.startsWith(prefix)
    );

    if (!trimmed || isRemovedSample) {
      return {
        text: EXAMPLES[0].text,
        direction: 'lat2cyr',
        decodeMode: 'romanian'
      };
    }

    let direction: Direction = savedDir === 'cyr2lat' ? 'cyr2lat' : 'lat2cyr';
    if (direction === 'lat2cyr' && CYRILLIC_RE.test(trimmed) && !LATIN_RE.test(trimmed)) {
      direction = 'cyr2lat';
    }

    return {
      text: savedText ?? EXAMPLES[0].text,
      direction,
      decodeMode: savedDecode === 'slavonic' ? 'slavonic' : 'romanian'
    };
  } catch {
    return {
      text: EXAMPLES[0].text,
      direction: 'lat2cyr',
      decodeMode: 'romanian'
    };
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>(() => readInitialTab());

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      if (saved === 'dark' || saved === 'light') return saved;
      if (
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches
      ) {
        return 'dark';
      }
    } catch {
      // Ignore storage errors
    }
    return 'light';
  });

  const [initialWorkspace] = useState(() => readInitialWorkspace());
  const [inputText, setInputText] = useState<string>(initialWorkspace.text);
  const [direction, setDirection] = useState<Direction>(initialWorkspace.direction);

  const [orthoStyle, setOrthoStyle] = useState<OrthoStyle>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ortho);
      if (saved === 'slavon' || saved === 'tranzitie') return saved;
      return 'clasic';
    } catch {
      return 'clasic';
    }
  });

  const [decodeMode, setDecodeMode] = useState<DecodeMode>(initialWorkspace.decodeMode);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3000);
  };

  const selectTab = (tab: TabId) => {
    setActiveTab(tab);
    try {
      const url = new URL(window.location.href);
      if (tab === 'transliterator') {
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('tab', tab);
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history API restrictions
    }
    if (window.scrollY > 120) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const map: Record<string, TabId> = {
        '1': 'transliterator',
        '2': 'numerals',
        '3': 'guide',
        '4': 'audit'
      };
      const target = map[e.key];
      if (target) {
        e.preventDefault();
        selectTab(target);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#191715' : '#fcfbf7');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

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

  const navItems: Array<{
    id: TabId;
    label: string;
    shortLabel: string;
    shortcut: string;
    icon: typeof Languages;
  }> = [
    {
      id: 'transliterator',
      label: 'Transliterator',
      shortLabel: 'Text',
      shortcut: 'Alt+1',
      icon: Languages
    },
    {
      id: 'numerals',
      label: 'Cifre Chirilice',
      shortLabel: 'Cifre',
      shortcut: 'Alt+2',
      icon: Calculator
    },
    {
      id: 'guide',
      label: 'Ghid Paleografic',
      shortLabel: 'Ghid',
      shortcut: 'Alt+3',
      icon: BookOpen
    },
    {
      id: 'audit',
      label: 'Audit & Cod',
      shortLabel: 'Cod',
      shortcut: 'Alt+4',
      icon: Code2
    }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f2eb] dark:bg-[#11100f] text-[#1c1917] dark:text-[#f2ede4] overflow-x-hidden transition-colors duration-200 pb-[72px] md:pb-0">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="pt-safe border-b border-[#ddd6c8] dark:border-[#2e2a26] bg-[#fcfbf7]/95 dark:bg-[#191715]/95 backdrop-blur-sm transition-colors duration-200">
        <div className="max-w-[1320px] mx-auto px-3.5 sm:px-6 h-[56px] sm:h-[68px] flex items-center justify-between gap-2 sm:gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              selectTab('transliterator');
            }}
            className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0 no-underline rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b231a]"
          >
            <span
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-gradient-to-br from-[#8b231a] to-[#59140e] dark:from-[#b33929] dark:to-[#6d1b12] text-[#f9e8c9] border-2 border-[#b08438] dark:border-[#c89a4b] grid place-items-center text-lg sm:text-xl font-bold shrink-0"
              aria-hidden="true"
            >
              Ѫ
            </span>
            <span className="font-[var(--font-display)] text-xl sm:text-2xl font-bold tracking-tight text-[#8b231a] dark:text-[#e26d5c] whitespace-nowrap">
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
                  onClick={() => selectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  title={`${item.label} (${item.shortcut})`}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8b231a] ${
                    isActive
                      ? 'border-[#8b231a] dark:border-[#e26d5c] text-[#8b231a] dark:text-[#e26d5c]'
                      : 'border-transparent text-[#57514b] dark:text-[#b8afa2] hover:text-[#1c1917] dark:hover:text-[#f2ede4]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex">
              <PWAInstallButton
                onInstalled={() => notify('Scriptorium a fost instalat pe dispozitiv.')}
              />
            </span>
            <span className="inline-flex sm:hidden">
              <PWAInstallButton
                compact
                onInstalled={() => notify('Scriptorium a fost instalat pe dispozitiv.')}
              />
            </span>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Comută la tema luminoasă' : 'Comută la tema întunecată'}
              title={theme === 'dark' ? 'Temă luminoasă' : 'Temă întunecată'}
              className="w-10 h-10 grid place-items-center rounded-lg border border-[#ddd6c8] dark:border-[#38322d] bg-[#f9f6ef] dark:bg-[#221f1c] text-[#57514b] dark:text-[#e4d5b7] hover:border-[#8b231a] dark:hover:border-[#c94a38] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b231a]"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => selectTab('audit')}
              className="hidden sm:inline-flex items-center px-4 py-2 min-h-[40px] text-sm font-medium bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] rounded-lg hover:bg-[#6d1912] dark:hover:bg-[#992d1f] transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b231a]"
            >
              Cod Îmbunătățit
            </button>
          </div>
        </div>
      </header>

      <OfflineIndicator />

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6 min-w-0">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between gap-1 sm:gap-4 border-b border-[#ddd6c8] dark:border-[#2e2a26] pb-3 sm:pb-4">
          <h1 className="font-[var(--font-display)] text-2xl sm:text-4xl font-semibold text-[#1c1917] dark:text-[#f2ede4] m-0 [text-wrap:balance]">
            Scriptorium Chirilic &amp; Slavon
          </h1>
          <p className="text-xs sm:text-sm text-[#6b655e] dark:text-[#9c9284] m-0">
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

      <footer className="border-t border-[#ddd6c8] dark:border-[#2e2a26] bg-[#fcfbf7] dark:bg-[#191715] py-4 px-4 sm:px-6 text-xs text-[#6b655e] dark:text-[#9c9284] transition-colors duration-200">
        <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-3 text-center sm:text-left">
          <span>Scriptorium Chirilic &amp; Slavon · Funcționează și offline (PWA)</span>
          <span>Română (Latin) ↔ Chirilică Românească &amp; Slavonă Bisericească</span>
        </div>
      </footer>

      {/* Thumb-friendly Fixed Bottom Tab Bar on Mobile */}
      <nav
        aria-label="Navigare mobilă"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#ddd6c8] dark:border-[#2e2a26] bg-[#fcfbf7]/95 dark:bg-[#191715]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-4 h-[58px]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#8b231a] dark:text-[#e26d5c] font-semibold'
                    : 'text-[#6b655e] dark:text-[#9c9284] hover:text-[#1c1917] dark:hover:text-[#f2ede4]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.2 : 1.8} />
                <span className="text-[11px] leading-tight tracking-tight">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-[76px] md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-50 px-4 py-2.5 text-sm text-center sm:text-left bg-[#1c1917] dark:bg-[#2a2521] text-[#fcfbf7] dark:text-[#f2ede4] border border-[#3d3733] dark:border-[#4b433b] rounded-lg shadow-lg"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
