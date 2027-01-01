import React, { useMemo } from 'react';
import { Calculator, Volume2 } from 'lucide-react';
import { Direction, InterlinearToken } from '../utils/transliteration';

interface InterlinearPanelProps {
  tokens: InterlinearToken[];
  selectedToken: InterlinearToken | null;
  onSelectToken: (tok: InterlinearToken | null) => void;
  direction: Direction;
  onSpeakToken: (text: string) => void;
  onOpenNumeral?: (cyrillic: string) => void;
}

const PUNCT_STRIP_RE = /[.,;:!?«»„”"'()[\]—–…‘’]/g;

export const InterlinearPanel: React.FC<InterlinearPanelProps> = React.memo(
  ({ tokens, selectedToken, onSelectToken, direction, onSpeakToken, onOpenNumeral }) => {
    const wordTokens = useMemo(() => tokens.filter((t) => t.isWord), [tokens]);

    return (
      <div className="min-h-[210px] sm:min-h-[320px] flex-1 p-3.5 sm:p-5 bg-[var(--bg-paper-inset)] overflow-y-auto max-h-[420px] sm:max-h-[460px] flex flex-col justify-between gap-4">
        {wordTokens.length === 0 ? (
          <p className="text-[var(--ink-muted)] text-sm sm:text-base m-0">
            Introdu text în stânga pentru a vedea corespondența cuvânt cu cuvânt.
          </p>
        ) : (
          <div className="flex flex-wrap items-start gap-2 sm:gap-x-2.5 sm:gap-y-3">
            {wordTokens.map((tok) => {
              const hasNote = Boolean(tok.titloEntry || tok.cyrillicNumber !== null);
              const isSelected = selectedToken?.id === tok.id;
              return (
                <button
                  key={tok.id}
                  type="button"
                  onClick={() => onSelectToken(isSelected ? null : tok)}
                  aria-pressed={isSelected}
                  className={`text-left px-2.5 py-2 sm:py-1.5 min-h-[44px] rounded-lg border transition-colors cursor-pointer active:scale-[0.97] ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : hasNote
                        ? 'border-[var(--gold-border)] bg-[var(--gold-soft)] hover:border-[var(--accent)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-paper)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="text-base font-medium text-[var(--ink)] leading-snug">
                    {tok.source}
                  </div>
                  <div className="text-sm text-[var(--accent)] leading-snug mt-0.5">
                    {tok.target}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {selectedToken && (
          <div className="p-3.5 bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-lg text-sm text-[var(--ink)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="font-semibold text-[var(--accent)]">
                {selectedToken.source} → {selectedToken.target}
              </div>
              {selectedToken.titloEntry && (
                <div className="text-[var(--ink-secondary)]">
                  Abreviere cu titlo: <strong>{selectedToken.titloEntry.expansion}</strong> (
                  {selectedToken.titloEntry.meaningRo})
                </div>
              )}
              {selectedToken.cyrillicNumber !== null &&
                selectedToken.cyrillicNumber !== undefined && (
                  <div className="text-[var(--ink-secondary)] tabular-nums">
                    Valoare numerică chirilică: <strong>{selectedToken.cyrillicNumber}</strong>
                    {selectedToken.cyrillicNumber > 5509 && (
                      <>
                        {' '}
                        · An d.Hr.: <strong>{selectedToken.cyrillicNumber - 5508}</strong>
                      </>
                    )}
                  </div>
                )}
              {!selectedToken.titloEntry &&
                (selectedToken.cyrillicNumber === null ||
                  selectedToken.cyrillicNumber === undefined) && (
                  <div className="text-xs text-[var(--ink-muted)]">
                    Transliterare fonetică directă conform ortografiei selectate.
                  </div>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {selectedToken.cyrillicNumber !== null &&
                selectedToken.cyrillicNumber !== undefined &&
                onOpenNumeral && (
                  <button
                    type="button"
                    onClick={() => {
                      const raw =
                        direction === 'lat2cyr' ? selectedToken.target : selectedToken.source;
                      onOpenNumeral(raw.replace(PUNCT_STRIP_RE, ''));
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-medium border border-[var(--gold-border)] rounded-lg bg-[var(--gold-soft)] text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Deschide în cifre</span>
                  </button>
                )}
              <button
                type="button"
                onClick={() =>
                  onSpeakToken(
                    direction === 'lat2cyr' ? selectedToken.source : selectedToken.target
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-medium border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper-inset)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Pronunță</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }
);

InterlinearPanel.displayName = 'InterlinearPanel';
