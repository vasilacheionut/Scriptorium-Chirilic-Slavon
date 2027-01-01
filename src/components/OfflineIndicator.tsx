import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print border-b border-[#c9a86a]/60 dark:border-[#7c5f2b] bg-[#faf2dc] dark:bg-[#272013] text-[#6b4810] dark:text-[#f0cf8f] px-4 py-2 text-xs sm:text-sm"
    >
      <div className="max-w-[1320px] mx-auto flex items-center justify-center gap-2 text-center">
        <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>
          Mod offline activ — transliterarea, cifrele, ghidul și vocile salvate local funcționează
          normal.
        </span>
      </div>
    </div>
  );
};
