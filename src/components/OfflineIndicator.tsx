import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const onOffline = () => setOffline(true);
    const onOnline = () => setOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      dir="rtl"
      className="pointer-events-none fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 border border-amber-400/50 bg-[#0d1117]/90 px-3.5 py-1.5 text-xs font-semibold text-amber-200"
    >
      <WifiOff className="h-3.5 w-3.5 text-amber-400" />
      <span>حالت آفلاین فعال است</span>
    </div>
  );
}
