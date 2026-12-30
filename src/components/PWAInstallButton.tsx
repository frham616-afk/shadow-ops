import React, { useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { canInstall, isIOS, hasPrompt, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (!canInstall) return null;

  const handleClick = async () => {
    if (hasPrompt) {
      await promptInstall();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="pointer-events-auto flex cursor-pointer items-center gap-1.5 border border-amber-400/60 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-300 hover:bg-amber-500/30 hover:text-white"
        aria-label="نصب بازی روی دستگاه"
      >
        <Download className="h-3.5 w-3.5" />
        <span>نصب بازی</span>
      </button>

      {showIOSGuide && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#090d14]/80 p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-xs border border-white/20 bg-[#111722] p-5 text-right"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-amber-300">نصب در آیفون / آیپد</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="cursor-pointer p-1 text-slate-400 hover:text-white"
                aria-label="بستن"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs leading-6 text-slate-300">
              برای نصب بازی به صورت تمام‌صفحه، در مرورگر Safari دکمه{' '}
              <Share2 className="mx-0.5 inline h-3.5 w-3.5 text-amber-300" />
              <strong className="text-white">Share</strong> را بزنید و سپس گزینه{' '}
              <strong className="text-white">Add to Home Screen</strong> را انتخاب کنید.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full cursor-pointer bg-amber-500 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              متوجه شدم
            </button>
          </div>
        </div>
      )}
    </>
  );
}
