import React from 'react';

export const ViewSkeleton: React.FC = () => {
  return (
    <div
      role="status"
      aria-label="Se încarcă secțiunea..."
      className="space-y-4 sm:space-y-6 animate-pulse"
    >
      <div className="h-28 rounded-xl bg-[var(--bg-paper)] border border-[var(--border-hairline)] p-5 space-y-3">
        <div className="h-6 w-56 max-w-[70%] rounded bg-[var(--bg-paper-muted)]" />
        <div className="h-4 w-96 max-w-[90%] rounded bg-[var(--bg-paper-muted)]" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="h-64 rounded-xl bg-[var(--bg-paper)] border border-[var(--border-hairline)]" />
        <div className="h-64 rounded-xl bg-[var(--bg-paper)] border border-[var(--border-hairline)]" />
      </div>
    </div>
  );
};
