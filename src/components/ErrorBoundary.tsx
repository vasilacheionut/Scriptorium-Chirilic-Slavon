import React from 'react';
import { RotateCcw, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'A apărut o eroare neașteptată în aplicație.'
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[Scriptorium] Eroare interfață:', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('scriptorium_')) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => localStorage.removeItem(key));
    } catch {
      // Ignore storage access errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f2eb] dark:bg-[#11100f] text-[#1c1917] dark:text-[#f2ede4] p-6">
        <div className="max-w-md w-full bg-[#fcfbf7] dark:bg-[#191715] border border-[#ddd6c8] dark:border-[#2e2a26] rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm text-center">
          <div
            className="w-14 h-14 mx-auto rounded-xl bg-gradient-to-br from-[#8b231a] to-[#59140e] text-[#f9e8c9] border-2 border-[#c89a4b] grid place-items-center text-3xl font-bold"
            aria-hidden="true"
          >
            Ѫ
          </div>
          <div className="space-y-2">
            <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-semibold text-[#8b231a] dark:text-[#e26d5c] m-0">
              A apărut o eroare la afișare
            </h1>
            <p className="text-sm text-[#57514b] dark:text-[#c2b9ac] m-0 leading-relaxed">
              Scriptorium a întâmpinat o problemă neașteptată. Poți reîncărca pagina sau reseta
              datele salvate local.
            </p>
            {this.state.message && (
              <p className="text-xs font-[var(--font-mono)] text-[#6b655e] dark:text-[#9c9284] bg-[#f5f2eb] dark:bg-[#141210] border border-[#e3dccb] dark:border-[#2e2a26] rounded-lg px-3 py-2 break-words m-0">
                {this.state.message}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#8b231a] dark:bg-[#b33929] text-[#fcfbf7] text-sm font-medium hover:bg-[#6d1912] cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reîncarcă</span>
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-[#ddd6c8] dark:border-[#38322d] bg-[#f9f6ef] dark:bg-[#221f1c] text-[#1c1917] dark:text-[#f2ede4] text-sm font-medium hover:border-[#8b231a] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Resetează datele</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
