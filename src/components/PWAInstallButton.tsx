import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  onInstalled?: () => void;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  onInstalled,
  compact = false
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={async () => {
          const accepted = await install();
          if (accepted) onInstalled?.();
        }}
        title="Instalează Scriptorium ca aplicație pe telefon sau calculator"
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#8b231a]/35 dark:border-[#c94a38]/50 bg-[#f9f6ef] dark:bg-[#221f1c] text-[#8b231a] dark:text-[#e26d5c] hover:bg-[#f3e8e5] dark:hover:bg-[#2f1d1b] hover:border-[#8b231a] dark:hover:border-[#c94a38] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b231a] ${
          compact ? 'w-10 h-10 p-0' : 'px-3 py-2 min-h-[40px] text-xs sm:text-sm font-medium'
        }`}
        aria-label="Instalează aplicația"
      >
        <Download className="w-4 h-4 shrink-0" />
        {!compact && <span>Instalează</span>}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Adaugă Scriptorium pe ecranul principal (iPhone / iPad)"
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#ddd6c8] dark:border-[#38322d] bg-[#f9f6ef] dark:bg-[#221f1c] text-[#57514b] dark:text-[#e4d5b7] hover:border-[#8b231a] dark:hover:border-[#c94a38] hover:text-[#8b231a] dark:hover:text-[#e26d5c] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b231a] ${
            compact ? 'w-10 h-10 p-0' : 'px-3 py-2 min-h-[40px] text-xs sm:text-sm font-medium'
          }`}
          aria-label="Instalează pe iPhone sau iPad"
        >
          <Share className="w-4 h-4 shrink-0" />
          {!compact && <span>Instalează</span>}
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] p-6 shadow-2xl space-y-4 text-[#1c1917] dark:text-[#f2ede4]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3
                    id="ios-install-title"
                    className="font-[var(--font-display)] text-2xl font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0"
                  >
                    Instalează pe iPhone / iPad
                  </h3>
                  <p className="text-xs text-[#6b655e] dark:text-[#9c9284] mt-1 mb-0">
                    Rulează rapid ca aplicație dedicată, inclusiv offline.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Închide fereastra"
                  className="w-9 h-9 grid place-items-center rounded-lg border border-[#ddd6c8] dark:border-[#38322d] text-[#57514b] dark:text-[#c2b9ac] hover:border-[#8b231a] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="space-y-3 text-sm text-[#3d3128] dark:text-[#d8cfc2] list-decimal list-inside m-0 p-0 leading-relaxed">
                <li>
                  Apasă butonul <strong>Share (Partajare)</strong> din bara Safari.
                </li>
                <li>
                  Derulează meniul și selectează <strong>Add to Home Screen</strong> (Adaugă la
                  ecranul principal).
                </li>
                <li>
                  Confirmă cu <strong>Add</strong> pentru a deschide Scriptorium pe tot ecranul.
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-lg bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] text-sm font-medium hover:bg-[#6d1912] dark:hover:bg-[#992d1f] transition-colors cursor-pointer"
              >
                Am înțeles
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
