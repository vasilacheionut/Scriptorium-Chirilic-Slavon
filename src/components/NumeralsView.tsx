import React, { useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import { cyrillicToNumber, numberToCyrillic } from '../utils/transliteration';

interface NumeralsViewProps {
  onNotify: (msg: string) => void;
}

const HISTORICAL_DATES = [
  { label: 'Scrisoarea lui Neacșu', cyrillic: '҂зк҃ѳ', adYear: 1521, amYear: 7029 },
  { label: 'Tetraevanghelul lui Coresi', cyrillic: '҂зѯ҃ѳ', adYear: 1561, amYear: 7069 },
  { label: 'Cazania lui Varlaam', cyrillic: '҂зрн҃а', adYear: 1643, amYear: 7151 },
  { label: 'Biblia de la București', cyrillic: '҂зрч҃ѕ', adYear: 1688, amYear: 7196 }
];

export const NumeralsView: React.FC<NumeralsViewProps> = ({ onNotify }) => {
  const [cyrInput, setCyrInput] = useState<string>('҂зк҃ѳ');
  const [arabInput, setArabInput] = useState<string>('1521');
  const [useByzantineEra, setUseByzantineEra] = useState<boolean>(true);

  const decodedValue = useMemo(() => cyrillicToNumber(cyrInput), [cyrInput]);

  const encodedCyrillic = useMemo(() => {
    const parsed = parseInt(arabInput, 10);
    if (Number.isNaN(parsed) || parsed <= 0) return '';
    const target = useByzantineEra ? parsed + 5508 : parsed;
    return numberToCyrillic(target);
  }, [arabInput, useByzantineEra]);

  const copyText = async (val: string) => {
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      onNotify(`Copiat: ${val}`);
    } catch {
      onNotify('Nu s-a putut copia.');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      <div className="bg-[#fcfbf7] border border-[#ddd6c8] rounded-xl p-4 sm:p-6 space-y-2">
        <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-[#8b231a] m-0">
          Decodor și Calculator de Cifre Chirilice
        </h2>
        <p className="text-sm text-[#57514b] max-w-3xl m-0 leading-relaxed">
          Manuscrisele și tipăriturile românești vechi notează anii și numerele prin litere
          chirilice marcate cu semnul <strong>titlo (◌҃)</strong> și semnul de mii{' '}
          <strong>(҂)</strong>, de regulă în era bizantină de la Facerea Lumii (+5508 ani față de
          era creștină).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Cyrillic -> Arabic */}
        <section className="bg-[#fcfbf7] border border-[#ddd6c8] rounded-xl p-4 sm:p-6 space-y-4">
          <h3 className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-[#1c1917] m-0">
            Din Chirilică în Cifre Arabe
          </h3>
          <div>
            <label className="block text-sm font-medium text-[#57514b] mb-1.5">
              Introdu cifră sau an chirilic (ex: ҂зк҃ѳ, ҂зрч҃ѕ, ді҃)
            </label>
            <input
              type="text"
              value={cyrInput}
              onChange={(e) => setCyrInput(e.target.value)}
              placeholder="ex: ҂зк҃ѳ"
              className="w-full px-3.5 sm:px-4 py-2.5 sm:py-3 min-h-[46px] text-base sm:text-xl bg-[#f9f6ef] border border-[#ddd6c8] rounded-lg text-[#1c1917] focus:outline-none focus:border-[#8b231a]"
            />
          </div>

          <div className="p-3.5 sm:p-4 bg-[#f5f2eb] border border-[#ddd6c8] rounded-lg space-y-1.5 tabular-nums">
            {decodedValue !== null ? (
              <>
                <div className="text-sm text-[#57514b]">
                  Valoare numerică exactă:{' '}
                  <strong className="text-lg text-[#1c1917]">{decodedValue}</strong>
                </div>
                {decodedValue >= 5509 && (
                  <div className="text-sm text-[#57514b]">
                    An echivalent d.Hr. (−5508):{' '}
                    <strong className="text-lg text-[#8b231a]">{decodedValue - 5508}</strong>
                  </div>
                )}
              </>
            ) : (
              <div className="text-sm text-[#6b655e]">
                Introdu o combinație validă de litere-cifre chirilice (а, в, г, д, е, ѕ, з, и, ѳ, і,
                к, л, м, н, ѯ, о, п, ч, р, с, т, ꙋ, ф, х, ѱ, ѡ, ц).
              </div>
            )}
          </div>
        </section>

        {/* Arabic -> Cyrillic */}
        <section className="bg-[#fcfbf7] border border-[#ddd6c8] rounded-xl p-4 sm:p-6 space-y-4">
          <h3 className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-[#1c1917] m-0">
            Din Cifre Arabe în Chirilică
          </h3>
          <div className="space-y-2.5 sm:space-y-3">
            <label className="block text-sm font-medium text-[#57514b]">
              Număr sau an (1 – 9999)
              <input
                type="number"
                min={1}
                max={9999}
                value={arabInput}
                onChange={(e) => setArabInput(e.target.value)}
                className="mt-1.5 w-full px-3.5 sm:px-4 py-2.5 sm:py-3 min-h-[46px] text-base sm:text-xl tabular-nums bg-[#f9f6ef] border border-[#ddd6c8] rounded-lg text-[#1c1917] focus:outline-none focus:border-[#8b231a]"
              />
            </label>

            <label className="inline-flex items-center gap-2.5 py-1 min-h-[44px] text-sm text-[#57514b] cursor-pointer">
              <input
                type="checkbox"
                checked={useByzantineEra}
                onChange={(e) => setUseByzantineEra(e.target.checked)}
                className="accent-[#8b231a] w-5 h-5 sm:w-4 sm:h-4 shrink-0"
              />
              <span>Convertește ca an în era bizantină (+5508 ani)</span>
            </label>
          </div>

          <div className="p-3.5 sm:p-4 bg-[#f5f2eb] border border-[#ddd6c8] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div>
              <div className="text-xs text-[#6b655e]">Notație chirilică rezultată</div>
              <div className="text-2xl font-semibold text-[#8b231a] mt-0.5">
                {encodedCyrillic || '—'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyText(encodedCyrillic)}
              disabled={!encodedCyrillic}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-0 text-sm border border-[#ddd6c8] rounded-lg bg-[#fcfbf7] hover:border-[#8b231a] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Copy className="w-4 h-4" />
              <span>Copiază</span>
            </button>
          </div>
        </section>
      </div>

      {/* Historical Dates Reference */}
      <section className="bg-[#fcfbf7] border border-[#ddd6c8] rounded-xl p-4 sm:p-6 space-y-3 sm:space-y-4">
        <h3 className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-[#8b231a] m-0">
          Exemple Istorice din Manuscrise și Tipărituri Românești
        </h3>

        {/* Mobile Card List */}
        <div className="sm:hidden divide-y divide-[#ece6da] border-t border-[#ece6da]">
          {HISTORICAL_DATES.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setCyrInput(item.cyrillic);
                setArabInput(String(item.adYear));
                setUseByzantineEra(true);
              }}
              className="w-full text-left py-3 flex items-center justify-between gap-3 hover:bg-[#f7f1e7] cursor-pointer"
            >
              <div className="min-w-0">
                <div className="font-medium text-sm text-[#1c1917]">{item.label}</div>
                <div className="text-xs text-[#6b655e] tabular-nums mt-0.5">
                  Facerea Lumii: {item.amYear} · d.Hr.: <strong className="text-[#1c1917]">{item.adYear}</strong>
                </div>
              </div>
              <span className="text-xl font-semibold text-[#8b231a] shrink-0">{item.cyrillic}</span>
            </button>
          ))}
        </div>

        {/* Desktop Table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full border-collapse text-sm tabular-nums">
            <thead>
              <tr className="border-b border-[#ddd6c8] text-left text-[#57514b]">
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
                  className="border-b border-[#ece6da] hover:bg-[#f7f1e7] cursor-pointer transition-colors"
                >
                  <td className="py-3 pr-4 font-medium text-[#1c1917]">{item.label}</td>
                  <td className="py-3 px-4 text-lg font-medium text-[#8b231a]">{item.cyrillic}</td>
                  <td className="py-3 px-4 text-[#57514b]">{item.amYear}</td>
                  <td className="py-3 pl-4 font-medium text-[#1c1917]">{item.adYear}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
