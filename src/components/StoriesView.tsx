import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Headphones,
  Languages,
  Search,
  X
} from 'lucide-react';
import {
  ROMANIAN_STORIES,
  RomanianStory,
  STORY_CATEGORIES,
  StoryCategory
} from '../data/stories';
import { latinToCyrillic, OrthoStyle } from '../utils/transliteration';
import { copyToClipboard } from '../utils/clipboard';

interface StoriesViewProps {
  orthoStyle: OrthoStyle;
  onOpenStory: (story: RomanianStory, autoPlay: boolean) => void;
  onNotify: (msg: string) => void;
}

export const StoriesView: React.FC<StoriesViewProps> = React.memo(
  ({ orthoStyle, onOpenStory, onNotify }) => {
    const [query, setQuery] = useState<string>('');
    const deferredQuery = useDeferredValue(query);
    const [category, setCategory] = useState<'toate' | StoryCategory>('toate');
    const [selectedStoryId, setSelectedStoryId] = useState<string | null>(null);
    const [showParallelCyrillic, setShowParallelCyrillic] = useState<boolean>(true);
    const [copied, setCopied] = useState<boolean>(false);
    const copyTimerRef = useRef<number | null>(null);

    useEffect(() => {
      return () => {
        if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      };
    }, []);

    const filteredStories = useMemo(() => {
      const q = deferredQuery.trim().toLowerCase();
      return ROMANIAN_STORIES.filter((s) => {
        if (category !== 'toate' && s.category !== category) return false;
        if (!q) return true;
        return (
          s.title.toLowerCase().includes(q) ||
          s.author.toLowerCase().includes(q) ||
          s.summary.toLowerCase().includes(q) ||
          s.text.toLowerCase().includes(q)
        );
      });
    }, [deferredQuery, category]);

    const activeStory = useMemo(
      () => ROMANIAN_STORIES.find((s) => s.id === selectedStoryId) ?? null,
      [selectedStoryId]
    );

    const activeStoryParagraphs = useMemo(() => {
      if (!activeStory) return [];
      return activeStory.text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    }, [activeStory]);

    const activeStoryCyrillic = useMemo(() => {
      if (!activeStory || !showParallelCyrillic) return [];
      return activeStoryParagraphs.map((p) => latinToCyrillic(p, orthoStyle));
    }, [activeStory, activeStoryParagraphs, showParallelCyrillic, orthoStyle]);

    const handleCopyStory = async () => {
      if (!activeStory) return;
      const payload = `${activeStory.title} — ${activeStory.author}\n\n${activeStory.text}`;
      const ok = await copyToClipboard(payload);
      if (ok) {
        setCopied(true);
        if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
        onNotify(`Povestirea „${activeStory.title}” a fost copiată.`);
      } else {
        onNotify('Nu s-a putut copia automat.');
      }
    };

    if (activeStory) {
      return (
        <div className="space-y-4 sm:space-y-6 min-w-0 animate-view-enter">
          <section className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedStoryId(null)}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-sm font-medium border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper-inset)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink)] cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Înapoi la povestiri</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowParallelCyrillic((v) => !v)}
                  aria-pressed={showParallelCyrillic}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs sm:text-sm font-medium border rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                    showParallelCyrillic
                      ? 'border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink-secondary)] hover:border-[var(--accent)]'
                  }`}
                >
                  <Languages className="w-4 h-4" />
                  <span>Chirilică paralelă</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyStory}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs sm:text-sm font-medium border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper-inset)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer transition-colors whitespace-nowrap"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-[#16592c] dark:text-[#5cc47f]" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>{copied ? 'Copiat' : 'Copiază'}</span>
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-soft)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <div className="text-xs font-medium text-[var(--accent)] tabular-nums">
                  {activeStory.author} · {activeStory.year} · ~{activeStory.readingMinutes} min
                </div>
                <h2 className="font-display text-3xl sm:text-[2.2rem] font-semibold text-[var(--ink)] m-0 leading-tight">
                  {activeStory.title}
                </h2>
                <p className="text-xs text-[var(--ink-muted)] m-0">{activeStory.editionNote}</p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenStory(activeStory, true)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] rounded-lg hover:bg-[#6e1a12] dark:hover:bg-[#9c2f21] cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Headphones className="w-4 h-4" />
                  <span>Ascultă cu urmărire</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenStory(activeStory, false)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink)] rounded-lg hover:border-[var(--accent)] cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Languages className="w-4 h-4 text-[var(--accent)]" />
                  <span>Deschide în Transliterator</span>
                </button>
              </div>
            </div>
          </section>

          <section className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl overflow-hidden">
            <div
              className={`grid grid-cols-1 ${
                showParallelCyrillic ? 'lg:grid-cols-2 lg:divide-x divide-[var(--border-hairline)]' : ''
              }`}
            >
              <article className="p-5 sm:p-7 space-y-4">
                <div className="text-xs font-medium text-[var(--ink-muted)] pb-2 border-b border-[var(--border-soft)]">
                  Text românesc (alfabet latin)
                </div>
                <div className="space-y-4 text-base sm:text-[1.08rem] leading-[1.78] text-[var(--ink)]">
                  {activeStoryParagraphs.map((paragraph, idx) => (
                    <p key={idx} className="m-0 whitespace-pre-line">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </article>

              {showParallelCyrillic && (
                <article className="p-5 sm:p-7 space-y-4 bg-[var(--bg-paper-inset)] border-t lg:border-t-0 border-[var(--border-hairline)]">
                  <div className="text-xs font-medium text-[var(--accent)] pb-2 border-b border-[var(--border-soft)]">
                    Chirilică ({orthoStyle === 'slavon' ? 'stil slavon' : orthoStyle === 'tranzitie' ? 'tranziție' : 'clasică românească'})
                  </div>
                  <div className="space-y-4 text-base sm:text-[1.08rem] leading-[1.78] text-[var(--ink)]">
                    {activeStoryCyrillic.map((paragraph, idx) => (
                      <p key={idx} className="m-0 whitespace-pre-line">
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </article>
              )}
            </div>
          </section>
        </div>
      );
    }

    return (
      <div className="space-y-4 sm:space-y-6 min-w-0">
        <section className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl p-4 sm:p-6 space-y-4">
          <div className="space-y-1 max-w-3xl">
            <h2 className="font-display text-2xl sm:text-[1.75rem] font-semibold text-[var(--accent)] m-0 leading-tight">
              Povestiri și Fabule Românești
            </h2>
            <p className="text-sm text-[var(--ink-secondary)] m-0 leading-relaxed">
              Povești clasice, fabule și amintiri din literatura română pregătite pentru lectură în
              paralel cu alfabetul chirilic și ascultare cu <strong>urmărire frază cu frază</strong>.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 pt-3 border-t border-[var(--border-soft)]">
            <label className="relative w-full sm:flex-1 sm:min-w-[240px] sm:max-w-md">
              <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Caută titlu, autor sau cuvânt..."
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

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:flex-wrap sm:overflow-visible w-full sm:w-auto">
              {STORY_CATEGORIES.map((tab) => (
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
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {filteredStories.map((story) => (
            <article
              key={story.id}
              className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] rounded-xl p-5 flex flex-col gap-3 transition-colors"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)] tabular-nums">
                  <span className="font-medium text-[var(--accent)]">{story.author}</span>
                  <span>
                    {story.year} · ~{story.readingMinutes} min
                  </span>
                </div>
                <h3 className="font-display text-2xl font-semibold text-[var(--ink)] m-0 leading-snug">
                  {story.title}
                </h3>
                <p className="text-sm text-[var(--ink-secondary)] m-0 leading-relaxed">
                  {story.summary}
                </p>
              </div>

              <div className="text-xs text-[var(--ink-muted)] mt-auto pt-2 border-t border-[var(--border-soft)]">
                {story.editionNote}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenStory(story, true)}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-[38px] text-sm font-medium bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] rounded-lg hover:bg-[#6e1a12] dark:hover:bg-[#9c2f21] cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Headphones className="w-4 h-4" />
                  <span>Ascultă</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStoryId(story.id)}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-[38px] text-sm font-medium border border-[var(--border-hairline)] bg-[var(--bg-paper-inset)] text-[var(--ink)] rounded-lg hover:border-[var(--accent)] cursor-pointer whitespace-nowrap transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-[var(--accent)]" />
                  <span>Citește</span>
                </button>
              </div>
            </article>
          ))}

          {filteredStories.length === 0 && (
            <div className="md:col-span-2 py-12 text-center text-sm text-[var(--ink-muted)] bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl">
              Nicio povestire nu corespunde căutării.
            </div>
          )}
        </section>
      </div>
    );
  }
);

StoriesView.displayName = 'StoriesView';
