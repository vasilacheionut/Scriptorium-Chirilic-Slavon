import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Calculator, Code2, Languages, Library, Moon, Sun, X } from 'lucide-react';
import { EXAMPLES } from './data/paleography';
import type { RomanianStory } from './data/stories';
import { DecodeMode, Direction, OrthoStyle } from './utils/transliteration';
import { TransliteratorView } from './components/TransliteratorView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ViewSkeleton } from './components/ViewSkeleton';

const StoriesView = lazy(() =>
  import('./components/StoriesView').then((m) => ({ default: m.StoriesView }))
);
const NumeralsView = lazy(() =>
  import('./components/NumeralsView').then((m) => ({ default: m.NumeralsView }))
);
const GuideView = lazy(() =>
  import('./components/GuideView').then((m) => ({ default: m.GuideView }))
);
const AuditView = lazy(() =>
  import('./components/AuditView').then((m) => ({ default: m.AuditView }))
);

type TabId = 'transliterator' | 'stories' | 'numerals' | 'guide' | 'audit';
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
      param === 'stories' ||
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

const NAV_ITEMS: Array<{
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
    id: 'stories',
    label: 'Povestiri',
    shortLabel: 'Povești',
    shortcut: 'Alt+2',
    icon: Library
  },
  {
    id: 'numerals',
    label: 'Cifre Chirilice',
    shortLabel: 'Cifre',
    shortcut: 'Alt+3',
    icon: Calculator
  },
  {
    id: 'guide',
    label: 'Ghid Paleografic',
    shortLabel: 'Ghid',
    shortcut: 'Alt+4',
    icon: BookOpen
  },
  {
    id: 'audit',
    label: 'Audit & Cod',
    shortLabel: 'Cod',
    shortcut: 'Alt+5',
    icon: Code2
  }
];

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
  const [numeralSeed, setNumeralSeed] = useState<string | null>(null);
  const [followSeed, setFollowSeed] = useState<{
    id: number;
    autoPlay: boolean;
    label: string;
  } | null>(null);
  const followSeedCounterRef = useRef(1);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const selectTab = useCallback((tab: TabId) => {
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
  }, []);

  const openNumeralInCalculator = useCallback(
    (cyrillic: string) => {
      setNumeralSeed(cyrillic);
      selectTab('numerals');
    },
    [selectTab]
  );

  const clearNumeralSeed = useCallback(() => {
    setNumeralSeed(null);
  }, []);

  const clearFollowSeed = useCallback(() => {
    setFollowSeed(null);
  }, []);

  const openStoryInTransliterator = useCallback(
    (story: RomanianStory, autoPlay: boolean) => {
      setInputText(story.text);
      setDirection('lat2cyr');
      setDecodeMode('romanian');
      setFollowSeed({
        id: followSeedCounterRef.current++,
        autoPlay,
        label: story.title
      });
      selectTab('transliterator');
    },
    [selectTab]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const map: Record<string, TabId> = {
        '1': 'transliterator',
        '2': 'stories',
        '3': 'numerals',
        '4': 'guide',
        '5': 'audit'
      };
      const target = map[e.key];
      if (target) {
        e.preventDefault();
        selectTab(target);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectTab]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#181614' : '#fcfbf7');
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

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--ink)] overflow-x-hidden transition-colors duration-200 pb-[72px] md:pb-0">
      <a href="#main-content" className="skip-link">
        Sari la conținut
      </a>

      {/* Clean 3-Zone Sticky Editorial Top Bar */}
      <header className="sticky top-0 z-30 pt-safe border-b border-[var(--border-hairline)] bg-[var(--bg-paper)]/95 backdrop-blur-md transition-colors duration-200">
        <div className="max-w-[1360px] mx-auto px-3.5 sm:px-6 h-[54px] sm:h-[64px] flex items-center justify-between gap-3 sm:gap-8">
          {/* Zone 1: Brand wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              selectTab('transliterator');
            }}
            className="flex items-center gap-2.5 min-w-0 shrink-0 no-underline rounded-lg"
          >
            <span
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-gradient-to-br from-[#8b231a] to-[#59140e] dark:from-[#b33929] dark:to-[#6d1b12] text-[#f9e8c9] border border-[#b08438] dark:border-[#c89a4b] grid place-items-center text-base sm:text-lg font-bold shrink-0"
              aria-hidden="true"
            >
              Ѫ
            </span>
            <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--accent)] whitespace-nowrap">
              Scriptorium
            </span>
          </a>

          {/* Zone 2: Clean typographic nav links */}
          <nav
            aria-label="Navigare principală"
            className="hidden md:flex items-center gap-7 lg:gap-8 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  title={`${item.label} (${item.shortcut})`}
                  className={`relative py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-[var(--accent)] text-[var(--accent)] font-semibold'
                      : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single utility action cluster (Install + Theme) */}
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
              className="w-10 h-10 grid place-items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer shrink-0 active:scale-[0.96]"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <OfflineIndicator />

      <main
        id="main-content"
        className="flex-1 max-w-[1360px] w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6 min-w-0"
      >
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4 border-b border-[var(--border-hairline)] pb-3 sm:pb-3.5">
          <h1 className="font-display text-2xl sm:text-[2.1rem] lg:text-[2.35rem] font-semibold tracking-tight text-[var(--ink)] m-0 leading-tight [text-wrap:balance]">
            Scriptorium Chirilic &amp; Slavon
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-muted)] m-0">
            Transliterare bidirecțională · Titlo &amp; cifre chirilice · Atelier paleografic
          </p>
        </div>

        <div key={activeTab} className="animate-view-enter min-w-0">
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
              onOpenNumeral={openNumeralInCalculator}
              onNotify={notify}
              followSeed={followSeed}
              onConsumeFollowSeed={clearFollowSeed}
            />
          )}

          {activeTab === 'stories' && (
            <Suspense fallback={<ViewSkeleton />}>
              <StoriesView
                orthoStyle={orthoStyle}
                onOpenStory={openStoryInTransliterator}
                onNotify={notify}
              />
            </Suspense>
          )}

          {activeTab === 'numerals' && (
            <Suspense fallback={<ViewSkeleton />}>
              <NumeralsView
                onNotify={notify}
                initialCyrillic={numeralSeed}
                onConsumeInitial={clearNumeralSeed}
              />
            </Suspense>
          )}

          {activeTab === 'guide' && (
            <Suspense fallback={<ViewSkeleton />}>
              <GuideView onNotify={notify} onOpenNumeral={openNumeralInCalculator} />
            </Suspense>
          )}

          {activeTab === 'audit' && (
            <Suspense fallback={<ViewSkeleton />}>
              <AuditView onNotify={notify} />
            </Suspense>
          )}
        </div>
      </main>

      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-paper)] py-4 px-4 sm:px-6 text-xs text-[var(--ink-muted)] transition-colors duration-200">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-3 text-center sm:text-left">
          <span>Scriptorium Chirilic &amp; Slavon · Funcționează și offline (PWA)</span>
          <span>Română (Latin) ↔ Chirilică Românească &amp; Slavonă Bisericească</span>
        </div>
      </footer>

      {/* Thumb-friendly Fixed Bottom Tab Bar on Mobile */}
      <nav
        aria-label="Navigare mobilă"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border-hairline)] bg-[var(--bg-paper)]/96 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-[56px]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[var(--accent)] font-semibold'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-4 right-4 h-[2px] rounded-b bg-[var(--accent)]"
                  />
                )}
                <Icon className="w-[19px] h-[19px]" strokeWidth={isActive ? 2.2 : 1.75} />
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
          className="no-print fixed bottom-[72px] md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-50 pl-4 pr-2.5 py-2.5 text-sm bg-[#1c1917] dark:bg-[#2a2521] text-[#fcfbf7] dark:text-[#f3eee5] border border-[#3d3733] dark:border-[#4d443b] rounded-lg shadow-lg flex items-center justify-between gap-3 animate-view-enter"
        >
          <span className="leading-snug">{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label="Închide notificarea"
            className="w-7 h-7 grid place-items-center rounded text-[#c2b9ac] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
