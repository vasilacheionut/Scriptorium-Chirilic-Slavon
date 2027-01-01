import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { CYRILLIC_GUIDE } from '../data/paleography';
import { TITLO_DICTIONARY } from '../utils/transliteration';

export const GuideView: React.FC = () => {
  const [query, setQuery] = useState<string>('');
  const [category, setCategory] = useState<'toate' | 'baza' | 'romanesc' | 'slavon'>('toate');
  const [section, setSection] = useState<'litere' | 'titlo'>('litere');

  const filteredGlyphs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CYRILLIC_GUIDE.filter((g) => {
      if (category !== 'toate' && g.category !== category) return false;
      if (!q) return true;
      return (
        g.glyph.toLowerCase().includes(q) ||
        g.name.toLowerCase().includes(q) ||
        g.phonetic.toLowerCase().includes(q) ||
        g.example.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const filteredTitlo = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TITLO_DICTIONARY.filter((t) => {
      if (!q) return true;
      return (
        t.cyrillic.toLowerCase().includes(q) ||
        t.expansion.toLowerCase().includes(q) ||
        t.meaningRo.toLowerCase().includes(q)
      );
    });
  }, [query]);

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      <section className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl p-4 sm:p-6 space-y-3.5 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0">
              Ghid Paleografic și Dicționar Titlo
            </h2>
            <p className="text-sm text-[#57514b] dark:text-[#c2b9ac] mt-1 mb-0 leading-relaxed">
              Corespondențele fonetice, valorile numerice și abrevierile bisericești (Nomina Sacra)
              folosite în manuscrisele românești și slavone.
            </p>
          </div>

          <div
            role="group"
            className="grid grid-cols-1 sm:inline-flex w-full sm:w-auto p-1 bg-[#ede7da] dark:bg-[#141210] rounded-lg border border-[#ddd6c8] dark:border-[#2e2a26] gap-1 sm:gap-0"
          >
            <button
              type="button"
              onClick={() => setSection('litere')}
              className={`px-4 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                section === 'litere'
                  ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                  : 'text-[#1c1917] dark:text-[#c2b9ac] hover:bg-[#e5ddcd] dark:hover:bg-[#221f1c]'
              }`}
            >
              Alfabetul Chirilic ({CYRILLIC_GUIDE.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('titlo')}
              className={`px-4 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                section === 'titlo'
                  ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                  : 'text-[#1c1917] dark:text-[#c2b9ac] hover:bg-[#e5ddcd] dark:hover:bg-[#221f1c]'
              }`}
            >
              Abrevieri cu Titlo ({TITLO_DICTIONARY.length})
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4 pt-2.5 sm:pt-2 border-t border-[#e8e2d5] dark:border-[#2a2622]">
          <label className="relative w-full sm:flex-1 sm:min-w-[240px] sm:max-w-md">
            <Search className="w-4 h-4 text-[#6b655e] dark:text-[#9c9284] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Caută literă, nume vechi, echivalent..."
              className="w-full pl-9 pr-10 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-base sm:text-sm bg-[#f9f6ef] dark:bg-[#141210] border border-[#ddd6c8] dark:border-[#38322d] rounded-lg text-[#1c1917] dark:text-[#f2ede4] placeholder:text-[#8c8276] focus:outline-none focus:border-[#8b231a] dark:focus:border-[#c94a38]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Șterge căutarea"
                className="w-8 h-8 grid place-items-center rounded-md text-[#6b655e] dark:text-[#9c9284] hover:text-[#1c1917] dark:hover:text-[#f2ede4] absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </label>

          {section === 'litere' && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:flex-wrap sm:overflow-visible w-full sm:w-auto">
              {(
                [
                  { id: 'toate', label: 'Toate' },
                  { id: 'romanesc', label: 'Specifice românești' },
                  { id: 'slavon', label: 'Slavone / Arhaice' },
                  { id: 'baza', label: 'De bază' }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  aria-pressed={category === tab.id}
                  className={`px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs sm:text-sm rounded-lg border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    category === tab.id
                      ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] border-[#8b231a] dark:border-[#b33929]'
                      : 'bg-[#f9f6ef] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#e6dfd3] border-[#ddd6c8] dark:border-[#38322d] hover:border-[#8b231a] dark:hover:border-[#c94a38]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
          {query.trim() && (
            <span className="text-xs text-[#6b655e] dark:text-[#9c9284] tabular-nums whitespace-nowrap">
              {section === 'litere' ? filteredGlyphs.length : filteredTitlo.length} rezultate
            </span>
          )}
        </div>
      </section>

      <section className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl overflow-hidden">
        {section === 'litere' ? (
          <>
            {/* Mobile Card Layout */}
            <div className="sm:hidden divide-y divide-[#ece6da] dark:divide-[#2a2622]">
              {filteredGlyphs.map((g) => (
                <article key={g.glyph} className="p-3.5 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2.5 min-w-0">
                      <span className="text-2xl font-semibold text-[#8b231a] dark:text-[#e26d5c] shrink-0">
                        {g.glyph}
                      </span>
                      <span className="font-semibold text-base text-[#1c1917] dark:text-[#f2ede4] truncate">
                        {g.name}
                      </span>
                    </div>
                    {g.numericValue && (
                      <span className="text-xs font-medium text-[#6b655e] dark:text-[#9c9284] tabular-nums shrink-0">
                        Cifră: {g.numericValue}
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-[#57514b] dark:text-[#c2b9ac]">
                    <strong className="text-[#1c1917] dark:text-[#f2ede4] font-medium">Fonetic:</strong>{' '}
                    {g.phonetic}
                  </div>
                  <div className="text-sm text-[#57514b] dark:text-[#c2b9ac]">
                    <strong className="text-[#1c1917] dark:text-[#f2ede4] font-medium">Exemplu:</strong>{' '}
                    {g.example}
                  </div>
                </article>
              ))}
              {filteredGlyphs.length === 0 && (
                <div className="py-8 text-center text-sm text-[#6b655e] dark:text-[#9c9284]">
                  Nicio literă nu corespunde căutării.
                </div>
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-[#ede7da] dark:bg-[#221f1c] border-b border-[#ddd6c8] dark:border-[#2e2a26] text-left text-[#8b231a] dark:text-[#e26d5c]">
                    <th className="py-3 px-4 font-semibold">Chirilică</th>
                    <th className="py-3 px-4 font-semibold">Denumire veche</th>
                    <th className="py-3 px-4 font-semibold">Valoare fonetică</th>
                    <th className="py-3 px-4 font-semibold">Valoare numerică</th>
                    <th className="py-3 px-4 font-semibold">Exemplu</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredGlyphs.map((g) => (
                    <tr
                      key={g.glyph}
                      className="border-b border-[#ece6da] dark:border-[#2a2622] hover:bg-[#f9f6ef] dark:hover:bg-[#221f1c] transition-colors"
                    >
                      <td className="py-3 px-4 text-xl font-semibold text-[#1c1917] dark:text-[#f2ede4] whitespace-nowrap">
                        {g.glyph}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#1c1917] dark:text-[#f2ede4]">{g.name}</td>
                      <td className="py-3 px-4 text-[#57514b] dark:text-[#c2b9ac]">{g.phonetic}</td>
                      <td className="py-3 px-4 text-[#57514b] dark:text-[#c2b9ac] tabular-nums">
                        {g.numericValue || '—'}
                      </td>
                      <td className="py-3 px-4 text-[#1c1917] dark:text-[#e6dfd3]">{g.example}</td>
                    </tr>
                  ))}
                  {filteredGlyphs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[#6b655e] dark:text-[#9c9284]">
                        Nicio literă nu corespunde căutării.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <>
            {/* Mobile Titlo Cards */}
            <div className="sm:hidden divide-y divide-[#ece6da] dark:divide-[#2a2622]">
              {filteredTitlo.map((t) => (
                <article key={t.key} className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-lg font-medium text-[#8b231a] dark:text-[#e26d5c]">
                      {t.cyrillic}
                    </div>
                    <div className="text-sm text-[#1c1917] dark:text-[#f2ede4]">{t.expansion}</div>
                  </div>
                  <div className="text-sm font-medium text-[#57514b] dark:text-[#c2b9ac] text-right shrink-0">
                    {t.meaningRo}
                  </div>
                </article>
              ))}
              {filteredTitlo.length === 0 && (
                <div className="py-8 text-center text-sm text-[#6b655e] dark:text-[#9c9284]">
                  Nicio abreviere nu corespunde căutării.
                </div>
              )}
            </div>

            {/* Desktop Titlo Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-[#ede7da] dark:bg-[#221f1c] border-b border-[#ddd6c8] dark:border-[#2e2a26] text-left text-[#8b231a] dark:text-[#e26d5c]">
                    <th className="py-3 px-4 font-semibold">Formă abreviată (Titlo)</th>
                    <th className="py-3 px-4 font-semibold">Formă completă slavonă</th>
                    <th className="py-3 px-4 font-semibold">Echivalent în Română</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTitlo.map((t) => (
                    <tr
                      key={t.key}
                      className="border-b border-[#ece6da] dark:border-[#2a2622] hover:bg-[#f9f6ef] dark:hover:bg-[#221f1c] transition-colors"
                    >
                      <td className="py-3 px-4 text-lg font-medium text-[#8b231a] dark:text-[#e26d5c]">
                        {t.cyrillic}
                      </td>
                      <td className="py-3 px-4 text-base text-[#1c1917] dark:text-[#f2ede4]">
                        {t.expansion}
                      </td>
                      <td className="py-3 px-4 text-[#57514b] dark:text-[#c2b9ac]">{t.meaningRo}</td>
                    </tr>
                  ))}
                  {filteredTitlo.length === 0 && (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-[#6b655e] dark:text-[#9c9284]">
                        Nicio abreviere nu corespunde căutării.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
