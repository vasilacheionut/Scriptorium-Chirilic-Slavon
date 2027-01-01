import React from 'react';
import { CornerDownLeft, Delete, Keyboard, Space } from 'lucide-react';
import {
  BASE_KEYBOARD_CHARS,
  CYRILLIC_KEYBOARD_MAP,
  ROMANIAN_DIGRAPH_KEYS,
  ROMANIAN_KEYBOARD_KEYS,
  SPECIAL_KEYBOARD_CHARS
} from '../data/paleography';

interface VirtualKeyboardProps {
  layout: 'chirilic' | 'romana';
  onLayoutChange: (layout: 'chirilic' | 'romana') => void;
  isUpper: boolean;
  onToggleUpper: () => void;
  mobileOpen: boolean;
  onToggleMobileOpen: () => void;
  onInsert: (ch: string, exact?: boolean) => void;
  onBackspace: () => void;
}

export const VirtualKeyboard: React.FC<VirtualKeyboardProps> = React.memo(
  ({
    layout,
    onLayoutChange,
    isUpper,
    onToggleUpper,
    mobileOpen,
    onToggleMobileOpen,
    onInsert,
    onBackspace
  }) => {
    return (
      <section className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl p-4 sm:p-5 space-y-3.5 sm:space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-xl font-semibold text-[var(--accent)] m-0 leading-tight">
              Tastatură Virtuală Paleografică
            </h3>
            <p className="text-xs sm:text-sm text-[var(--ink-muted)] mt-0.5 mb-0">
              Atinge o literă sau semn diacritic (Titlo, Mii) pentru inserare la cursor.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleMobileOpen}
              aria-expanded={mobileOpen}
              className="md:hidden flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[44px] text-sm font-medium border border-[var(--accent-border)] rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] cursor-pointer whitespace-nowrap transition-colors active:scale-[0.98]"
            >
              <Keyboard className="w-4 h-4 shrink-0" />
              <span>{mobileOpen ? 'Ascunde tastatura' : 'Deschide tastatura'}</span>
            </button>

            <div
              role="group"
              aria-label="Aspect tastatură virtuală"
              className={`${
                mobileOpen ? 'grid' : 'hidden'
              } md:inline-flex grid-cols-2 w-full md:w-auto p-1 bg-[var(--bg-paper-muted)] rounded-lg border border-[var(--border-hairline)] gap-0.5`}
            >
              <button
                type="button"
                onClick={() => onLayoutChange('chirilic')}
                aria-pressed={layout === 'chirilic'}
                className={`px-3 py-1.5 min-h-[38px] md:min-h-[34px] text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  layout === 'chirilic'
                    ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                }`}
              >
                Chirilică
              </button>
              <button
                type="button"
                onClick={() => onLayoutChange('romana')}
                aria-pressed={layout === 'romana'}
                className={`px-3 py-1.5 min-h-[38px] md:min-h-[34px] text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  layout === 'romana'
                    ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                }`}
              >
                Română A–Z
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleUpper}
              aria-pressed={isUpper}
              className={`${
                mobileOpen ? 'inline-flex' : 'hidden'
              } md:inline-flex items-center justify-center px-3.5 py-2 min-h-[42px] md:min-h-[38px] text-xs sm:text-sm font-medium border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper-inset)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap shrink-0 transition-colors active:scale-[0.98]`}
            >
              {isUpper ? 'abc' : 'ABC'}
            </button>
          </div>
        </div>

        <div className={`${mobileOpen ? 'block' : 'hidden'} md:block space-y-3.5`}>
          {layout === 'chirilic' ? (
            <>
              <div>
                <div className="text-xs font-medium text-[var(--ink-muted)] mb-2">
                  Slove speciale și semne diacritice (Titlo ◌҃, Mii ҂)
                </div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(46px,1fr))] sm:grid-cols-[repeat(auto-fit,minmax(48px,1fr))] gap-1.5">
                  {SPECIAL_KEYBOARD_CHARS.map((ch) => {
                    const disp = isUpper && ch !== '҃' && ch !== '҂' ? ch.toUpperCase() : ch;
                    const label = ch === '҃' ? '◌҃' : disp;
                    const meta = CYRILLIC_KEYBOARD_MAP[ch];
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => onInsert(ch)}
                        title={meta?.title ?? `Inserează ${disp}`}
                        className="group min-h-[48px] px-1 py-1 flex flex-col items-center justify-center bg-[var(--gold-soft)] text-[var(--ink)] border border-[var(--gold-border)]/70 rounded-lg hover:bg-[#8b231a] dark:hover:bg-[#b33929] hover:text-[#fcfbf7] hover:border-[#8b231a] dark:hover:border-[#b33929] transition-colors cursor-pointer active:scale-[0.95]"
                      >
                        <span className="text-lg font-medium leading-none">{label}</span>
                        <span className="text-[10px] leading-none mt-1 text-[var(--ink-muted)] group-hover:text-[#f9e8c9] whitespace-nowrap">
                          {meta?.hint ?? ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-soft)]">
                <div className="text-xs font-medium text-[var(--ink-muted)] mb-2">
                  Alfabet chirilic de bază
                </div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(46px,1fr))] sm:grid-cols-10 lg:grid-cols-[repeat(14,minmax(0,1fr))] gap-1.5">
                  {BASE_KEYBOARD_CHARS.map((ch) => {
                    const disp = isUpper ? ch.toUpperCase() : ch;
                    const meta = CYRILLIC_KEYBOARD_MAP[ch];
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => onInsert(ch)}
                        title={meta?.title ?? `Inserează ${disp}`}
                        className="group min-h-[48px] px-1 py-1 flex flex-col items-center justify-center bg-[var(--bg-paper-inset)] text-[var(--ink)] border border-[var(--border-hairline)] rounded-lg hover:bg-[#8b231a] dark:hover:bg-[#b33929] hover:text-[#fcfbf7] hover:border-[#8b231a] dark:hover:border-[#b33929] transition-colors cursor-pointer active:scale-[0.95]"
                      >
                        <span className="text-lg font-medium leading-none">{disp}</span>
                        <span className="text-[10px] leading-none mt-1 text-[var(--ink-muted)] group-hover:text-[#f9e8c9] whitespace-nowrap">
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
                <div className="text-xs font-medium text-[var(--ink-muted)] mb-2">
                  Diacritice și grupuri de litere românești
                </div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(50px,1fr))] sm:flex sm:flex-wrap gap-1.5">
                  {ROMANIAN_DIGRAPH_KEYS.map((item) => {
                    const disp = isUpper
                      ? item.ch.charAt(0).toUpperCase() + item.ch.slice(1)
                      : item.ch;
                    return (
                      <button
                        key={item.ch}
                        type="button"
                        onClick={() => onInsert(disp, true)}
                        title={item.title}
                        className={`group min-w-[48px] min-h-[48px] px-2 py-1 flex flex-col items-center justify-center rounded-lg border transition-colors cursor-pointer active:scale-[0.95] ${
                          item.isDiacritic
                            ? 'bg-[var(--gold-soft)] text-[var(--accent)] border-[var(--gold-border)]/70 hover:bg-[#8b231a] dark:hover:bg-[#b33929] hover:text-[#fcfbf7] hover:border-[#8b231a] dark:hover:border-[#b33929]'
                            : 'bg-[var(--bg-paper-inset)] text-[var(--ink)] border-[var(--border-hairline)] hover:bg-[#8b231a] dark:hover:bg-[#b33929] hover:text-[#fcfbf7] hover:border-[#8b231a] dark:hover:border-[#b33929]'
                        }`}
                      >
                        <span className="text-base font-semibold leading-none">{disp}</span>
                        <span className="text-[11px] leading-none mt-1 text-[var(--ink-muted)] group-hover:text-[#f9e8c9] whitespace-nowrap">
                          {item.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-soft)]">
                <div className="text-xs font-medium text-[var(--ink-muted)] mb-2">
                  Alfabetul românesc complet (A–Z)
                </div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(46px,1fr))] sm:flex sm:flex-wrap gap-1.5">
                  {ROMANIAN_KEYBOARD_KEYS.map((item) => {
                    const disp = isUpper ? item.ch.toUpperCase() : item.ch;
                    return (
                      <button
                        key={item.ch}
                        type="button"
                        onClick={() => onInsert(item.ch)}
                        title={item.title}
                        className={`group min-w-[44px] min-h-[48px] px-1.5 py-1 flex flex-col items-center justify-center rounded-lg border transition-colors cursor-pointer active:scale-[0.95] ${
                          item.isDiacritic
                            ? 'bg-[var(--gold-soft)] text-[var(--accent)] border-[var(--gold-border)]/70 hover:bg-[#8b231a] dark:hover:bg-[#b33929] hover:text-[#fcfbf7] hover:border-[#8b231a] dark:hover:border-[#b33929]'
                            : 'bg-[var(--bg-paper-inset)] text-[var(--ink)] border-[var(--border-hairline)] hover:bg-[#8b231a] dark:hover:bg-[#b33929] hover:text-[#fcfbf7] hover:border-[#8b231a] dark:hover:border-[#b33929]'
                        }`}
                      >
                        <span className="text-base font-semibold leading-none">{disp}</span>
                        <span className="text-[11px] leading-none mt-1 text-[var(--ink-muted)] group-hover:text-[#f9e8c9] whitespace-nowrap">
                          {item.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Quick editing row */}
          <div className="pt-2.5 border-t border-[var(--border-soft)] flex items-center gap-2">
            <button
              type="button"
              onClick={() => onInsert(' ', true)}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-xs sm:text-sm font-medium text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink)] cursor-pointer transition-colors active:scale-[0.98]"
            >
              <Space className="w-4 h-4" />
              <span>Spațiu</span>
            </button>
            <button
              type="button"
              onClick={() => onInsert('\n', true)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-xs sm:text-sm font-medium text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink)] cursor-pointer transition-colors active:scale-[0.98] whitespace-nowrap"
            >
              <CornerDownLeft className="w-4 h-4" />
              <span>Rând nou</span>
            </button>
            <button
              type="button"
              onClick={onBackspace}
              aria-label="Șterge caracterul anterior"
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-xs sm:text-sm font-medium text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer transition-colors active:scale-[0.98] whitespace-nowrap"
            >
              <Delete className="w-4 h-4" />
              <span className="hidden sm:inline">Șterge</span>
            </button>
          </div>
        </div>
      </section>
    );
  }
);

VirtualKeyboard.displayName = 'VirtualKeyboard';
