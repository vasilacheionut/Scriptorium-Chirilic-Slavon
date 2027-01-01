import React, { useMemo, useState } from 'react';
import { Copy, Delete } from 'lucide-react';
import { cyrillicToNumber, numberToCyrillic } from '../utils/transliteration';
import { copyToClipboard } from '../utils/clipboard';

interface NumeralsViewProps {
  onNotify: (msg: string) => void;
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
  { ch: '҂', hint: '×1000' },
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
  { ch: '҃', hint: 'titlo' }
];

export const NumeralsView: React.FC<NumeralsViewProps> = ({ onNotify }) => {
  const [cyrInput, setCyrInput] = useState<string>('҂зк҃ѳ');
  const [arabInput, setArabInput] = useState<string>('1521');
  const [useByzantineEra, setUseByzantineEra] = useState<boolean>(true);

  const decodedValue = useMemo(() => cyrillicToNumber(cyrInput), [cyrInput]);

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

  const copyText = async (val: string) => {
    if (!val) return;
    const ok = await copyToClipboard(val);
    onNotify(ok ? `Copiat: ${val}` : 'Nu s-a putut copia automat.');
  };

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      <div className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl p-4 sm:p-6 space-y-2">
        <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0">
          Decodor și Calculator de Cifre Chirilice
        </h2>
        <p className="text-sm text-[#57514b] dark:text-[#c2b9ac] max-w-3xl m-0 leading-relaxed">
          Manuscrisele și tipăriturile românești vechi notează anii și numerele prin litere
          chirilice marcate cu semnul <strong>titlo (◌҃)</strong> și semnul de mii{' '}
          <strong>(҂)</strong>, de regulă în era bizantină de la Facerea Lumii (+5508 ani față de
          era creștină, respectiv +5509 pentru lunile septembrie–decembrie).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Cyrillic -> Arabic */}
        <section className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-[#1c1917] dark:text-[#f2ede4] m-0">
              Din Chirilică în Cifre Arabe
            </h3>
            {cyrInput && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setCyrInput((prev) => Array.from(prev).slice(0, -1).join(''))}
                  title="Șterge ultimul caracter"
                  aria-label="Șterge ultimul caracter"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[38px] text-xs font-medium border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#f9f6ef] dark:bg-[#221f1c] text-[#57514b] dark:text-[#c2b9ac] hover:border-[#8b231a] dark:hover:border-[#c94a38] cursor-pointer"
                >
                  <Delete className="w-3.5 h-3.5" />
                  <span>Înapoi</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCyrInput('')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[38px] text-xs font-medium border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#f9f6ef] dark:bg-[#221f1c] text-[#57514b] dark:text-[#c2b9ac] hover:border-[#8b231a] dark:hover:border-[#c94a38] cursor-pointer"
                >
                  <span>Golește</span>
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#57514b] dark:text-[#c2b9ac] mb-1.5">
              Introdu cifră sau an chirilic (ex. ҂зк҃ѳ, ҂зрч҃ѕ, ді҃)
            </label>
            <input
              type="text"
              value={cyrInput}
              onChange={(e) => setCyrInput(e.target.value)}
              placeholder="ex. ҂зк҃ѳ"
              className="w-full px-3.5 sm:px-4 py-2.5 sm:py-3 min-h-[46px] text-base sm:text-xl bg-[#f9f6ef] dark:bg-[#141210] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg text-[#1c1917] dark:text-[#f2ede4] focus:outline-none focus:border-[#8b231a] dark:focus:border-[#c94a38]"
            />
          </div>

          <div className="p-3.5 sm:p-4 bg-[#f5f2eb] dark:bg-[#141210] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 tabular-nums">
            <div className="space-y-1.5">
              {decodedValue !== null ? (
                <>
                  <div className="text-sm text-[#57514b] dark:text-[#c2b9ac]">
                    Valoare numerică exactă:{' '}
                    <strong className="text-lg text-[#1c1917] dark:text-[#f2ede4]">{decodedValue}</strong>
                  </div>
                  {decodedValue >= 5509 && (
                    <div className="text-sm text-[#57514b] dark:text-[#c2b9ac]">
                      An echivalent d.Hr. (−5508):{' '}
                      <strong className="text-lg text-[#8b231a] dark:text-[#e26d5c]">
                        {decodedValue - 5508}
                      </strong>
                      <span className="block text-xs text-[#6b655e] dark:text-[#9c9284] mt-0.5">
                        (pentru lunile sept.–dec., scade 5509: {decodedValue - 5509})
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-sm text-[#6b655e] dark:text-[#9c9284]">
                  Introdu sau atinge mai jos o combinație de litere-cifre chirilice.
                </div>
              )}
            </div>
            {decodedValue !== null && (
              <button
                type="button"
                onClick={() =>
                  copyText(String(decodedValue >= 5509 ? decodedValue - 5508 : decodedValue))
                }
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-0 text-sm border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#fcfbf7] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] hover:border-[#8b231a] dark:hover:border-[#c94a38] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Copy className="w-4 h-4" />
                <span>Copiază</span>
              </button>
            )}
          </div>

          <div>
            <div className="text-xs font-medium text-[#6b655e] dark:text-[#9c9284] mb-2">
              Tastatură rapidă cifre chirilice
            </div>
            <div className="flex flex-wrap gap-1.5">
              {NUMERAL_KEYS.map((item) => (
                <button
                  key={item.ch}
                  type="button"
                  onClick={() => setCyrInput((prev) => prev + item.ch)}
                  className="px-2.5 py-1.5 min-h-[40px] min-w-[44px] flex flex-col items-center justify-center rounded-lg border border-[#ddd6c8] dark:border-[#38322d] bg-[#f9f6ef] dark:bg-[#221f1c] hover:border-[#8b231a] dark:hover:border-[#c94a38] cursor-pointer transition-colors"
                >
                  <span className="text-base font-medium leading-none text-[#1c1917] dark:text-[#f2ede4]">
                    {item.ch === '҃' ? '◌҃' : item.ch}
                  </span>
                  <span className="text-[10px] text-[#6b655e] dark:text-[#9c9284] tabular-nums mt-0.5 leading-none">
                    {item.hint}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Arabic -> Cyrillic */}
        <section className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl p-4 sm:p-6 space-y-4">
          <h3 className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-[#1c1917] dark:text-[#f2ede4] m-0">
            Din Cifre Arabe în Chirilică
          </h3>
          <div className="space-y-2.5 sm:space-y-3">
            <label className="block text-sm font-medium text-[#57514b] dark:text-[#c2b9ac]">
              Număr sau an (1 – 9999)
              <input
                type="number"
                min={1}
                max={9999}
                value={arabInput}
                onChange={(e) => setArabInput(e.target.value)}
                className="mt-1.5 w-full px-3.5 sm:px-4 py-2.5 sm:py-3 min-h-[46px] text-base sm:text-xl tabular-nums bg-[#f9f6ef] dark:bg-[#141210] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg text-[#1c1917] dark:text-[#f2ede4] focus:outline-none focus:border-[#8b231a] dark:focus:border-[#c94a38]"
              />
            </label>

            <label className="inline-flex items-center gap-2.5 py-1 min-h-[44px] text-sm text-[#57514b] dark:text-[#c2b9ac] cursor-pointer">
              <input
                type="checkbox"
                checked={useByzantineEra}
                onChange={(e) => setUseByzantineEra(e.target.checked)}
                className="accent-[#8b231a] dark:accent-[#c94a38] w-5 h-5 sm:w-4 sm:h-4 shrink-0"
              />
              <span>Convertește ca an în era bizantină (+5508 ani)</span>
            </label>
          </div>

          <div className="p-3.5 sm:p-4 bg-[#f5f2eb] dark:bg-[#141210] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div>
              <div className="text-xs text-[#6b655e] dark:text-[#9c9284]">Notație chirilică rezultată</div>
              <div className="text-2xl font-semibold text-[#8b231a] dark:text-[#e26d5c] mt-0.5">
                {encodedCyrillic || '—'}
              </div>
              {arabValidationMsg && (
                <p className="text-xs text-[#8b231a] dark:text-[#f0a599] mt-1 mb-0">
                  {arabValidationMsg}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => copyText(encodedCyrillic)}
              disabled={!encodedCyrillic}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-0 text-sm border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#fcfbf7] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] hover:border-[#8b231a] dark:hover:border-[#c94a38] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Copy className="w-4 h-4" />
              <span>Copiază</span>
            </button>
          </div>
        </section>
      </div>

      {/* Historical Dates Reference */}
      <section className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl p-4 sm:p-6 space-y-3 sm:space-y-4">
        <h3 className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0">
          Exemple Istorice din Manuscrise și Tipărituri Românești
        </h3>

        {/* Mobile Card List */}
        <div className="sm:hidden divide-y divide-[#ece6da] dark:divide-[#2a2622] border-t border-[#ece6da] dark:border-[#2a2622]">
          {HISTORICAL_DATES.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setCyrInput(item.cyrillic);
                setArabInput(String(item.adYear));
                setUseByzantineEra(true);
              }}
              className="w-full text-left py-3 flex items-center justify-between gap-3 hover:bg-[#f7f1e7] dark:hover:bg-[#221f1c] cursor-pointer"
            >
              <div className="min-w-0">
                <div className="font-medium text-sm text-[#1c1917] dark:text-[#f2ede4]">{item.label}</div>
                <div className="text-xs text-[#6b655e] dark:text-[#9c9284] tabular-nums mt-0.5">
                  Facerea Lumii: {item.amYear} · d.Hr.:{' '}
                  <strong className="text-[#1c1917] dark:text-[#f2ede4]">{item.adYear}</strong>
                </div>
              </div>
              <span className="text-xl font-semibold text-[#8b231a] dark:text-[#e26d5c] shrink-0">
                {item.cyrillic}
              </span>
            </button>
          ))}
        </div>

        {/* Desktop Table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full border-collapse text-sm tabular-nums">
            <thead>
              <tr className="border-b border-[#ddd6c8] dark:border-[#2e2a26] text-left text-[#57514b] dark:text-[#c2b9ac]">
                <th className="py-2.5 pr-4 font-semibold">Document</th>
                <th className="py-2.5 px-4 font-semibold">Notație Chirilică</th>
                <th className="py-2.5 px-4 font-semibold">An de la Facerea Lumii</th>
                <th className="py-2.5 pl-4 font-semibold">An d.Hr.</th>
              </tr>
            </thead>
            <tbody>
              {HISTORICAL_DATES.map((item) => (
                <tr
                  key={item.label}
                  onClick={() => {
                    setCyrInput(item.cyrillic);
                    setArabInput(String(item.adYear));
                    setUseByzantineEra(true);
                  }}
                  className="border-b border-[#ece6da] dark:border-[#2a2622] hover:bg-[#f7f1e7] dark:hover:bg-[#221f1c] cursor-pointer transition-colors"
                >
                  <td className="py-3 pr-4 font-medium text-[#1c1917] dark:text-[#f2ede4]">{item.label}</td>
                  <td className="py-3 px-4 text-lg font-medium text-[#8b231a] dark:text-[#e26d5c]">
                    {item.cyrillic}
                  </td>
                  <td className="py-3 px-4 text-[#57514b] dark:text-[#c2b9ac]">{item.amYear}</td>
                  <td className="py-3 pl-4 font-medium text-[#1c1917] dark:text-[#f2ede4]">{item.adYear}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
