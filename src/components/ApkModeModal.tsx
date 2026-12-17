import { Check, Copy, Download, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const APK_BUILD_COMMANDS = `npm install @capacitor/core @capacitor/android
npm install -D @capacitor/cli
npm run build
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug`;

const APK_SCRIPT_CONTENT = `#!/usr/bin/env bash
set -euo pipefail

# Safe Drive India — Android APK Build Script
npm install @capacitor/core @capacitor/android
npm install -D @capacitor/cli
npm run build
if [ ! -d "android" ]; then
  npx cap add android
fi
npx cap sync android
cd android
./gradlew assembleDebug
echo "APK generated at android/app/build/outputs/apk/debug/app-debug.apk"
`;

interface ApkModeModalProps {
  onClose: () => void;
}

export function ApkModeModal({ onClose }: ApkModeModalProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copied, setCopied] = useState(false);

  const handleDownloadBuildScript = () => {
    const blob = new Blob([APK_SCRIPT_CONTENT], { type: 'text/x-shellscript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'build-safe-drive-india-apk.sh';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(APK_BUILD_COMMANDS);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0B0F17]/88"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apk-modal-title"
    >
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col bg-[#111827] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 id="apk-modal-title" className="font-display text-lg sm:text-xl font-bold text-white">
                Android App &amp; APK Mode
              </h2>
              <p className="text-xs text-slate-400">
                Install fullscreen on Android or compile a standalone APK locally
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close APK mode dialog"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Option 1: Instant Android PWA Install */}
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-xs font-semibold text-emerald-400">
              Option 1 · Instant Mobile Install (WebAPK)
            </div>
            <h3 className="font-display text-base font-bold text-white mt-1">
              Install Fullscreen App on Android / Mobile
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
              {isInstalled
                ? 'Safe Drive India is already running in installed standalone app mode.'
                : isInstallable
                  ? 'Your browser supports one-tap app installation for offline play and fullscreen touch controls.'
                  : isIOS
                    ? 'On iPhone/iPad Safari, tap Share and choose "Add to Home Screen" to launch Safe Drive India fullscreen.'
                    : 'Open this URL in Google Chrome on Android and tap the menu (⋮) → "Install app" to add a fullscreen WebAPK icon to your home screen.'}
            </p>
            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={install}
                className="mt-3 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Install Android App</span>
              </button>
            )}
          </div>

          {/* Option 2: Capacitor APK Source Packaging */}
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-xs font-semibold text-amber-400">
              Option 2 · Standalone .APK Build (Capacitor)
            </div>
            <h3 className="font-display text-base font-bold text-white mt-1">
              Compile Android APK from Code Section
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
              Android packaging files (<span className="font-mono-tabular text-slate-200">capacitor.config.ts</span> and{' '}
              <span className="font-mono-tabular text-slate-200">android-apk/build-apk.sh</span>) are included in the project Code tab. Compiling a binary <span className="font-mono-tabular text-slate-200">.apk</span> requires Android Studio / Gradle on your computer:
            </p>

            <pre className="mt-3 p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] sm:text-xs font-mono-tabular text-emerald-300 overflow-x-auto leading-relaxed">
              {APK_BUILD_COMMANDS}
            </pre>

            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadBuildScript}
                className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download build-apk.sh</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied Commands' : 'Copy Build Commands'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
