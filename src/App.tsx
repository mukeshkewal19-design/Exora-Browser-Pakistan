import { useEffect } from 'react';
import { X } from 'lucide-react';
import { THEME_PRESETS } from './shared/constants.ts';
import { useExoraStore } from './stores/useExoraStore.ts';
import { BrowserShell } from './components/browser/BrowserShell.tsx';
import { SplashScreen } from './components/onboarding/SplashScreen.tsx';
import { WelcomeWizard } from './components/onboarding/WelcomeWizard.tsx';

export default function App() {
  const bootstrap = useExoraStore((s) => s.bootstrap);
  const bootstrapped = useExoraStore((s) => s.bootstrapped);
  const bootstrapError = useExoraStore((s) => s.bootstrapError);
  const settings = useExoraStore((s) => s.settings);
  const themes = useExoraStore((s) => s.themes);
  const toasts = useExoraStore((s) => s.toasts);
  const removeToast = useExoraStore((s) => s.removeToast);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  // Apply theme, dark mode, accent color, font size & reduced motion
  useEffect(() => {
    const root = document.documentElement;
    const activeTheme =
      themes.find((t) => t.id === settings.activeThemeId) ||
      THEME_PRESETS.find((t) => t.id === settings.activeThemeId);

    let isDark = settings.themeMode === 'dark';
    if (settings.themeMode === 'system') {
      isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    } else if (settings.themeMode === 'custom' && activeTheme) {
      isDark = activeTheme.mode === 'dark';
    }

    root.classList.toggle('dark', isDark);
    root.classList.toggle('exora-reduced-motion', Boolean(settings.reducedMotion));

    if (activeTheme) {
      root.style.setProperty('--exora-accent', activeTheme.accentColor);
    }

    const fontMap = { sm: '13px', base: '14px', lg: '16px' };
    root.style.fontSize = fontMap[settings.fontSize] || '14px';
  }, [settings, themes]);

  if (bootstrapError) {
    return (
      <div className="h-screen flex flex-col items-center justify-center p-6 bg-slate-950 text-slate-100">
        <div className="max-w-md w-full rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          <h1 className="font-display text-lg font-bold">Unable to Initialize EXORA</h1>
          <p className="text-xs text-slate-400">{bootstrapError}</p>
          <button
            onClick={() => void bootstrap()}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <SplashScreen />
      {bootstrapped && <BrowserShell />}
      <WelcomeWizard />

      {/* Notification Toasts */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg text-xs"
            >
              <span>{t.message}</span>
              <button
                onClick={() => removeToast(t.id)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
