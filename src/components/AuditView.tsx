import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { AUDIT_FINDINGS, IMPROVED_PROJECT_FILES } from '../data/improvedProjectFiles';
import { copyToClipboard } from '../utils/clipboard';

interface AuditViewProps {
  onNotify: (msg: string) => void;
}

export const AuditView: React.FC<AuditViewProps> = React.memo(({ onNotify }) => {
  const [selectedFilename, setSelectedFilename] = useState<string>(
    IMPROVED_PROJECT_FILES[0].filename
  );
  const [copiedFile, setCopiedFile] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const downloadTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      downloadTimersRef.current.forEach((id) => window.clearTimeout(id));
      downloadTimersRef.current = [];
    };
  }, []);

  const activeFile = useMemo(
    () =>
      IMPROVED_PROJECT_FILES.find((f) => f.filename === selectedFilename) ||
      IMPROVED_PROJECT_FILES[0],
    [selectedFilename]
  );

  const activeMeta = useMemo(() => {
    const lines = activeFile.content.split('\n').length;
    const kb = (new Blob([activeFile.content]).size / 1024).toFixed(1);
    return { lines, kb };
  }, [activeFile]);

  const downloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(`Fișierul ${filename} a fost descărcat.`);
  };

  const copyFile = async (filename: string, content: string) => {
    const ok = await copyToClipboard(content);
    if (ok) {
      setCopiedFile(filename);
      onNotify(`Codul pentru ${filename} a fost copiat.`);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedFile(null), 2000);
    } else {
      onNotify('Nu s-a putut copia automat.');
    }
  };

  const downloadAllIndividually = () => {
    downloadTimersRef.current.forEach((id) => window.clearTimeout(id));
    downloadTimersRef.current = IMPROVED_PROJECT_FILES.map((f, idx) =>
      window.setTimeout(() => {
        downloadFile(f.filename, f.content);
      }, idx * 180)
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      {/* Audit Summary */}
      <section className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl p-4 sm:p-6 space-y-4 sm:space-y-5">
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-start justify-between gap-3 sm:gap-4">
          <div className="max-w-3xl">
            <h2 className="font-display text-2xl sm:text-[1.7rem] font-semibold text-[var(--accent)] m-0 leading-tight">
              Analiza Proiectului &amp; Fișierele Îmbunătățite
            </h2>
            <p className="text-sm text-[var(--ink-secondary)] mt-1.5 mb-0 leading-relaxed">
              Toate cele 5 fișiere ale variantei locale (<code>server.py</code>,{' '}
              <code>transliterator_chirilic_slavon.html</code>, <code>install.sh</code>,{' '}
              <code>voci.sh</code>, <code>start.sh</code>) auditate și pregătite pentru descărcare.
            </p>
          </div>
          <button
            type="button"
            onClick={downloadAllIndividually}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] sm:min-h-[40px] text-sm font-medium bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] rounded-lg hover:bg-[#6e1a12] dark:hover:bg-[#9c2f21] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Descarcă toate (5)</span>
          </button>
        </div>

        <div className="divide-y divide-[var(--border-soft)] border-t border-[var(--border-hairline)]">
          {AUDIT_FINDINGS.map((item) => (
            <article
              key={item.id}
              className="py-3.5 sm:py-4 grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-4"
            >
              <div className="lg:col-span-4 space-y-1">
                <div className="text-xs font-medium text-[var(--ink-muted)]">
                  <span>{item.file}</span>
                  <span aria-hidden="true"> · </span>
                  <span
                    className={
                      item.severity === 'Critic'
                        ? 'text-[var(--accent)] font-semibold'
                        : 'text-[var(--gold)] font-semibold'
                    }
                  >
                    {item.severity}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-[var(--ink)] m-0 leading-snug">
                  {item.title}
                </h3>
              </div>
              <div className="lg:col-span-4 text-sm text-[var(--ink-secondary)] leading-relaxed">
                <strong className="text-[var(--ink)] font-medium">Problemă inițială:</strong>{' '}
                {item.problem}
              </div>
              <div className="lg:col-span-4 text-sm text-[var(--ink)] leading-relaxed">
                <strong className="text-[var(--accent)] font-medium">Îmbunătățire:</strong>{' '}
                {item.solution}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Improved File Inspector */}
      <section className="bg-[var(--bg-paper)] border border-[var(--border-hairline)] rounded-xl overflow-hidden min-w-0">
        <div className="px-3.5 sm:px-5 py-3 bg-[var(--bg-paper-muted)] border-b border-[var(--border-hairline)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3 min-w-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:flex-wrap sm:overflow-visible w-full lg:w-auto min-w-0">
            {IMPROVED_PROJECT_FILES.map((file) => (
              <button
                key={file.filename}
                type="button"
                onClick={() => setSelectedFilename(file.filename)}
                aria-pressed={selectedFilename === file.filename}
                className={`px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-[34px] text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedFilename === file.filename
                    ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                    : 'bg-[var(--bg-paper)] text-[var(--ink-secondary)] border border-[var(--border-hairline)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
                }`}
              >
                {file.filename}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full lg:w-auto shrink-0">
            <button
              type="button"
              onClick={() => copyFile(activeFile.filename, activeFile.content)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-[36px] text-sm border border-[var(--border-hairline)] rounded-lg bg-[var(--bg-paper)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              {copiedFile === activeFile.filename ? (
                <Check className="w-4 h-4 text-[#16592c] dark:text-[#5cc47f]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{copiedFile === activeFile.filename ? 'Copiat' : 'Copiază codul'}</span>
            </button>
            <button
              type="button"
              onClick={() => downloadFile(activeFile.filename, activeFile.content)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[42px] sm:min-h-[36px] text-sm font-medium bg-[#1c1917] dark:bg-[#2f2a25] text-[#fcfbf7] rounded-lg hover:bg-[#342f2c] dark:hover:bg-[#3d3730] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Descarcă</span>
            </button>
          </div>
        </div>

        <div className="px-3.5 sm:px-5 py-2.5 bg-[var(--bg-paper-inset)] border-b border-[var(--border-soft)] text-xs sm:text-sm text-[var(--ink-secondary)] flex flex-wrap items-center justify-between gap-2">
          <span>{activeFile.summary}</span>
          <span className="text-xs text-[var(--ink-muted)] font-mono-data whitespace-nowrap">
            {activeFile.language} · {activeMeta.lines} linii · {activeMeta.kb} KB
          </span>
        </div>

        <pre className="m-0 p-3.5 sm:p-5 bg-[#181614] dark:bg-[#0c0b0a] text-[#f3eee5] font-[var(--font-mono)] text-[11px] sm:text-xs leading-relaxed overflow-x-auto max-h-[420px] sm:max-h-[560px]">
          <code>{activeFile.content}</code>
        </pre>
      </section>
    </div>
  );
});

AuditView.displayName = 'AuditView';
