import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, Check, Copy, ExternalLink, Search, X } from 'lucide-react';
import {
  ARCHIVAL_MANUSCRIPTS,
  ARCHIVAL_SOURCES,
  BAR_COLLECTION_FACTS,
  CYRILLIC_GUIDE
} from '../data/paleography';
import { TITLO_DICTIONARY } from '../utils/transliteration';
import { copyToClipboard } from '../utils/clipboard';

interface GuideViewProps {
  onNotify?: (msg: string) => void;
  onOpenNumeral?: (cyrillic: string) => void;
}

export const GuideView: React.FC<GuideViewProps> = React.memo(({ onNotify, onOpenNumeral }) => {
  const [query, setQuery] = useState<string>('');
  const deferredQuery = useDeferredValue(query);
  const [category, setCategory] = useState<'toate' | 'baza' | 'romanesc' | 'slavon'>('toate');
  const [section, setSection] = useState<'litere' | 'titlo' | 'materiale'>('litere');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const filteredGlyphs = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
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
  }, [deferredQuery, category]);

  const filteredTitlo = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return TITLO_DICTIONARY.filter((t) => {
      if (!q) return true;
      return (
        t.cyrillic.toLowerCase().includes(q) ||
        t.expansion.toLowerCase().includes(q) ||
        t.meaningRo.toLowerCase().includes(q)
      );
    });
  }, [deferredQuery]);

  const filteredManuscripts = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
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
  }, [deferredQuery]);

  const filteredSources = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return ARCHIVAL_SOURCES.filter((s) => {
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.authorOrInstitution.toLowerCase().includes(q) ||
        s.kind.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    });
  }, [deferredQuery]);

  const resultCount =
    section === 'litere'
      ? filteredGlyphs.length
      : section === 'titlo'
        ? filteredTitlo.length
        : filteredManuscripts.length + filteredSources.length;

  const handleQuickCopy = async (val: string, key: string) => {
    const ok = await copyToClipboard(val);
    if (ok) {
      setCopiedKey(key);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 1600);
    }
    onNotify?.(ok ? `Copiat: ${val}` : 'Nu s-a putut copia automat.');
  };

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      <section className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-2xl sm:text-[1.7rem] font-semibold text-[var(--accent)] m-0 leading-tight">
              Ghid Paleografic și Dicționar Titlo
            </h2>
            <p className="text-sm text-[var(--ink-secondary)] mt-1 mb-0 leading-relaxed max-w-2xl">
              Corespondențe fonetice, valori numerice, abrevieri bisericești (Nomina Sacra) și
              surse de arhivă pentru cercetarea manuscriselor românești și slavone.
            </p>
          </div>

          <div
            role="group"
            aria-label="Secțiuni ghid"
            className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto p-1 bg-[var(--bg-paper-muted)] rounded-lg border border-[var(--border-hairline)] gap-0.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => setSection('litere')}
              aria-pressed={section === 'litere'}
              className={`px-2.5 sm:px-3.5 py-2 min-h-[42px] sm:min-h-[38px] text-xs sm:text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                section === 'litere'
                  ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
              }`}
            >
              <span className="sm:hidden">Alfabet</span>
              <span className="hidden sm:inline">Alfabet ({CYRILLIC_GUIDE.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('titlo')}
              aria-pressed={section === 'titlo'}
              className={`px-2.5 sm:px-3.5 py-2 min-h-[42px] sm:min-h-[38px] text-xs sm:text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                section === 'titlo'
                  ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
              }`}
            >
              <span className="sm:hidden">Titlo</span>
              <span className="hidden sm:inline">Titlo ({TITLO_DICTIONARY.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('materiale')}
              aria-pressed={section === 'materiale'}
              className={`px-2.5 sm:px-3.5 py-2 min-h-[42px] sm:min-h-[38px] text-xs sm:text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                section === 'materiale'
                  ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
              }`}
            >
              <span className="sm:hidden">Surse</span>
              <span className="hidden sm:inline">Materiale &amp; Surse</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 pt-3 border-t border-[var(--border-soft)]">
          <label className="relative w-full sm:flex-1 sm:min-w-[240px] sm:max-w-md">
            <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                section === 'materiale'
                  ? 'Caută manuscris, cotă, autor, catalog...'
                  : 'Caută literă, nume vechi, echivalent...'
              }
              className="w-full pl-9 pr-10 py-2.5 sm:py-2 min-h-[44px] sm:min-h-[40px] text-base sm:text-sm bg-[var(--bg-paper-inset)] border border-[var(--border-hairline)] rounded-lg text-[var(--ink)] placeholder:text-[var(--ink-muted)]/75 focus:border-[var(--accent)] focus:outline-none transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Șterge căutarea"
                className="w-8 h-8 grid place-items-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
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
                  className={`px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-[34px] text-xs sm:text-sm rounded-lg border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    category === tab.id
                      ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] border-[#8b231a] dark:border-[#b33929]'
                      : 'bg-[var(--bg-paper-inset)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {deferredQuery.trim() && (
            <span className="text-xs text-[var(--ink-muted)] tabular-nums whitespace-nowrap">
              {resultCount} rezultate
            </span>
          )}
        </div>
      </section>

      <section className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
        {section === 'litere' ? (
          <>
            {/* Mobile Card Layout */}
            <div className="sm:hidden divide-y divide-[var(--border-soft)]">
              {filteredGlyphs.map((g) => (
                <article key={g.glyph} className="p-4 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-2xl font-semibold text-[var(--accent)] shrink-0">
                        {g.glyph}
                      </span>
                      <span className="font-semibold text-base text-[var(--ink)]">{g.name}</span>
                      {g.numericValue && (
                        <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                          · cifră {g.numericValue}
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-[var(--ink-secondary)]">
                      <strong className="text-[var(--ink)] font-medium">Fonetic:</strong>{' '}
                      {g.phonetic}
                    </div>
                    <div className="text-sm text-[var(--ink-secondary)]">
                      <strong className="text-[var(--ink)] font-medium">Exemplu:</strong>{' '}
                      {g.example}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleQuickCopy(g.glyph.split(' ')[1] || g.glyph[0], `g-m-${g.glyph}`)
                    }
                    aria-label={`Copiază litera ${g.name}`}
                    className="w-10 h-10 grid place-items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer shrink-0"
                  >
                    {copiedKey === `g-m-${g.glyph}` ? (
                      <Check className="w-4 h-4 text-[#16592c] dark:text-[#5cc47f]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </article>
              ))}
              {filteredGlyphs.length === 0 && (
                <div className="py-10 text-center text-sm text-[var(--ink-muted)]">
                  Nicio literă nu corespunde căutării.
                </div>
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-[var(--bg-paper-muted)] border-b border-[var(--border-hairline)] text-left text-[var(--accent)]">
                    <th className="py-3 px-4 font-semibold">Chirilică</th>
                    <th className="py-3 px-4 font-semibold">Denumire veche</th>
                    <th className="py-3 px-4 font-semibold">Valoare fonetică</th>
                    <th className="py-3 px-4 font-semibold">Valoare numerică</th>
                    <th className="py-3 px-4 font-semibold">Exemplu</th>
                    <th className="py-3 px-4 font-semibold text-right w-16">
                      <span className="sr-only">Copiază</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-soft)]">
                  {filteredGlyphs.map((g) => (
                    <tr
                      key={g.glyph}
                      className="hover:bg-[var(--bg-paper-inset)] transition-colors group"
                    >
                      <td className="py-3 px-4 text-xl font-semibold text-[var(--ink)] whitespace-nowrap">
                        {g.glyph}
                      </td>
                      <td className="py-3 px-4 font-medium text-[var(--ink)]">{g.name}</td>
                      <td className="py-3 px-4 text-[var(--ink-secondary)]">{g.phonetic}</td>
                      <td className="py-3 px-4 text-[var(--ink-muted)] tabular-nums">
                        {g.numericValue || '—'}
                      </td>
                      <td className="py-3 px-4 text-[var(--ink)]">{g.example}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            void handleQuickCopy(
                              g.glyph.split(' ')[1] || g.glyph[0],
                              `g-d-${g.glyph}`
                            )
                          }
                          title={`Copiază litera ${g.name}`}
                          aria-label={`Copiază litera ${g.name}`}
                          className="w-8 h-8 inline-grid place-items-center rounded-md border border-transparent group-hover:border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer transition-colors"
                        >
                          {copiedKey === `g-d-${g.glyph}` ? (
                            <Check className="w-3.5 h-3.5 text-[#16592c] dark:text-[#5cc47f]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredGlyphs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[var(--ink-muted)]">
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
            <div className="sm:hidden divide-y divide-[var(--border-soft)]">
              {filteredTitlo.map((t) => (
                <article key={t.key} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-lg font-medium text-[var(--accent)]">{t.cyrillic}</div>
                    <div className="text-sm text-[var(--ink)]">{t.expansion}</div>
                    <div className="text-xs text-[var(--ink-muted)] mt-0.5">{t.meaningRo}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleQuickCopy(t.cyrillic, `t-m-${t.key}`)}
                    aria-label={`Copiază abrevierea ${t.meaningRo}`}
                    className="w-10 h-10 grid place-items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer shrink-0"
                  >
                    {copiedKey === `t-m-${t.key}` ? (
                      <Check className="w-4 h-4 text-[#16592c] dark:text-[#5cc47f]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </article>
              ))}
              {filteredTitlo.length === 0 && (
                <div className="py-10 text-center text-sm text-[var(--ink-muted)]">
                  Nicio abreviere nu corespunde căutării.
                </div>
              )}
            </div>

            {/* Desktop Titlo Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-[var(--bg-paper-muted)] border-b border-[var(--border-hairline)] text-left text-[var(--accent)]">
                    <th className="py-3 px-4 font-semibold">Formă abreviată (Titlo)</th>
                    <th className="py-3 px-4 font-semibold">Formă completă slavonă</th>
                    <th className="py-3 px-4 font-semibold">Echivalent în Română</th>
                    <th className="py-3 px-4 font-semibold text-right w-16">
                      <span className="sr-only">Copiază</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-soft)]">
                  {filteredTitlo.map((t) => (
                    <tr
                      key={t.key}
                      className="hover:bg-[var(--bg-paper-inset)] transition-colors group"
                    >
                      <td className="py-3 px-4 text-lg font-medium text-[var(--accent)]">
                        {t.cyrillic}
                      </td>
                      <td className="py-3 px-4 text-base text-[var(--ink)]">{t.expansion}</td>
                      <td className="py-3 px-4 text-[var(--ink-secondary)]">{t.meaningRo}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void handleQuickCopy(t.cyrillic, `t-d-${t.key}`)}
                          title={`Copiază ${t.cyrillic}`}
                          aria-label={`Copiază ${t.cyrillic}`}
                          className="w-8 h-8 inline-grid place-items-center rounded-md border border-transparent group-hover:border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer transition-colors"
                        >
                          {copiedKey === `t-d-${t.key}` ? (
                            <Check className="w-3.5 h-3.5 text-[#16592c] dark:text-[#5cc47f]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredTitlo.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-[var(--ink-muted)]">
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
            {!deferredQuery.trim() && (
              <div className="pb-6 border-b border-[var(--border-hairline)] space-y-5">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2 max-w-2xl">
                    <div className="text-xs font-medium text-[var(--accent)]">
                      Biblioteca Academiei Române · Fond de referință
                    </div>
                    <h3 className="font-display text-2xl sm:text-[1.85rem] font-semibold text-[var(--ink)] m-0 leading-tight">
                      Colecția de Manuscrise Slave
                    </h3>
                    <p className="text-sm text-[var(--ink-secondary)] m-0 leading-relaxed">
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
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-medium rounded-lg bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] hover:bg-[#6e1a12] dark:hover:bg-[#9c2f21] transition-colors whitespace-nowrap shrink-0 self-start"
                  >
                    <span>Deschide pe biblacad.ro</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 pt-4 border-t border-[var(--border-soft)] m-0">
                  {BAR_COLLECTION_FACTS.map((fact) => (
                    <div key={fact.label} className="space-y-0.5">
                      <dt className="text-xs text-[var(--ink-muted)]">{fact.label}</dt>
                      <dd className="text-sm font-medium text-[var(--ink)] m-0">{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* Notable Manuscripts */}
            <div className="space-y-2">
              <h3 className="font-display text-xl font-semibold text-[var(--accent)] m-0 pb-2 border-b border-[var(--border-hairline)]">
                Piese de Referință
              </h3>
              {filteredManuscripts.length > 0 ? (
                <div className="divide-y divide-[var(--border-soft)]">
                  {filteredManuscripts.map((ms) => (
                    <article
                      key={ms.id}
                      className="py-4 flex flex-col md:flex-row md:items-start justify-between gap-3 md:gap-6"
                    >
                      <div className="space-y-1 max-w-2xl">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-[var(--ink-muted)]">
                          <span className="font-semibold text-[var(--accent)]">{ms.shelfmark}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {ms.period}
                            {ms.amYear ? ` / ${ms.amYear} AM` : ''}
                          </span>
                        </div>
                        <h4 className="font-display text-lg sm:text-xl font-semibold text-[var(--ink)] m-0 leading-snug">
                          {ms.title}
                        </h4>
                        <p className="text-xs font-medium text-[var(--ink-muted)] m-0">
                          {ms.provenance}
                        </p>
                        <p className="text-sm text-[var(--ink-secondary)] m-0 pt-0.5 leading-relaxed">
                          {ms.description}
                        </p>
                      </div>

                      <div className="flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
                        {ms.cyrillicDate && (
                          <div className="text-left md:text-right">
                            <div className="text-[11px] text-[var(--ink-muted)]">
                              Notație chirilică
                            </div>
                            <div className="text-2xl font-semibold text-[var(--accent)] leading-tight">
                              {ms.cyrillicDate}
                            </div>
                          </div>
                        )}
                        <div className="flex items-center gap-3">
                          {ms.cyrillicDate && onOpenNumeral && (
                            <button
                              type="button"
                              onClick={() => onOpenNumeral(ms.cyrillicDate!)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap"
                            >
                              <Calculator className="w-3.5 h-3.5" />
                              <span>Calculează</span>
                            </button>
                          )}
                          {ms.url && (
                            <a
                              href={ms.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
                            >
                              <span>Sursa BAR</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-sm text-[var(--ink-muted)]">
                  Niciun manuscris nu corespunde căutării.
                </div>
              )}
            </div>

            {/* Catalogs & Research Tools */}
            <div className="space-y-2">
              <h3 className="font-display text-xl font-semibold text-[var(--accent)] m-0 pb-2 border-b border-[var(--border-hairline)]">
                Cataloage și Instrumente de Cercetare
              </h3>
              {filteredSources.length > 0 ? (
                <div className="divide-y divide-[var(--border-soft)]">
                  {filteredSources.map((src) => (
                    <article
                      key={src.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-6"
                    >
                      <div className="space-y-1 max-w-2xl">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-[var(--ink-muted)]">
                          <span className="font-medium text-[var(--ink-secondary)]">{src.kind}</span>
                          <span aria-hidden="true">·</span>
                          <span>{src.authorOrInstitution}</span>
                        </div>
                        <h4 className="font-semibold text-base text-[var(--ink)] m-0">
                          {src.title}
                        </h4>
                        <p className="text-sm text-[var(--ink-secondary)] m-0 leading-relaxed">
                          {src.description}
                        </p>
                      </div>

                      {src.url && (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-medium rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink)] hover:border-[var(--accent)] transition-colors whitespace-nowrap shrink-0 self-start"
                        >
                          <span>{src.urlLabel || 'Deschide'}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-sm text-[var(--ink-muted)]">
                  Nicio sursă bibliografică nu corespunde căutării.
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
});

GuideView.displayName = 'GuideView';
