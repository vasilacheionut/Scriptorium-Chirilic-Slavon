import React, { useMemo, useState } from 'react';
import { ExternalLink, Search, X } from 'lucide-react';
import {
  ARCHIVAL_MANUSCRIPTS,
  ARCHIVAL_SOURCES,
  BAR_COLLECTION_FACTS,
  CYRILLIC_GUIDE
} from '../data/paleography';
import { TITLO_DICTIONARY } from '../utils/transliteration';

export const GuideView: React.FC = () => {
  const [query, setQuery] = useState<string>('');
  const [category, setCategory] = useState<'toate' | 'baza' | 'romanesc' | 'slavon'>('toate');
  const [section, setSection] = useState<'litere' | 'titlo' | 'materiale'>('litere');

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

  const filteredManuscripts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ARCHIVAL_MANUSCRIPTS.filter((m) => {
      if (!q) return true;
      return (
        m.shelfmark.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q) ||
        m.period.toLowerCase().includes(q) ||
        m.provenance.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        (m.cyrillicDate && m.cyrillicDate.toLowerCase().includes(q))
      );
    });
  }, [query]);

  const filteredSources = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ARCHIVAL_SOURCES.filter((s) => {
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.authorOrInstitution.toLowerCase().includes(q) ||
        s.kind.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    });
  }, [query]);

  const resultCount =
    section === 'litere'
      ? filteredGlyphs.length
      : section === 'titlo'
        ? filteredTitlo.length
        : filteredManuscripts.length + filteredSources.length;

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      <section className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl p-4 sm:p-6 space-y-3.5 sm:space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0">
              Ghid Paleografic și Dicționar Titlo
            </h2>
            <p className="text-sm text-[#57514b] dark:text-[#c2b9ac] mt-1 mb-0 leading-relaxed">
              Corespondențele fonetice, valorile numerice, abrevierile bisericești (Nomina Sacra)
              și resursele de arhivă folosite în cercetarea manuscriselor românești și slavone.
            </p>
          </div>

          <div
            role="group"
            className="grid grid-cols-1 sm:inline-flex w-full sm:w-auto p-1 bg-[#ede7da] dark:bg-[#141210] rounded-lg border border-[#ddd6c8] dark:border-[#2e2a26] gap-1 sm:gap-0 shrink-0"
          >
            <button
              type="button"
              onClick={() => setSection('litere')}
              aria-pressed={section === 'litere'}
              className={`px-3.5 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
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
              aria-pressed={section === 'titlo'}
              className={`px-3.5 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                section === 'titlo'
                  ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                  : 'text-[#1c1917] dark:text-[#c2b9ac] hover:bg-[#e5ddcd] dark:hover:bg-[#221f1c]'
              }`}
            >
              Abrevieri cu Titlo ({TITLO_DICTIONARY.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('materiale')}
              aria-pressed={section === 'materiale'}
              className={`px-3.5 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                section === 'materiale'
                  ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                  : 'text-[#1c1917] dark:text-[#c2b9ac] hover:bg-[#e5ddcd] dark:hover:bg-[#221f1c]'
              }`}
            >
              Materiale & Surse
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
              placeholder={
                section === 'materiale'
                  ? 'Caută manuscris, cotă, autor, catalog...'
                  : 'Caută literă, nume vechi, echivalent...'
              }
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
              {resultCount} rezultate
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
        ) : section === 'titlo' ? (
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
        ) : (
          <div className="p-4 sm:p-6 space-y-6 sm:space-y-8">
            {/* Featured BAR Overview */}
            {!query.trim() && (
              <div className="pb-6 border-b border-[#e5dfd2] dark:border-[#2e2a26] space-y-5">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2 max-w-2xl">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#8b231a] dark:text-[#e26d5c]">
                      Biblioteca Academiei Române · Fond de Referință
                    </div>
                    <h3 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-[#1c1917] dark:text-[#f2ede4] m-0">
                      Colecția de Manuscrise Slave
                    </h3>
                    <p className="text-sm text-[#57514b] dark:text-[#c2b9ac] m-0 leading-relaxed">
                      Cea mai mare și mai importantă colecție de codice manuscrise slavone și slave
                      din România. Cuprinde scrieri religioase (Sfinții Părinți, cărți liturgice,
                      evangheliare), cronici istorice și literatură laică, remarcabile prin
                      miniaturi, frontispicii policrome, legături prețioase și însemnări marginale.
                    </p>
                  </div>

                  <a
                    href="https://biblacad.ro/2021/11/08/manuscrise-slave/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-medium rounded-lg bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] hover:bg-[#731c15] dark:hover:bg-[#9c2f21] transition-colors whitespace-nowrap shrink-0 self-start"
                  >
                    <span>Deschide pe biblacad.ro</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 pt-2 border-t border-[#ece6da] dark:border-[#2a2622] m-0">
                  {BAR_COLLECTION_FACTS.map((fact) => (
                    <div key={fact.label} className="space-y-0.5">
                      <dt className="text-xs text-[#6b655e] dark:text-[#9c9284]">{fact.label}</dt>
                      <dd className="text-sm font-medium text-[#1c1917] dark:text-[#f2ede4] m-0">
                        {fact.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* Notable Manuscripts */}
            <div className="space-y-2">
              <h3 className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0 pb-2 border-b border-[#e5dfd2] dark:border-[#2e2a26]">
                Piese de Referință
              </h3>
              {filteredManuscripts.length > 0 ? (
                <div className="divide-y divide-[#ece6da] dark:divide-[#2a2622]">
                  {filteredManuscripts.map((ms) => (
                    <article
                      key={ms.id}
                      className="py-4 flex flex-col md:flex-row md:items-start justify-between gap-3 md:gap-6"
                    >
                      <div className="space-y-1 max-w-2xl">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <span className="text-xs font-semibold uppercase tracking-wide text-[#8b231a] dark:text-[#e26d5c]">
                            {ms.shelfmark}
                          </span>
                          <span className="text-xs text-[#6b655e] dark:text-[#9c9284] tabular-nums">
                            {ms.period}
                            {ms.amYear ? ` · ${ms.amYear} AM` : ''}
                          </span>
                        </div>
                        <h4 className="font-[var(--font-display)] text-base sm:text-lg font-semibold text-[#1c1917] dark:text-[#f2ede4] m-0">
                          {ms.title}
                        </h4>
                        <p className="text-xs font-medium text-[#6b655e] dark:text-[#9c9284] m-0">
                          {ms.provenance}
                        </p>
                        <p className="text-sm text-[#57514b] dark:text-[#c2b9ac] m-0 pt-0.5 leading-relaxed">
                          {ms.description}
                        </p>
                      </div>

                      <div className="flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
                        {ms.cyrillicDate && (
                          <div className="text-left md:text-right">
                            <div className="text-[11px] text-[#6b655e] dark:text-[#9c9284]">
                              Notație chirilică
                            </div>
                            <div className="text-2xl font-semibold text-[#8b231a] dark:text-[#e26d5c] leading-tight">
                              {ms.cyrillicDate}
                            </div>
                          </div>
                        )}
                        {ms.url && (
                          <a
                            href={ms.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#8b231a] dark:text-[#e26d5c] hover:underline whitespace-nowrap"
                          >
                            <span>Sursa BAR</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-sm text-[#6b655e] dark:text-[#9c9284]">
                  Niciun manuscris nu corespunde căutării.
                </div>
              )}
            </div>

            {/* Catalogs & Research Tools */}
            <div className="space-y-2">
              <h3 className="font-[var(--font-display)] text-lg sm:text-xl font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0 pb-2 border-b border-[#e5dfd2] dark:border-[#2e2a26]">
                Cataloage și Instrumente de Cercetare
              </h3>
              {filteredSources.length > 0 ? (
                <div className="divide-y divide-[#ece6da] dark:divide-[#2a2622]">
                  {filteredSources.map((src) => (
                    <article
                      key={src.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-6"
                    >
                      <div className="space-y-1 max-w-2xl">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <span className="text-xs font-semibold uppercase tracking-wide text-[#6b655e] dark:text-[#9c9284]">
                            {src.kind}
                          </span>
                          <span className="text-xs text-[#6b655e] dark:text-[#9c9284]">
                            {src.authorOrInstitution}
                          </span>
                        </div>
                        <h4 className="font-semibold text-base text-[#1c1917] dark:text-[#f2ede4] m-0">
                          {src.title}
                        </h4>
                        <p className="text-sm text-[#57514b] dark:text-[#c2b9ac] m-0 leading-relaxed">
                          {src.description}
                        </p>
                      </div>

                      {src.url && (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium rounded-lg border border-[#ddd6c8] dark:border-[#38322d] bg-[#f9f6ef] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] hover:border-[#8b231a] dark:hover:border-[#c94a38] transition-colors whitespace-nowrap shrink-0 self-start"
                        >
                          <span>{src.urlLabel || 'Deschide'}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-sm text-[#6b655e] dark:text-[#9c9284]">
                  Nicio sursă bibliografică nu corespunde căutării.
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

