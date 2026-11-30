import React, { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="bg-stone-900 text-amber-200 px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 sticky top-0 z-50">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline mode active — cached menu and recent order data remain available.</span>
    </div>
  );
};

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;
  if (!isInstallable && !isIOS) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          if (isInstallable) {
            void install();
          } else if (isIOS) {
            setShowIOSGuide((v) => !v);
          }
        }}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border border-stone-300 bg-white text-stone-800 hover:bg-stone-50 whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-orange-600" />
        <span>Install PWA</span>
      </button>

      {showIOSGuide && (
        <div className="absolute right-0 mt-2 w-72 p-3 bg-white border border-stone-200 rounded-lg shadow-xl z-50 text-xs text-stone-700">
          <div className="flex items-start justify-between gap-2 mb-1">
            <span className="font-semibold text-stone-900">Install on iOS</span>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              aria-label="Close install instructions"
              className="text-stone-400 hover:text-stone-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p>Tap Safari Share, then select &ldquo;Add to Home Screen&rdquo; for the Worker &amp; Customer PWA.</p>
        </div>
      )}
    </div>
  );
};
