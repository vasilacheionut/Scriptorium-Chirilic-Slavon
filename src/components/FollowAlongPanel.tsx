import React, { useEffect, useRef } from 'react';
import { TextSegment } from '../utils/sentences';

interface FollowAlongPanelProps {
  segments: TextSegment[];
  activeIndex: number | null;
  onSelectSentence: (index: number) => void;
  textClassName?: string;
  inset?: boolean;
  emptyText?: string;
  sideLabel?: string;
}

export const FollowAlongPanel: React.FC<FollowAlongPanelProps> = React.memo(
  ({
    segments,
    activeIndex,
    onSelectSentence,
    textClassName = 'text-base sm:text-[1.12rem] leading-[1.68]',
    inset = false,
    emptyText = 'Introdu text pentru a urmări și asculta frază cu frază.',
    sideLabel
  }) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const activeRef = useRef<HTMLSpanElement | null>(null);

    useEffect(() => {
      if (activeIndex === null) return;
      const el = activeRef.current;
      const container = containerRef.current;
      if (!el || !container) return;

      const elRect = el.getBoundingClientRect();
      const cRect = container.getBoundingClientRect();
      const outOfView = elRect.top < cRect.top + 16 || elRect.bottom > cRect.bottom - 16;

      if (outOfView) {
        const offset = el.offsetTop - container.offsetTop - container.clientHeight / 3;
        container.scrollTo({ top: Math.max(0, offset), behavior: 'smooth' });
      }
    }, [activeIndex]);

    return (
      <div
        ref={containerRef}
        aria-label={sideLabel}
        className={`relative min-h-[210px] sm:min-h-[320px] max-h-[420px] sm:max-h-[460px] flex-1 p-4 sm:p-5 overflow-y-auto ${
          inset ? 'bg-[var(--bg-paper-inset)]' : 'bg-[var(--bg-paper)]'
        }`}
      >
        {segments.length === 0 ? (
          <p className="text-[var(--ink-muted)] text-sm sm:text-base m-0">{emptyText}</p>
        ) : (
          <div className={`text-[var(--ink)] ${textClassName}`}>
            {segments.map((seg, idx) => {
              const isActive = activeIndex === idx;
              const isPast = activeIndex !== null && idx < activeIndex;
              return (
                <React.Fragment key={seg.id}>
                  {seg.breaksBefore === 2 && <span className="block h-3.5" aria-hidden="true" />}
                  {seg.breaksBefore === 1 && <br />}
                  <span
                    ref={isActive ? activeRef : undefined}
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
                    title="Atinge pentru a citi de la această frază"
                    className={`inline box-decoration-clone rounded-sm px-1 py-0.5 mr-1 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${
                      isActive
                        ? 'bg-[var(--gold-soft)] text-[var(--ink)] border-l-2 border-[var(--accent)] shadow-[inset_0_-2px_0_var(--accent)] font-medium'
                        : isPast
                          ? 'text-[var(--ink-muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--ink)]'
                          : 'hover:bg-[var(--accent-soft)]'
                    }`}
                  >
                    {seg.text}
                  </span>
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>
    );
  }
);

FollowAlongPanel.displayName = 'FollowAlongPanel';
