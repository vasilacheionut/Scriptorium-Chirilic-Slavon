import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import {
  AUDIT_FINDINGS,
  IMPROVED_PROJECT_FILES
} from '../data/improvedProjectFiles';
import { copyToClipboard } from '../utils/clipboard';

interface AuditViewProps {
  onNotify: (msg: string) => void;
}

export const AuditView: React.FC<AuditViewProps> = ({ onNotify }) => {
  const [selectedFilename, setSelectedFilename] = useState<string>(
    IMPROVED_PROJECT_FILES[0].filename
  );
  const [copiedFile, setCopiedFile] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const activeFile =
    IMPROVED_PROJECT_FILES.find((f) => f.filename === selectedFilename) ||
    IMPROVED_PROJECT_FILES[0];

  const downloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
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
    IMPROVED_PROJECT_FILES.forEach((f, idx) => {
      setTimeout(() => {
        downloadFile(f.filename, f.content);
      }, idx * 180);
    });
  };

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      {/* Audit Summary */}
      <section className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl p-4 sm:p-6 space-y-4 sm:space-y-5">
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-start justify-between gap-3 sm:gap-4">
          <div className="max-w-3xl">
            <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0">
              Analiza Proiectului Tău &amp; Fișierele Îmbunătățite
            </h2>
            <p className="text-sm text-[#57514b] dark:text-[#c2b9ac] mt-1.5 mb-0 leading-relaxed">
              Am auditat toate cele 5 fișiere ale proiectului tău local (<code>server.py</code>,{' '}
              <code>transliterator_chirilic_slavon.html</code>, <code>install.sh</code>,{' '}
              <code>voci.sh</code>, <code>start.sh</code>). Mai jos găsești problemele identificate
              și versiunile corectate gata de descărcare.
            </p>
          </div>
          <button
            type="button"
            onClick={downloadAllIndividually}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] sm:min-h-0 text-sm font-medium bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] rounded-lg hover:bg-[#6d1912] dark:hover:bg-[#992d1f] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Descarcă toate cele 5 fișiere</span>
          </button>
        </div>

        <div className="divide-y divide-[#e8e2d5] dark:divide-[#2a2622] border-t border-[#e8e2d5] dark:border-[#2a2622]">
          {AUDIT_FINDINGS.map((item) => (
            <article key={item.id} className="py-3.5 sm:py-4 grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-4">
              <div className="lg:col-span-4 space-y-1">
                <div className="text-xs font-medium text-[#6b655e] dark:text-[#9c9284]">
                  <span>{item.file}</span>
                  <span aria-hidden="true"> · </span>
                  <span
                    className={
                      item.severity === 'Critic'
                        ? 'text-[#8b231a] dark:text-[#e26d5c] font-semibold'
                        : 'text-[#8a6525] dark:text-[#d4a857] font-semibold'
                    }
                  >
                    {item.severity}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-[#1c1917] dark:text-[#f2ede4] m-0">
                  {item.title}
                </h3>
              </div>
              <div className="lg:col-span-4 text-sm text-[#57514b] dark:text-[#c2b9ac]">
                <strong className="text-[#1c1917] dark:text-[#f2ede4] font-medium">
                  Problemă inițială:
                </strong>{' '}
                {item.problem}
              </div>
              <div className="lg:col-span-4 text-sm text-[#1c1917] dark:text-[#e6dfd3]">
                <strong className="text-[#8b231a] dark:text-[#e26d5c] font-medium">
                  Îmbunătățire aplicată:
                </strong>{' '}
                {item.solution}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Improved File Inspector */}
      <section className="bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-xl overflow-hidden min-w-0">
        <div className="px-3.5 sm:px-5 py-3 sm:py-3.5 bg-[#ede7da] dark:bg-[#221f1c] border-b border-[#ddd6c8] dark:border-[#2e2a26] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3 min-w-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:flex-wrap sm:overflow-visible w-full lg:w-auto min-w-0">
            {IMPROVED_PROJECT_FILES.map((file) => (
              <button
                key={file.filename}
                type="button"
                onClick={() => setSelectedFilename(file.filename)}
                className={`px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedFilename === file.filename
                    ? 'bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7]'
                    : 'bg-[#fcfbf7] dark:bg-[#141210] text-[#1c1917] dark:text-[#e6dfd3] border border-[#ddd6c8] dark:border-[#38322d] hover:border-[#8b231a] dark:hover:border-[#c94a38]'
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
              className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[42px] sm:min-h-0 text-sm border border-[#ddd6c8] dark:border-[#38322d] rounded-lg bg-[#fcfbf7] dark:bg-[#191715] text-[#1c1917] dark:text-[#f2ede4] hover:border-[#8b231a] dark:hover:border-[#c94a38] cursor-pointer whitespace-nowrap shrink-0"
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
              className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[42px] sm:min-h-0 text-sm font-medium bg-[#1c1917] dark:bg-[#2f2a25] text-[#fcfbf7] rounded-lg hover:bg-[#342f2c] dark:hover:bg-[#3d3730] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span className="sm:hidden">Descarcă fișier</span>
              <span className="hidden sm:inline">Descarcă {activeFile.filename}</span>
            </button>
          </div>
        </div>

        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 bg-[#f9f6ef] dark:bg-[#141210] border-b border-[#e8e2d5] dark:border-[#2e2a26] text-xs sm:text-sm text-[#57514b] dark:text-[#c2b9ac] flex flex-wrap items-center justify-between gap-2">
          <span>{activeFile.summary}</span>
          <span className="text-xs text-[#6b655e] dark:text-[#9c9284] font-[var(--font-mono)] tabular-nums">
            {activeFile.language} · {activeFile.content.split('\n').length} linii
          </span>
        </div>

        <pre className="m-0 p-3.5 sm:p-5 bg-[#1c1917] dark:bg-[#0c0b0a] text-[#f5f2eb] font-[var(--font-mono)] text-[11px] sm:text-xs leading-relaxed overflow-x-auto max-h-[380px] sm:max-h-[540px]">
          <code>{activeFile.content}</code>
        </pre>
      </section>
    </div>
  );
};
