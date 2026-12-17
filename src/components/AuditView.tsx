import React, { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import {
  AUDIT_FINDINGS,
  IMPROVED_PROJECT_FILES
} from '../data/improvedProjectFiles';

interface AuditViewProps {
  onNotify: (msg: string) => void;
}

export const AuditView: React.FC<AuditViewProps> = ({ onNotify }) => {
  const [selectedFilename, setSelectedFilename] = useState<string>(
    IMPROVED_PROJECT_FILES[0].filename
  );
  const [copiedFile, setCopiedFile] = useState<string | null>(null);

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
    try {
      await navigator.clipboard.writeText(content);
      setCopiedFile(filename);
      onNotify(`Codul pentru ${filename} a fost copiat.`);
      setTimeout(() => setCopiedFile(null), 2000);
    } catch {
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
    <div className="space-y-6">
      {/* Audit Summary */}
      <section className="bg-[#fcfbf7] border border-[#ddd6c8] rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <h2 className="font-[var(--font-display)] text-2xl font-semibold text-[#8b231a] m-0">
              Analiza Proiectului Tău &amp; Fișierele Îmbunătățite
            </h2>
            <p className="text-sm text-[#57514b] mt-1.5 mb-0">
              Am auditat toate cele 5 fișiere ale proiectului tău local (<code>server.py</code>,{' '}
              <code>transliterator_chirilic_slavon.html</code>, <code>install.sh</code>,{' '}
              <code>voci.sh</code>, <code>start.sh</code>). Mai jos găsești problemele identificate
              și versiunile corectate gata de descărcare.
            </p>
          </div>
          <button
            type="button"
            onClick={downloadAllIndividually}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#8b231a] text-[#fcfbf7] rounded-lg hover:bg-[#6d1912] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Descarcă toate cele 5 fișiere</span>
          </button>
        </div>

        <div className="divide-y divide-[#e8e2d5] border-t border-[#e8e2d5]">
          {AUDIT_FINDINGS.map((item) => (
            <article key={item.id} className="py-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-4 space-y-1">
                <div className="text-xs font-medium text-[#6b655e]">
                  <span>{item.file}</span>
                  <span aria-hidden="true"> · </span>
                  <span
                    className={
                      item.severity === 'Critic'
                        ? 'text-[#8b231a] font-semibold'
                        : 'text-[#8a6525] font-semibold'
                    }
                  >
                    {item.severity}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-[#1c1917] m-0">{item.title}</h3>
              </div>
              <div className="lg:col-span-4 text-sm text-[#57514b]">
                <strong className="text-[#1c1917] font-medium">Problemă inițială:</strong>{' '}
                {item.problem}
              </div>
              <div className="lg:col-span-4 text-sm text-[#1c1917]">
                <strong className="text-[#8b231a] font-medium">Îmbunătățire aplicată:</strong>{' '}
                {item.solution}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Improved File Inspector */}
      <section className="bg-[#fcfbf7] border border-[#ddd6c8] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#ede7da] border-b border-[#ddd6c8] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {IMPROVED_PROJECT_FILES.map((file) => (
              <button
                key={file.filename}
                type="button"
                onClick={() => setSelectedFilename(file.filename)}
                className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedFilename === file.filename
                    ? 'bg-[#8b231a] text-[#fcfbf7]'
                    : 'bg-[#fcfbf7] text-[#1c1917] border border-[#ddd6c8] hover:border-[#8b231a]'
                }`}
              >
                {file.filename}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => copyFile(activeFile.filename, activeFile.content)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm border border-[#ddd6c8] rounded-lg bg-[#fcfbf7] hover:border-[#8b231a] cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedFile === activeFile.filename ? (
                <Check className="w-4 h-4 text-[#16592c]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{copiedFile === activeFile.filename ? 'Copiat' : 'Copiază codul'}</span>
            </button>
            <button
              type="button"
              onClick={() => downloadFile(activeFile.filename, activeFile.content)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium bg-[#1c1917] text-[#fcfbf7] rounded-lg hover:bg-[#342f2c] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Descarcă {activeFile.filename}</span>
            </button>
          </div>
        </div>

        <div className="px-5 py-3 bg-[#f9f6ef] border-b border-[#e8e2d5] text-sm text-[#57514b] flex flex-wrap items-center justify-between gap-2">
          <span>{activeFile.summary}</span>
          <span className="text-xs text-[#6b655e] font-[var(--font-mono)] tabular-nums">
            {activeFile.language} · {activeFile.content.split('\n').length} linii
          </span>
        </div>

        <pre className="m-0 p-5 bg-[#1c1917] text-[#f5f2eb] font-[var(--font-mono)] text-xs leading-relaxed overflow-x-auto max-h-[540px]">
          <code>{activeFile.content}</code>
        </pre>
      </section>
    </div>
  );
};
