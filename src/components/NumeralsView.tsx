import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Delete } from 'lucide-react';
import { cyrillicToNumber, numberToCyrillic } from '../utils/transliteration';
import { copyToClipboard } from '../utils/clipboard';

interface NumeralsViewProps {
  onNotify: (msg: string) => void;
  initialCyrillic?: string | null;
  onConsumeInitial?: () => void;
}

const HISTORICAL_DATES = [
  { label: 'Psaltirea — BAR Ms. sl. 205', cyrillic: '҂ѕѡн҃д', adYear: 1346, amYear: 6854 },
  { label: 'Scrisoarea lui Neacșu', cyrillic: '҂зк҃ѳ', adYear: 1521, amYear: 7029 },
  { label: 'Tetraevanghelul lui Coresi', cyrillic: '҂зѯ҃ѳ', adYear: 1561, amYear: 7069 },
  { label: 'Apostolul — BAR Ms. sl. 22', cyrillic: '҂зрз҃і', adYear: 1609, amYear: 7117 },
  { label: 'Cazania lui Varlaam', cyrillic: '҂зрн҃а', adYear: 1643, amYear: 7151 },
  { label: 'Biblia de la București', cyrillic: '҂зрч҃ѕ', adYear: 1688, amYear: 7196 }
];

const NUMERAL_KEYS = [
  { ch: '҂', hint: '×1000', isSign: true },
  { ch: 'а', hint: '1' },
  { ch: 'в', hint: '2' },
  { ch: 'г', hint: '3' },
  { ch: 'д', hint: '4' },
  { ch: 'е', hint: '5' },
  { ch: 'ѕ', hint: '6' },
  { ch: 'з', hint: '7' },
  { ch: 'и', hint: '8' },
  { ch: 'ѳ', hint: '9' },
  { ch: 'і', hint: '10' },
  { ch: 'к', hint: '20' },
  { ch: 'л', hint: '30' },
  { ch: 'м', hint: '40' },
  { ch: 'н', hint: '50' },
  { ch: 'ѯ', hint: '60' },
  { ch: 'о', hint: '70' },
  { ch: 'п', hint: '80' },
  { ch: 'ч', hint: '90' },
  { ch: 'р', hint: '100' },
  { ch: 'с', hint: '200' },
  { ch: 'т', hint: '300' },
  { ch: 'ꙋ', hint: '400' },
  { ch: 'ф', hint: '500' },
  { ch: 'х', hint: '600' },
  { ch: 'ѱ', hint: '700' },
  { ch: 'ѡ', hint: '800' },
  { ch: 'ц', hint: '900' },
  { ch: '҃', hint: 'titlo', isSign: true }
];

const GLYPH_VALUES: Record<string, number> = {
  а: 1,
  в: 2,
  г: 3,
  д: 4,
  е: 5,
  ѕ: 6,
  з: 7,
  и: 8,
  ѳ: 9,
  і: 10,
  ї: 10,
  к: 20,
  л: 30,
  м: 40,
  н: 50,
  ѯ: 60,
  о: 70,
  п: 80,
  ч: 90,
  р: 100,
  с: 200,
  т: 300,
  ꙋ: 400,
  ѹ: 400,
  у: 400,
  ѵ: 400,
  ф: 500,
  х: 600,
  ѱ: 700,
  ѡ: 800,
  ѿ: 800,
  ц: 900
};

function getNumeralBreakdown(raw: string): Array<{ token: string; value: number }> {
  const cleaned = raw.replace(/[\u0483\u0487\s]/g, '').toLowerCase();
  const parts: Array<{ token: string; value: number }> = [];
  let thousandsPending = false;

  for (const ch of cleaned) {
    if (ch === '҂') {
      thousandsPending = true;
      continue;
    }
    const baseVal = GLYPH_VALUES[ch];
    if (!baseVal) {
      thousandsPending = false;
      continue;
    }
    if (thousandsPending) {
      parts.push({ token: `҂${ch}`, value: baseVal * 1000 });
      thousandsPending = false;
    } else {
      parts.push({ token: ch, value: baseVal });
    }
  }
  return parts;
}

export const NumeralsView: React.FC<NumeralsViewProps> = React.memo(
  ({ onNotify, initialCyrillic, onConsumeInitial }) => {
    const [cyrInput, setCyrInput] = useState<string>('҂зк҃ѳ');
    const [arabInput, setArabInput] = useState<string>('1521');
    const [useByzantineEra, setUseByzantineEra] = useState<boolean>(true);
    const [copiedSlot, setCopiedSlot] = useState<'decoded' | 'encoded' | null>(null);
    const copyTimerRef = useRef<number | null>(null);

    useEffect(() => {
      if (initialCyrillic) {
        setCyrInput(initialCyrillic);
        const val = cyrillicToNumber(initialCyrillic);
        if (val !== null) {
          if (val >= 5509) {
            setArabInput(String(val - 5508));
            setUseByzantineEra(true);
          } else {
            setArabInput(String(val));
            setUseByzantineEra(false);
          }
        }
        onConsumeInitial?.();
      }
    }, [initialCyrillic, onConsumeInitial]);

    useEffect(() => {
      return () => {
        if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      };
    }, []);

    const decodedValue = useMemo(() => cyrillicToNumber(cyrInput), [cyrInput]);
    const breakdown = useMemo(
      () => (decodedValue !== null ? getNumeralBreakdown(cyrInput) : []),
      [cyrInput, decodedValue]
    );

    const encodedCyrillic = useMemo(() => {
      const parsed = parseInt(arabInput, 10);
      if (Number.isNaN(parsed) || parsed <= 0 || parsed > 9999) return '';
      const target = useByzantineEra ? parsed + 5508 : parsed;
      return target <= 9999 ? numberToCyrillic(target) : '';
    }, [arabInput, useByzantineEra]);

    const arabValidationMsg = useMemo(() => {
      const trimmed = arabInput.trim();
      if (!trimmed) return null;
      const parsed = parseInt(trimmed, 10);
      if (Number.isNaN(parsed) || parsed <= 0) {
        return 'Introdu un număr întreg pozitiv (începând de la 1).';
      }
      const maxArab = useByzantineEra ? 4491 : 9999;
      if (parsed > maxArab) {
        return useByzantineEra
          ? 'În era bizantină (+5508), anul maxim reprezentabil cu cifre chirilice este 4491 (9999 AM).'
          : 'Valoarea maximă reprezentabilă este 9999.';
      }
      return null;
    }, [arabInput, useByzantineEra]);

    const copyText = async (val: string, slot: 'decoded' | 'encoded') => {
      if (!val) return;
      const ok = await copyToClipboard(val);
      if (ok) {
        setCopiedSlot(slot);
        if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => setCopiedSlot(null), 1800);
        onNotify(`Copiat: ${val}`);
      } else {
        onNotify('Nu s-a putut copia automat.');
      }
    };

    const loadHistoricalDate = (item: (typeof HISTORICAL_DATES)[number]) => {
      setCyrInput(item.cyrillic);
      setArabInput(String(item.adYear));
      setUseByzantineEra(true);
    };

    return (
      <div className="space-y-4 sm:space-y-6 min-w-0">
        <div className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl p-4 sm:p-6 space-y-1.5">
          <h2 className="font-display text-2xl sm:text-[1.7rem] font-semibold text-[var(--accent)] m-0 leading-tight">
            Decodor și Calculator de Cifre Chirilice
          </h2>
          <p className="text-sm text-[var(--ink-secondary)] max-w-3xl m-0 leading-relaxed">
            Manuscrisele și tipăriturile românești vechi notează anii prin litere chirilice cu{' '}
            <strong>titlo (◌҃)</strong> și semnul de mii <strong>(҂)</strong>, de regulă în era
            bizantină de la Facerea Lumii (+5508 ani față de era creștină, respectiv +5509 pentru
            lunile septembrie–decembrie).
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-stretch">
          {/* Cyrillic -> Arabic */}
          <section className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl p-4 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xl font-semibold text-[var(--ink)] m-0 leading-tight">
                Din Chirilică în Cifre Arabe
              </h3>
              {cyrInput && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setCyrInput((prev) => Array.from(prev).slice(0, -1).join(''))}
                    title="Șterge ultimul caracter"
                    aria-label="Șterge ultimul caracter"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[38px] text-xs font-medium border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper-inset)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink)] cursor-pointer transition-colors"
                  >
                    <Delete className="w-3.5 h-3.5" />
                    <span>Înapoi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCyrInput('')}
                    className="inline-flex items-center px-2.5 py-1.5 min-h-[38px] text-xs font-medium border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper-inset)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink)] cursor-pointer transition-colors"
                  >
                    Golește
                  </button>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="cyr-numeral-input"
                className="block text-sm font-medium text-[var(--ink-secondary)] mb-1.5"
              >
                Cifră sau an chirilic (ex. ҂зк҃ѳ, ҂ѕѡн҃д, ді҃)
              </label>
              <input
                id="cyr-numeral-input"
                type="text"
                value={cyrInput}
                onChange={(e) => setCyrInput(e.target.value)}
                placeholder="ex. ҂зк҃ѳ"
                className="w-full px-4 py-2.5 min-h-[48px] text-xl bg-[var(--bg-paper-inset)] border border-[var(--border-hairline)] rounded-lg text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none transition-colors"
              />
            </div>

            <div className="p-4 bg-[var(--bg-paper-inset)] border border-[var(--border-hairline)] rounded-lg space-y-3 tabular-nums">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  {decodedValue !== null ? (
                    <>
                      <div className="text-sm text-[var(--ink-secondary)]">
                        Valoare numerică exactă:{' '}
                        <strong className="text-xl text-[var(--ink)]">{decodedValue}</strong>
                      </div>
                      {decodedValue >= 5509 && (
                        <div className="text-sm text-[var(--ink-secondary)]">
                          An echivalent d.Hr. (−5508):{' '}
                          <strong className="text-xl text-[var(--accent)]">
                            {decodedValue - 5508}
                          </strong>
                          <span className="block text-xs text-[var(--ink-muted)] mt-0.5">
                            sept.–dec. (−5509): {decodedValue - 5509}
                          </span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-sm text-[var(--ink-muted)]">
                      Introdu sau atinge mai jos o combinație de litere-cifre chirilice.
                    </div>
                  )}
                </div>

                {decodedValue !== null && (
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        String(decodedValue >= 5509 ? decodedValue - 5508 : decodedValue),
                        'decoded'
                      )
                    }
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[42px] text-sm font-medium border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    {copiedSlot === 'decoded' ? (
                      <Check className="w-4 h-4 text-[#16592c] dark:text-[#5cc47f]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span>{copiedSlot === 'decoded' ? 'Copiat' : 'Copiază'}</span>
                  </button>
                )}
              </div>

              {breakdown.length > 0 && decodedValue !== null && (
                <div className="pt-2.5 border-t border-[var(--border-soft)] flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-muted)]">
                  <span className="font-medium text-[var(--ink-secondary)]">Descompunere:</span>
                  {breakdown.map((part, idx) => (
                    <React.Fragment key={`${part.token}-${idx}`}>
                      {idx > 0 && <span aria-hidden="true">+</span>}
                      <span className="font-mono-data">
                        <strong className="text-[var(--accent)] text-sm font-semibold">
                          {part.token}
                        </strong>{' '}
                        ({part.value})
                      </span>
                    </React.Fragment>
                  ))}
                  <span aria-hidden="true">=</span>
                  <strong className="text-[var(--ink)] font-mono-data">{decodedValue}</strong>
                </div>
              )}
            </div>

            <div className="mt-auto">
              <div className="text-xs font-medium text-[var(--ink-muted)] mb-2">
                Tastatură rapidă cifre chirilice
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5">
                {NUMERAL_KEYS.map((item) => (
                  <button
                    key={item.ch}
                    type="button"
                    onClick={() => setCyrInput((prev) => prev + item.ch)}
                    className={`min-h-[46px] px-1 py-1.5 flex flex-col items-center justify-center rounded-lg border transition-colors cursor-pointer active:scale-[0.95] ${
                      item.isSign
                        ? 'border-[var(--gold-border)]/75 bg-[var(--gold-soft)] text-[var(--accent)] hover:bg-[#8b231a] dark:hover:bg-[#b33929] hover:text-[#fcfbf7]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink)] hover:border-[var(--accent)]'
                    }`}
                  >
                    <span className="text-base font-medium leading-none">
                      {item.ch === '҃' ? '◌҃' : item.ch}
                    </span>
                    <span className="text-[10px] opacity-80 tabular-nums mt-0.5 leading-none">
                      {item.hint}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Arabic -> Cyrillic */}
          <section className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl p-4 sm:p-6 flex flex-col gap-4">
            <h3 className="font-display text-xl font-semibold text-[var(--ink)] m-0 leading-tight">
              Din Cifre Arabe în Chirilică
            </h3>

            <div className="space-y-3">
              <label
                htmlFor="arab-numeral-input"
                className="block text-sm font-medium text-[var(--ink-secondary)]"
              >
                Număr sau an (1 – {useByzantineEra ? '4491 d.Hr.' : '9999'})
              </label>
              <input
                id="arab-numeral-input"
                type="number"
                min={1}
                max={9999}
                value={arabInput}
                onChange={(e) => setArabInput(e.target.value)}
                className="w-full px-4 py-2.5 min-h-[48px] text-xl tabular-nums bg-[var(--bg-paper-inset)] border border-[var(--border-hairline)] rounded-lg text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none transition-colors"
              />

              <label className="inline-flex items-center gap-2.5 py-1 min-h-[40px] text-sm text-[var(--ink-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={useByzantineEra}
                  onChange={(e) => setUseByzantineEra(e.target.checked)}
                  className="accent-[#8b231a] dark:accent-[#e06c5b] w-4 h-4 shrink-0"
                />
                <span>Convertește ca an în era bizantină (+5508 ani)</span>
              </label>
            </div>

            <div className="p-4 sm:p-5 bg-[var(--bg-paper-inset)] border border-[var(--border-hairline)] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-[var(--ink-muted)]">Notație chirilică rezultată</div>
                <div className="text-3xl sm:text-4xl font-semibold text-[var(--accent)] leading-tight tracking-wide">
                  {encodedCyrillic || '—'}
                </div>
                {useByzantineEra && encodedCyrillic && !arabValidationMsg && (
                  <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                    An de la Facerea Lumii: {parseInt(arabInput, 10) + 5508} AM
                  </div>
                )}
                {arabValidationMsg && (
                  <p className="text-xs text-[var(--accent)] mt-1 mb-0">{arabValidationMsg}</p>
                )}
              </div>

              <button
                type="button"
                onClick={() => copyText(encodedCyrillic, 'encoded')}
                disabled={!encodedCyrillic}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[42px] text-sm font-medium border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper)] text-[var(--ink)] hover:border-[var(--accent)] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                {copiedSlot === 'encoded' ? (
                  <Check className="w-4 h-4 text-[#16592c] dark:text-[#5cc47f]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedSlot === 'encoded' ? 'Copiat' : 'Copiază'}</span>
              </button>
            </div>

            <p className="mt-auto pt-3 border-t border-[var(--border-soft)] text-xs text-[var(--ink-muted)] m-0 leading-relaxed">
              Notă: între 11 și 19, în scrierea slavonă și românească veche cifra unităților apare
              înaintea zecilor (de ex. <strong>а҃і</strong> = 11, <strong>з҃і</strong> = 17, ca în
              datarea <strong>҂зрз҃і</strong> a Apostolului din 1609).
            </p>
          </section>
        </div>

        {/* Historical Dates Reference */}
        <section className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl p-4 sm:p-6 space-y-3 sm:space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
            <h3 className="font-display text-xl font-semibold text-[var(--accent)] m-0">
              Exemple Istorice din Manuscrise și Tipărituri
            </h3>
            <span className="text-xs text-[var(--ink-muted)]">
              Atinge un rând pentru a încărca data în calculator
            </span>
          </div>

          {/* Mobile Card List */}
          <div className="sm:hidden divide-y divide-[var(--border-soft)] border-t border-[var(--border-soft)]">
            {HISTORICAL_DATES.map((item) => {
              const isSelected = cyrInput.trim() === item.cyrillic;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => loadHistoricalDate(item)}
                  className={`w-full text-left py-3 px-2 -mx-2 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                    isSelected ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--bg-paper-inset)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-medium text-sm text-[var(--ink)]">{item.label}</div>
                    <div className="text-xs text-[var(--ink-muted)] tabular-nums mt-0.5">
                      {item.amYear} AM · d.Hr.{' '}
                      <strong className="text-[var(--ink)]">{item.adYear}</strong>
                    </div>
                  </div>
                  <span className="text-xl font-semibold text-[var(--accent)] shrink-0">
                    {item.cyrillic}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full border-collapse text-sm tabular-nums">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-left text-[var(--ink-muted)]">
                  <th className="py-2.5 pr-4 font-semibold">Document</th>
                  <th className="py-2.5 px-4 font-semibold">Notație Chirilică</th>
                  <th className="py-2.5 px-4 font-semibold">An de la Facerea Lumii</th>
                  <th className="py-2.5 pl-4 font-semibold">An d.Hr.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-soft)]">
                {HISTORICAL_DATES.map((item) => {
                  const isSelected = cyrInput.trim() === item.cyrillic;
                  return (
                    <tr
                      key={item.label}
                      onClick={() => loadHistoricalDate(item)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[var(--accent-soft)]'
                          : 'hover:bg-[var(--bg-paper-inset)]'
                      }`}
                    >
                      <td className="py-3 pr-4 font-medium text-[var(--ink)]">{item.label}</td>
                      <td className="py-3 px-4 text-xl font-semibold text-[var(--accent)]">
                        {item.cyrillic}
                      </td>
                      <td className="py-3 px-4 text-[var(--ink-secondary)]">{item.amYear} AM</td>
                      <td className="py-3 pl-4 font-semibold text-[var(--ink)]">{item.adYear}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }
);

NumeralsView.displayName = 'NumeralsView';
