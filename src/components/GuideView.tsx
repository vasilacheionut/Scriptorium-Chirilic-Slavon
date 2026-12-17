import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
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
      <section className="bg-[#fcfbf7] border border-[#ddd6c8] rounded-xl p-4 sm:p-6 space-y-3.5 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-[#8b231a] m-0">
              Ghid Paleografic și Dicționar Titlo
            </h2>
            <p className="text-sm text-[#57514b] mt-1 mb-0 leading-relaxed">
              Corespondențele fonetice, valorile numerice și abrevierile bisericești (Nomina Sacra)
              folosite în manuscrisele românești și slavone.
            </p>
          </div>

          <div
            role="group"
            className="grid grid-cols-1 sm:inline-flex w-full sm:w-auto p-1 bg-[#ede7da] rounded-lg border border-[#ddd6c8] gap-1 sm:gap-0"
          >
            <button
              type="button"
              onClick={() => setSection('litere')}
              className={`px-4 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                section === 'litere'
                  ? 'bg-[#8b231a] text-[#fcfbf7]'
                  : 'text-[#1c1917] hover:bg-[#e5ddcd]'
              }`}
            >
              Alfabetul Chirilic ({CYRILLIC_GUIDE.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('titlo')}
              className={`px-4 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                section === 'titlo'
                  ? 'bg-[#8b231a] text-[#fcfbf7]'
                  : 'text-[#1c1917] hover:bg-[#e5ddcd]'
              }`}
            >
              Abrevieri cu Titlo ({TITLO_DICTIONARY.length})
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4 pt-2.5 sm:pt-2 border-t border-[#e8e2d5]">
          <label className="relative w-full sm:flex-1 sm:min-w-[240px] sm:max-w-md">
            <Search className="w-4 h-4 text-[#6b655e] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Caută literă, nume vechi, echivalent..."
              className="w-full pl-9 pr-4 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-base sm:text-sm bg-[#f9f6ef] border border-[#ddd6c8] rounded-lg text-[#1c1917] focus:outline-none focus:border-[#8b231a]"
            />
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
                  className={`px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs sm:text-sm rounded-lg border cursor-pointer whitespace-nowrap shrink-0 ${
                    category === tab.id
                      ? 'bg-[#8b231a] text-[#fcfbf7] border-[#8b231a]'
                      : 'bg-[#f9f6ef] text-[#1c1917] border-[#ddd6c8] hover:border-[#8b231a]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="bg-[#fcfbf7] border border-[#ddd6c8] rounded-xl overflow-hidden">
        {section === 'litere' ? (
          <>
            {/* Mobile Card Layout */}
            <div className="sm:hidden divide-y divide-[#ece6da]">
              {filteredGlyphs.map((g) => (
                <article key={g.glyph} className="p-3.5 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2.5 min-w-0">
                      <span className="text-2xl font-semibold text-[#8b231a] shrink-0">
                        {g.glyph}
                      </span>
                      <span className="font-semibold text-base text-[#1c1917] truncate">
                        {g.name}
                      </span>
                    </div>
                    {g.numericValue && (
                      <span className="text-xs font-medium text-[#6b655e] tabular-nums shrink-0">
                        Cifră: {g.numericValue}
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-[#57514b]">
                    <strong className="text-[#1c1917] font-medium">Fonetic:</strong> {g.phonetic}
                  </div>
                  <div className="text-sm text-[#57514b]">
                    <strong className="text-[#1c1917] font-medium">Exemplu:</strong> {g.example}
                  </div>
                </article>
              ))}
              {filteredGlyphs.length === 0 && (
                <div className="py-8 text-center text-sm text-[#6b655e]">
                  Nicio literă nu corespunde căutării.
                </div>
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-[#ede7da] border-b border-[#ddd6c8] text-left text-[#8b231a]">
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
                      className="border-b border-[#ece6da] hover:bg-[#f9f6ef] transition-colors"
                    >
                      <td className="py-3 px-4 text-xl font-semibold text-[#1c1917] whitespace-nowrap">
                        {g.glyph}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#1c1917]">{g.name}</td>
                      <td className="py-3 px-4 text-[#57514b]">{g.phonetic}</td>
                      <td className="py-3 px-4 text-[#57514b] tabular-nums">
                        {g.numericValue || '—'}
                      </td>
                      <td className="py-3 px-4 text-[#1c1917]">{g.example}</td>
                    </tr>
                  ))}
                  {filteredGlyphs.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[#6b655e]">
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
            <div className="sm:hidden divide-y divide-[#ece6da]">
              {filteredTitlo.map((t) => (
                <article key={t.key} className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-lg font-medium text-[#8b231a]">{t.cyrillic}</div>
                    <div className="text-sm text-[#1c1917]">{t.expansion}</div>
                  </div>
                  <div className="text-sm font-medium text-[#57514b] text-right shrink-0">
                    {t.meaningRo}
                  </div>
                </article>
              ))}
              {filteredTitlo.length === 0 && (
                <div className="py-8 text-center text-sm text-[#6b655e]">
                  Nicio abreviere nu corespunde căutării.
                </div>
              )}
            </div>

            {/* Desktop Titlo Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-[#ede7da] border-b border-[#ddd6c8] text-left text-[#8b231a]">
                    <th className="py-3 px-4 font-semibold">Formă abreviată (Titlo)</th>
                    <th className="py-3 px-4 font-semibold">Formă completă slavonă</th>
                    <th className="py-3 px-4 font-semibold">Echivalent în Română</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTitlo.map((t) => (
                    <tr
                      key={t.key}
                      className="border-b border-[#ece6da] hover:bg-[#f9f6ef] transition-colors"
                    >
                      <td className="py-3 px-4 text-lg font-medium text-[#8b231a]">{t.cyrillic}</td>
                      <td className="py-3 px-4 text-base text-[#1c1917]">{t.expansion}</td>
                      <td className="py-3 px-4 text-[#57514b]">{t.meaningRo}</td>
                    </tr>
                  ))}
                  {filteredTitlo.length === 0 && (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-[#6b655e]">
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
