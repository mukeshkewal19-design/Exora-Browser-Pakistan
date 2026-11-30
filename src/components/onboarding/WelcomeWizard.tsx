import React, { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Globe, Shield, Sparkles, Upload, X } from 'lucide-react';
import { AVORA_COMPANY, SEARCH_ENGINES, THEME_PRESETS } from '../../shared/constants.ts';
import type { SearchEngineId, TrackingProtectionLevel } from '../../shared/types.ts';
import { useExoraStore } from '../../stores/useExoraStore.ts';
import { ExoraLogo } from '../brand/ExoraLogo.tsx';

const STEPS = [
  'Welcome',
  'Appearance',
  'Search Engine',
  'Import Bookmarks',
  'Privacy',
  'EXORA AI',
  'Windows Default',
  'Ready',
];

export const WelcomeWizard: React.FC = () => {
  const show = useExoraStore((s) => s.showWelcomeWizard);
  const settings = useExoraStore((s) => s.settings);
  const updateSettings = useExoraStore((s) => s.updateSettings);
  const setShowWelcomeWizard = useExoraStore((s) => s.setShowWelcomeWizard);
  const importBookmarksHtml = useExoraStore((s) => s.importBookmarksHtml);
  const addToast = useExoraStore((s) => s.addToast);

  const [step, setStep] = useState(0);
  const [importCount, setImportCount] = useState<number | null>(null);
  const [importing, setImporting] = useState(false);

  if (!show) return null;

  const finishSetup = async () => {
    await updateSettings({ onboardingCompleted: true });
    setShowWelcomeWizard(false);
    addToast('EXORA workspace configured and saved locally.', 'success');
  };

  const handleBookmarkFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const count = await importBookmarksHtml(text);
      setImportCount(count);
      addToast(`Imported ${count} bookmark(s).`, 'success');
    } catch {
      addToast('Could not parse HTML bookmark file.', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-6">
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <ExoraLogo size={28} />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                EXORA Setup
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Step {step + 1} of {STEPS.length} · {STEPS[step]}
              </p>
            </div>
          </div>
          <button
            onClick={finishSetup}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Skip setup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress bar */}
        <div className="h-1 bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full bg-blue-600 transition-all duration-200"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>

        {/* Body */}
        <div className="p-6 min-h-[320px] flex flex-col justify-between">
          {step === 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
                    Welcome to EXORA
                  </h3>
                  <p className="text-xs text-blue-600 dark:text-blue-400 font-medium mt-0.5">
                    {AVORA_COMPANY.tagline}
                  </p>
                </div>
                <img
                  src={AVORA_COMPANY.logoPath}
                  alt="Avora Group"
                  className="h-12 w-auto object-contain rounded-lg bg-white p-1 border border-slate-200 dark:border-slate-700 shrink-0"
                />
              </div>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                EXORA is built around local-first SQLite storage, workspace focus environments, strict
                site permission boundaries, and an optional Gemini-powered research assistant. No cloud
                account is required.
              </p>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-600 dark:text-slate-300">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {AVORA_COMPANY.attribution}
                </div>
                <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                  {AVORA_COMPANY.leadership}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                  <Shield className="w-4 h-4 text-blue-600 mb-2" />
                  <div className="text-sm font-medium">EXORA SHIELD</div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Encrypted vault, Private Browsing, HTTPS-first, and tracker blocking.
                  </p>
                </div>
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                  <Globe className="w-4 h-4 text-blue-600 mb-2" />
                  <div className="text-sm font-medium">NEBULA & Workspaces</div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Separate Personal, Study, Work, and Research tab sessions.
                  </p>
                </div>
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                  <Sparkles className="w-4 h-4 text-blue-600 mb-2" />
                  <div className="text-sm font-medium">EXORA AI & INTEL</div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Consent-based webpage, PDF, translation, and multi-tab analysis.
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <h3 className="font-display text-xl font-semibold">Choose your visual theme</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                You can customize accent colors, corner radius, and density later in Settings.
              </p>
              <div className="grid grid-cols-2 gap-3">
                {THEME_PRESETS.map((preset) => {
                  const selected = settings.activeThemeId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      onClick={() =>
                        updateSettings({
                          activeThemeId: preset.id,
                          themeMode: preset.mode,
                          cornerRadius: preset.cornerRadius,
                          density: preset.density,
                          tabAppearance: preset.tabStyle,
                        })
                      }
                      className={`text-left p-4 rounded-lg border transition-colors ${
                        selected
                          ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">{preset.name}</span>
                        {selected && <Check className="w-4 h-4 text-blue-600" />}
                      </div>
                      <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-slate-300 dark:border-slate-700"
                          style={{ backgroundColor: preset.backgroundColor }}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-sm"
                          style={{ backgroundColor: preset.accentColor }}
                        />
                        <span className="capitalize">{preset.mode}</span>
                        <span>·</span>
                        <span className="capitalize">{preset.density}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h3 className="font-display text-xl font-semibold">Select default search engine</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Use shortcuts like <code className="font-mono text-xs">@g</code>,{' '}
                <code className="font-mono text-xs">@ddg</code>, or{' '}
                <code className="font-mono text-xs">@brave</code> in the address bar anytime.
              </p>
              <div className="space-y-2">
                {Object.values(SEARCH_ENGINES).map((eng) => {
                  const selected = settings.defaultSearchEngine === eng.id;
                  return (
                    <button
                      key={eng.id}
                      onClick={() => updateSettings({ defaultSearchEngine: eng.id as SearchEngineId })}
                      className={`w-full flex items-center justify-between px-4 py-3 rounded-lg border text-sm transition-colors ${
                        selected
                          ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-medium">{eng.name}</span>
                        <span className="font-mono text-xs text-slate-500">{eng.shortcut}</span>
                      </div>
                      {selected && <Check className="w-4 h-4 text-blue-600" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h3 className="font-display text-xl font-semibold">Import bookmarks</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Import a standard HTML bookmarks file exported from Chrome, Edge, Firefox, or Brave.
                EXORA never reads other browsers' databases without your explicit file selection.
              </p>
              <label className="flex flex-col items-center justify-center p-8 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 cursor-pointer transition-colors bg-slate-50 dark:bg-slate-950/40">
                <Upload className="w-6 h-6 text-slate-400 mb-2" />
                <span className="text-sm font-medium">
                  {importing ? 'Importing bookmarks...' : 'Select bookmarks.html file'}
                </span>
                <span className="text-xs text-slate-500 mt-1">Netscape Bookmark HTML format</span>
                <input
                  type="file"
                  accept=".html,.htm"
                  onChange={handleBookmarkFile}
                  className="hidden"
                />
              </label>
              {importCount !== null && (
                <p className="text-sm text-emerald-600 dark:text-emerald-400">
                  Successfully imported {importCount} bookmark(s) into SQLite.
                </p>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h3 className="font-display text-xl font-semibold">Privacy protection defaults</h3>
              <div className="space-y-2.5">
                {(['standard', 'strict', 'custom'] as TrackingProtectionLevel[]).map((level) => (
                  <button
                    key={level}
                    onClick={() => updateSettings({ trackingProtection: level })}
                    className={`w-full text-left px-4 py-3 rounded-lg border transition-colors ${
                      settings.trackingProtection === level
                        ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium capitalize">{level} Protection</span>
                      {settings.trackingProtection === level && (
                        <Check className="w-4 h-4 text-blue-600" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {level === 'standard' && 'Blocks known ad networks and fingerprinting beacons.'}
                      {level === 'strict' &&
                        'Blocks third-party trackers, enforces HTTPS-first, and isolates third-party cookies.'}
                      {level === 'custom' && 'Configure per-site exceptions and permissions manually.'}
                    </p>
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between pt-2 text-sm">
                <span>Prefer HTTPS upgrades for HTTP links</span>
                <input
                  type="checkbox"
                  checked={settings.httpsFirst}
                  onChange={(e) => updateSettings({ httpsFirst: e.target.checked })}
                  className="h-4 w-4 accent-blue-600"
                />
              </label>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h3 className="font-display text-xl font-semibold">EXORA AI privacy & model</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                AI requests route exclusively through EXORA's backend service. Browsing history is never
                transmitted automatically.
              </p>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Default context mode
                  </label>
                  <select
                    value={settings.aiDefaultContextMode}
                    onChange={(e) =>
                      updateSettings({
                        aiDefaultContextMode: e.target.value as typeof settings.aiDefaultContextMode,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="current_page">Current active page (when AI panel is triggered)</option>
                    <option value="none">No page context by default (manual chat only)</option>
                    <option value="selected_text">Selected text only</option>
                  </select>
                </div>
                <label className="flex items-center justify-between text-sm">
                  <span>Save AI conversations locally in SQLite</span>
                  <input
                    type="checkbox"
                    checked={settings.aiSaveConversations}
                    onChange={(e) => updateSettings({ aiSaveConversations: e.target.checked })}
                    className="h-4 w-4 accent-blue-600"
                  />
                </label>
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-4">
              <h3 className="font-display text-xl font-semibold">Default browser on Windows</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                When running the packaged Windows desktop build (<code className="font-mono text-xs">EXORA Setup.exe</code>),
                you can register EXORA for <code className="font-mono text-xs">http</code>,{' '}
                <code className="font-mono text-xs">https</code>, and <code className="font-mono text-xs">.html/.pdf</code>{' '}
                links under Windows Settings → Apps → Default apps → EXORA.
              </p>
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
                <div>1. Open Windows Settings (Win + I) and navigate to Apps → Default apps.</div>
                <div>2. Search for EXORA in the application list.</div>
                <div>3. Click "Set default" for web links and HTML documents.</div>
              </div>
            </div>
          )}

          {step === 7 && (
            <div className="space-y-4">
              <h3 className="font-display text-2xl font-semibold">EXORA is ready</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Your preferences are stored in your local SQLite database. Press{' '}
                <kbd className="px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 font-mono text-xs">
                  Ctrl+Shift+P
                </kbd>{' '}
                anytime to launch EXORA Command Center, or{' '}
                <kbd className="px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 font-mono text-xs">
                  Ctrl+Shift+A
                </kbd>{' '}
                for EXORA AI.
              </p>
            </div>
          )}

          {/* Footer controls */}
          <div className="flex items-center justify-between pt-6 mt-6 border-t border-slate-200 dark:border-slate-800">
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>
            <div className="flex items-center gap-2">
              {step < STEPS.length - 1 ? (
                <>
                  <button
                    onClick={finishSetup}
                    className="px-3 py-2 rounded-lg text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    Skip setup
                  </button>
                  <button
                    onClick={() => setStep((s) => s + 1)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                  >
                    Continue
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <button
                  onClick={finishSetup}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                >
                  Start Browsing
                  <Check className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
