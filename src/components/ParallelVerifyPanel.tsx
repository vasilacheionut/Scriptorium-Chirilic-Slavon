import React, { useEffect, useMemo, useRef } from 'react';
import { Volume2 } from 'lucide-react';
import { TextSegment } from '../utils/sentences';
import { Direction } from '../utils/transliteration';

interface ParallelVerifyPanelProps {
  leftSegments: TextSegment[];
  rightSegments: TextSegment[];
  activeIndex: number | null;
  isSpeaking: boolean;
  onSelectSentence: (index: number) => void;
  leftTitle: string;
  rightTitle: string;
  direction: Direction;
  textClassName?: string;
}

const KEY_GLYPH_HINTS: Array<{ chars: string[]; display: string; latin: string }> = [
  { chars: ['ѣ', 'Ѣ'], display: 'ѣ', latin: 'ea' },
  { chars: ['ѫ', 'Ѫ'], display: 'ѫ', latin: 'î / â' },
  { chars: ['ꙟ', 'Ꙟ'], display: 'ꙟ', latin: 'în / îm' },
  { chars: ['ꙋ', 'Ꙋ', 'ѹ', 'Ѹ'], display: 'ꙋ', latin: 'u' },
  { chars: ['ъ', 'Ъ'], display: 'ъ', latin: 'ă' },
  { chars: ['ь', 'Ь'], display: 'ь', latin: 'mut' },
  { chars: ['ц', 'Ц'], display: 'ц', latin: 'ț' },
  { chars: ['ч', 'Ч'], display: 'ч', latin: 'ce / ci' },
  { chars: ['ш', 'Ш'], display: 'ш', latin: 'ș' },
  { chars: ['щ', 'Щ'], display: 'щ', latin: 'șt' },
  { chars: ['џ', 'Џ'], display: 'џ', latin: 'ge / gi' },
  { chars: ['я', 'Я', 'ꙗ', 'Ꙗ'], display: 'я', latin: 'ia' },
  { chars: ['ю', 'Ю'], display: 'ю', latin: 'iu' },
  { chars: ['є', 'Є'], display: 'є', latin: 'e / ie' },
  { chars: ['ѧ', 'Ѧ'], display: 'ѧ', latin: 'ia / ea' },
  { chars: ['ѡ', 'Ѡ'], display: 'ѡ', latin: 'o' },
  { chars: ['ѿ', 'Ѿ'], display: 'ѿ', latin: 'ot' },
  { chars: ['ѕ', 'Ѕ'], display: 'ѕ', latin: 'dz / z' },
  { chars: ['ѯ', 'Ѯ'], display: 'ѯ', latin: 'x' },
  { chars: ['ѱ', 'Ѱ'], display: 'ѱ', latin: 'ps' },
  { chars: ['ѳ', 'Ѳ'], display: 'ѳ', latin: 't' },
  { chars: ['ѵ', 'Ѵ'], display: 'ѵ', latin: 'i' },
  { chars: ['і', 'І', 'ї', 'Ї'], display: 'і', latin: 'i' }
];

function getActiveGlyphHints(cyrillicText: string): Array<{ display: string; latin: string }> {
  if (!cyrillicText) return [];
  const found: Array<{ display: string; latin: string }> = [];
  for (const item of KEY_GLYPH_HINTS) {
    if (item.chars.some((ch) => cyrillicText.includes(ch))) {
      found.push({ display: item.display, latin: item.latin });
    }
    if (found.length >= 10) break;
  }
  return found;
}

export const ParallelVerifyPanel: React.FC<ParallelVerifyPanelProps> = React.memo(
  ({
    leftSegments,
    rightSegments,
    activeIndex,
    isSpeaking,
    onSelectSentence,
    leftTitle,
    rightTitle,
    direction,
    textClassName = 'text-base sm:text-[1.06rem] leading-[1.65]'
  }) => {
    const activeRowRef = useRef<HTMLDivElement | null>(null);
    const listRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      if (activeIndex === null) return;
      const row = activeRowRef.current;
      const container = listRef.current;
      if (!row || !container) return;

      const rowRect = row.getBoundingClientRect();
      const cRect = container.getBoundingClientRect();
      const outOfView = rowRect.top < cRect.top + 12 || rowRect.bottom > cRect.bottom - 12;
      if (outOfView) {
        const targetTop = row.offsetTop - container.offsetTop - Math.min(80, container.clientHeight / 4);
        container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
      }
    }, [activeIndex]);

    const activeCyrillicText = useMemo(() => {
      if (activeIndex === null) return '';
      const seg = direction === 'lat2cyr' ? rightSegments[activeIndex] : leftSegments[activeIndex];
      return seg?.text ?? '';
    }, [activeIndex, direction, leftSegments, rightSegments]);

    const activeGlyphHints = useMemo(
      () => getActiveGlyphHints(activeCyrillicText),
      [activeCyrillicText]
    );

    if (leftSegments.length === 0) {
      return (
        <section className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl p-8 text-center text-sm text-[var(--ink-muted)]">
          Introdu text sau alege o povestire pentru a compara frazele în paralel.
        </section>
      );
    }

    return (
      <section
        aria-label="Comparare paralelă frază cu frază"
        className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl overflow-hidden min-w-0"
      >
        {/* Aligned Desktop Column Header */}
        <div className="hidden lg:grid lg:grid-cols-12 bg-[var(--bg-paper-muted)] border-b border-[var(--border-hairline)] text-sm font-semibold">
          <div className="lg:col-span-6 px-4 py-2.5 flex items-center gap-3 text-[var(--accent)] font-display text-lg">
            <span className="w-7 text-center font-mono-data text-xs font-medium text-[var(--ink-muted)]">
              #
            </span>
            <span>{leftTitle}</span>
          </div>
          <div className="lg:col-span-6 px-4 py-2.5 border-l border-[var(--border-hairline)] text-[var(--accent)] font-display text-lg">
            {rightTitle}
          </div>
        </div>

        {/* Single Synchronized Scroll Container */}
        <div
          ref={listRef}
          className="divide-y divide-[var(--border-soft)] max-h-[540px] sm:max-h-[600px] overflow-y-auto"
        >
          {leftSegments.map((leftSeg, idx) => {
            const rightSeg = rightSegments[idx];
            const isActive = activeIndex === idx;
            const isPast = activeIndex !== null && idx < activeIndex;
            const isNewParagraph = idx > 0 && leftSeg.breaksBefore >= 2;

            return (
              <div
                key={leftSeg.id}
                ref={isActive ? activeRowRef : undefined}
                role="button"
                tabIndex={0}
                onClick={() => onSelectSentence(idx)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectSentence(idx);
                  }
                }}
                aria-current={isActive ? 'true' : undefined}
                className={`group relative grid grid-cols-1 lg:grid-cols-12 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--accent)] ${
                  isNewParagraph ? 'border-t-2 border-t-[var(--border-hairline)]' : ''
                } ${
                  isActive
                    ? 'bg-[var(--gold-soft)]'
                    : isPast
                      ? 'bg-[var(--bg-paper)] hover:bg-[var(--bg-paper-inset)]'
                      : 'bg-[var(--bg-paper)] hover:bg-[var(--bg-paper-inset)]'
                }`}
              >
                {/* Clean continuous left accent bar for the active row */}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-0 bottom-0 w-[3px] bg-[var(--accent)]"
                  />
                )}

                {/* Left Column (Source) */}
                <div className="lg:col-span-6 px-4 py-3 sm:py-3.5 flex items-start gap-2.5 sm:gap-3 min-w-0">
                  <span
                    className={`w-7 shrink-0 text-center text-xs font-mono-data pt-1 rounded ${
                      isActive
                        ? 'text-[var(--accent)] font-semibold'
                        : 'text-[var(--ink-muted)] group-hover:text-[var(--accent)]'
                    }`}
                  >
                    {isActive && isSpeaking ? (
                      <Volume2 className="w-4 h-4 mx-auto text-[var(--accent)]" aria-label="Se citește" />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="lg:hidden block text-[10px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                      {leftTitle}
                    </span>
                    <p
                      className={`m-0 break-words ${textClassName} ${
                        isActive
                          ? 'text-[var(--ink)] font-medium'
                          : isPast
                            ? 'text-[var(--ink-secondary)]'
                            : 'text-[var(--ink)]'
                      }`}
                    >
                      {leftSeg.text}
                    </p>
                  </div>
                </div>

                {/* Right Column (Target) */}
                <div
                  className={`lg:col-span-6 px-4 py-3 sm:py-3.5 pl-13 lg:pl-4 lg:border-l border-t lg:border-t-0 border-[var(--border-soft)] min-w-0 ${
                    isActive ? 'bg-[var(--gold-soft)]' : 'bg-[var(--bg-paper-inset)]/60'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <span className="lg:hidden block text-[10px] font-medium uppercase tracking-wider text-[var(--accent)]">
                      {rightTitle}
                    </span>
                    <p
                      className={`m-0 break-words ${textClassName} ${
                        isActive
                          ? 'text-[var(--ink)] font-medium'
                          : isPast
                            ? 'text-[var(--ink-secondary)]'
                            : 'text-[var(--ink)]'
                      }`}
                    >
                      {rightSeg?.text ?? ''}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Contextual Key-Glyph Verification Legend for Active Row */}
        {activeGlyphHints.length > 0 && (
          <div className="px-4 py-2.5 bg-[var(--bg-paper-muted)] border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="font-medium text-[var(--ink-secondary)] shrink-0">
              Cheie citire (fraza {(activeIndex ?? 0) + 1}):
            </span>
            {activeGlyphHints.map((hint) => (
              <span key={hint.display} className="inline-flex items-baseline gap-1 whitespace-nowrap">
                <strong className="text-base text-[var(--accent)] font-semibold leading-none">
                  {hint.display}
                </strong>
                <span className="text-[var(--ink-muted)]">= {hint.latin}</span>
              </span>
            ))}
          </div>
        )}
      </section>
    );
  }
);

ParallelVerifyPanel.displayName = 'ParallelVerifyPanel';
