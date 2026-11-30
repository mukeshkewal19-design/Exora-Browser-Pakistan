import React, { useState } from 'react';
import {
  Activity,
  Check,
  Database,
  Download,
  RefreshCw,
  Shield,
  Sliders,
  Trash2,
} from 'lucide-react';
import {
  AVORA_COMPANY,
  EXORA_BUILD_CHANNEL,
  EXORA_VERSION,
  SEARCH_ENGINES,
  THEME_PRESETS,
} from '../../shared/constants.ts';
import type {
  CornerRadiusMode,
  CustomThemeConfig,
  DensityMode,
  SearchEngineId,
  TabAppearanceMode,
  ThemeMode,
} from '../../shared/types.ts';
import { useExoraStore } from '../../stores/useExoraStore.ts';
import { ExoraLogo } from '../brand/ExoraLogo.tsx';

const SETTINGS_CATEGORIES = [
  'General',
  'Appearance',
  'Themes',
  'Toolbar',
  'Tabs',
  'Startup',
  'Search engine',
  'Privacy',
  'Security',
  'Passwords',
  'Downloads',
  'Extensions',
  'AI assistant',
  'Workspaces',
  'Performance',
  'Accessibility',
  'Keyboard shortcuts',
  'Language',
  'Notifications',
  'Data management',
  'Import and export',
  'Updates',
  'Advanced settings',
] as const;

type SettingsCategory = (typeof SETTINGS_CATEGORIES)[number];

export const SettingsPage: React.FC = () => {
  const settings = useExoraStore((s) => s.settings);
  const updateSettings = useExoraStore((s) => s.updateSettings);
  const themes = useExoraStore((s) => s.themes);
  const saveCustomTheme = useExoraStore((s) => s.saveCustomTheme);
  const openTab = useExoraStore((s) => s.openTab);
  const setShowWelcomeWizard = useExoraStore((s) => s.setShowWelcomeWizard);
  const importBookmarksHtml = useExoraStore((s) => s.importBookmarksHtml);
  const addToast = useExoraStore((s) => s.addToast);

  const [category, setCategory] = useState<SettingsCategory>('General');
  const [customThemeName, setCustomThemeName] = useState('Custom Studio');
  const [customAccent, setCustomAccent] = useState('#2563eb');
  const [customMode, setCustomMode] = useState<'light' | 'dark'>('light');
  const [clearing, setClearing] = useState(false);

  const handleSaveCustomTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const theme: CustomThemeConfig = {
        id: `custom-${Date.now()}`,
        name: customThemeName.trim() || 'Custom Theme',
        mode: customMode,
        primaryColor: customMode === 'dark' ? '#f8fafc' : '#0f172a',
        accentColor: customAccent,
        backgroundColor: customMode === 'dark' ? '#090d16' : '#f8fafc',
        surfaceColor: customMode === 'dark' ? '#111827' : '#ffffff',
        textColor: customMode === 'dark' ? '#f1f5f9' : '#0f172a',
        borderColor: customMode === 'dark' ? '#1e293b' : '#e2e8f0',
        cornerRadius: settings.cornerRadius,
        density: settings.density,
        tabStyle: settings.tabAppearance,
        fontFamily: 'Plus Jakarta Sans',
        fontSize: settings.fontSize,
        newTabBackdrop: settings.homeBackdrop,
      };
      await saveCustomTheme(theme);
      addToast(`Applied custom theme "${theme.name}".`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to save custom theme.', 'error');
    }
  };

  const handleClearData = async (targets: string[]) => {
    setClearing(true);
    try {
      const res = await fetch('/api/data/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targets }),
      });
      if (!res.ok) throw new Error('Failed to clear selected browser data.');
      addToast('Selected browser data cleared from SQLite.', 'info');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Clear failed.', 'error');
    } finally {
      setClearing(false);
    }
  };

  const handleBackupDb = async () => {
    try {
      const res = await fetch('/api/data/backup', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Backup failed');
      addToast(`Created SQLite backup: ${data.backupName}`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Backup failed.', 'error');
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 md:p-8 flex flex-col md:flex-row gap-6">
      {/* Left Navigation Sidebar */}
      <aside className="w-full md:w-60 shrink-0 space-y-1 max-h-[75vh] overflow-y-auto pr-2">
        <div className="px-3 py-2 flex items-center gap-2 font-display text-sm font-bold">
          <Sliders className="w-4 h-4 text-blue-600" />
          EXORA Settings
        </div>
        {SETTINGS_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              category === cat
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </aside>

      {/* Main Category Content */}
      <main className="flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 min-h-[540px]">
        <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
          <h1 className="font-display text-xl font-bold">{category}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Changes persist immediately to local SQLite storage.
          </p>
        </div>

        {category === 'General' && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">First-launch Welcome Setup</div>
                <div className="text-xs text-slate-500">Re-run the onboarding configuration wizard</div>
              </div>
              <button
                onClick={() => setShowWelcomeWizard(true)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                Launch Wizard
              </button>
            </div>
            <div className="flex items-center justify-between">
              <span>Record browsing history locally</span>
              <input
                type="checkbox"
                checked={settings.recordHistory}
                onChange={(e) => void updateSettings({ recordHistory: e.target.checked })}
                className="accent-blue-600 h-4 w-4"
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">Optional UI Sound Effects</div>
                <div className="text-xs text-slate-500">Gentle Web Audio feedback on tab & sync actions</div>
              </div>
              <input
                type="checkbox"
                checked={settings.soundEffectsEnabled}
                onChange={(e) => void updateSettings({ soundEffectsEnabled: e.target.checked })}
                className="accent-blue-600 h-4 w-4"
              />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <div className="font-medium">EXORA Bridge Cross-Device Sync</div>
                <div className="text-xs text-slate-500">Sync tabs, bookmarks & notes between Windows & Android</div>
              </div>
              <button
                onClick={() => openTab('exora://bridge')}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium"
              >
                Open EXORA Bridge
              </button>
            </div>
          </div>
        )}

        {category === 'Appearance' && (
          <div className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Theme Mode</label>
              <select
                value={settings.themeMode}
                onChange={(e) => void updateSettings({ themeMode: e.target.value as ThemeMode })}
                className="w-full max-w-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System Preference</option>
                <option value="custom">Custom Theme</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Interface Density</label>
              <select
                value={settings.density}
                onChange={(e) => void updateSettings({ density: e.target.value as DensityMode })}
                className="w-full max-w-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              >
                <option value="compact">Compact</option>
                <option value="comfortable">Comfortable</option>
                <option value="spacious">Spacious</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Corner Radius</label>
              <select
                value={settings.cornerRadius}
                onChange={(e) =>
                  void updateSettings({ cornerRadius: e.target.value as CornerRadiusMode })
                }
                className="w-full max-w-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              >
                <option value="sharp">Sharp</option>
                <option value="balanced">Balanced</option>
                <option value="soft">Soft</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                AI Sidebar Position
              </label>
              <select
                value={settings.sidebarPosition}
                onChange={(e) =>
                  void updateSettings({ sidebarPosition: e.target.value as 'left' | 'right' })
                }
                className="w-full max-w-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              >
                <option value="right">Right</option>
                <option value="left">Left</option>
              </select>
            </div>
          </div>
        )}

        {category === 'Themes' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(themes.length ? themes : THEME_PRESETS).map((preset) => (
                <button
                  key={preset.id}
                  onClick={() =>
                    void updateSettings({
                      activeThemeId: preset.id,
                      themeMode: preset.mode,
                      cornerRadius: preset.cornerRadius,
                      density: preset.density,
                      tabAppearance: preset.tabStyle,
                    })
                  }
                  className={`text-left p-4 rounded-xl border ${
                    settings.activeThemeId === preset.id
                      ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span>{preset.name}</span>
                    {settings.activeThemeId === preset.id && (
                      <Check className="w-4 h-4 text-blue-600" />
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-2 text-xs text-slate-500">
                    <span
                      className="w-4 h-4 rounded border border-slate-300"
                      style={{ backgroundColor: preset.accentColor }}
                    />
                    <span className="capitalize">{preset.mode}</span>
                    <span>·</span>
                    <span className="capitalize">{preset.tabStyle} tabs</span>
                  </div>
                </button>
              ))}
            </div>

            <form
              onSubmit={handleSaveCustomTheme}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="text-xs font-semibold">Custom Theme Builder</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  value={customThemeName}
                  onChange={(e) => setCustomThemeName(e.target.value)}
                  placeholder="Theme name"
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
                <select
                  value={customMode}
                  onChange={(e) => setCustomMode(e.target.value as 'light' | 'dark')}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                >
                  <option value="light">Light Base</option>
                  <option value="dark">Dark Base</option>
                </select>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={customAccent}
                    onChange={(e) => setCustomAccent(e.target.value)}
                    className="w-9 h-9 rounded border border-slate-200 dark:border-slate-700"
                  />
                  <button
                    type="submit"
                    className="flex-1 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium"
                  >
                    Create & Apply
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {category === 'Toolbar' && (
          <div className="space-y-3 text-sm">
            {[
              ['showBookmarksBar', 'Show Bookmarks Bar'],
              ['showHomeButton', 'Show Home Button'],
              ['showDownloadsButton', 'Show Downloads Button'],
              ['showExtensionsButton', 'Show Extensions Button'],
              ['showAiButton', 'Show EXORA AI Button'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center justify-between">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings[key as keyof typeof settings])}
                  onChange={(e) => void updateSettings({ [key]: e.target.checked })}
                  className="accent-blue-600 h-4 w-4"
                />
              </label>
            ))}
          </div>
        )}

        {category === 'Tabs' && (
          <div className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                Tab Bar Orientation
              </label>
              <select
                value={settings.tabBarOrientation}
                onChange={(e) =>
                  void updateSettings({
                    tabBarOrientation: e.target.value as 'horizontal' | 'vertical',
                  })
                }
                className="w-full max-w-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              >
                <option value="horizontal">Horizontal Top Strip</option>
                <option value="vertical">Vertical Sidebar</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Tab Appearance</label>
              <select
                value={settings.tabAppearance}
                onChange={(e) =>
                  void updateSettings({ tabAppearance: e.target.value as TabAppearanceMode })
                }
                className="w-full max-w-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              >
                <option value="chrome">Architectural Tabs</option>
                <option value="minimal">Minimal Flat</option>
                <option value="pill">Soft Rounded</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                Auto-sleep inactive tabs (minutes)
              </label>
              <input
                type="number"
                min={5}
                max={240}
                value={settings.autoSleepTabsMinutes}
                onChange={(e) =>
                  void updateSettings({ autoSleepTabsMinutes: Number(e.target.value) || 30 })
                }
                className="w-32 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
              />
            </div>
          </div>
        )}

        {category === 'Startup' && (
          <div className="space-y-4 text-sm">
            <select
              value={settings.startupBehavior}
              onChange={(e) =>
                void updateSettings({
                  startupBehavior: e.target.value as typeof settings.startupBehavior,
                })
              }
              className="w-full max-w-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            >
              <option value="home">Open EXORA Home / New Tab</option>
              <option value="restore_session">Offer Smart Session Recovery on launch</option>
              <option value="custom_pages">Open specific startup URL(s)</option>
            </select>
            {settings.startupBehavior === 'custom_pages' && (
              <input
                value={settings.startupCustomUrls.join(', ')}
                onChange={(e) =>
                  void updateSettings({
                    startupCustomUrls: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                placeholder="https://en.wikipedia.org, exora://notes"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
              />
            )}
          </div>
        )}

        {category === 'Search engine' && (
          <div className="space-y-4 text-sm">
            <select
              value={settings.defaultSearchEngine}
              onChange={(e) =>
                void updateSettings({ defaultSearchEngine: e.target.value as SearchEngineId })
              }
              className="w-full max-w-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            >
              {Object.values(SEARCH_ENGINES).map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.shortcut})
                </option>
              ))}
            </select>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Custom Search URL Template (use {'{query}'})
              </label>
              <input
                value={settings.customSearchUrl}
                onChange={(e) => void updateSettings({ customSearchUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
              />
            </div>
          </div>
        )}

        {(category === 'Privacy' || category === 'Security') && (
          <div className="space-y-4 text-sm">
            <p className="text-xs text-slate-500">
              Manage tracking protection, HTTPS enforcement, cookies, and per-site permissions.
            </p>
            <label className="flex items-center justify-between">
              <span>HTTPS-First navigation</span>
              <input
                type="checkbox"
                checked={settings.httpsFirst}
                onChange={(e) => void updateSettings({ httpsFirst: e.target.checked })}
                className="accent-blue-600 h-4 w-4"
              />
            </label>
            <label className="flex items-center justify-between">
              <span>Phishing & dangerous URL protection</span>
              <input
                type="checkbox"
                checked={settings.phishingProtection}
                onChange={(e) => void updateSettings({ phishingProtection: e.target.checked })}
                className="accent-blue-600 h-4 w-4"
              />
            </label>
            <button
              onClick={() => openTab('exora://privacy')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium"
            >
              <Shield className="w-3.5 h-3.5" />
              Open Privacy & Security Center
            </button>
          </div>
        )}

        {category === 'Passwords' && (
          <div className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Auto-lock Vault after inactivity (minutes)
              </label>
              <input
                type="number"
                min={1}
                max={120}
                value={settings.vaultAutoLockMinutes}
                onChange={(e) =>
                  void updateSettings({ vaultAutoLockMinutes: Number(e.target.value) || 15 })
                }
                className="w-32 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
              />
            </div>
            <button
              onClick={() => openTab('exora://vault')}
              className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium"
            >
              Open Password Vault
            </button>
          </div>
        )}

        {category === 'Downloads' && (
          <div className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Default Windows Download Path
              </label>
              <input
                value={settings.downloadDirectory}
                onChange={(e) => void updateSettings({ downloadDirectory: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
              />
            </div>
            <label className="flex items-center justify-between">
              <span>Ask where to save each file before downloading</span>
              <input
                type="checkbox"
                checked={settings.downloadAskLocation}
                onChange={(e) => void updateSettings({ downloadAskLocation: e.target.checked })}
                className="accent-blue-600 h-4 w-4"
              />
            </label>
          </div>
        )}

        {category === 'Extensions' && (
          <div className="space-y-3 text-sm">
            <p className="text-xs text-slate-500">
              Inspect installed EXORA modules and Manifest V3 extension permissions.
            </p>
            <button
              onClick={() => openTab('exora://extensions')}
              className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium"
            >
              Open Extension Center
            </button>
          </div>
        )}

        {category === 'AI assistant' && (
          <div className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Default AI Model</label>
              <select
                value={settings.aiModel}
                onChange={(e) =>
                  void updateSettings({
                    aiModel: e.target.value as 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite',
                  })
                }
                className="w-full max-w-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
              >
                <option value="gemini-4-hydrogen">gemini-4-hydrogen</option>
                <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite</option>
              </select>
            </div>
            <label className="flex items-center justify-between">
              <span>Save AI conversation transcripts in SQLite</span>
              <input
                type="checkbox"
                checked={settings.aiSaveConversations}
                onChange={(e) => void updateSettings({ aiSaveConversations: e.target.checked })}
                className="accent-blue-600 h-4 w-4"
              />
            </label>
            <div className="pt-2">
              <button
                onClick={async () => {
                  try {
                    const res = await fetch('/api/ai/health', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ model: settings.aiModel }),
                    });
                    const data = await res.json();
                    addToast(
                      res.ok && data.ok ? data.message : data.error || 'Provider unavailable',
                      res.ok && data.ok ? 'success' : 'error'
                    );
                  } catch (err) {
                    addToast(err instanceof Error ? err.message : 'AI health check failed.', 'error');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Activity className="w-3.5 h-3.5 text-blue-600" />
                Test AI Provider Connection
              </button>
            </div>
          </div>
        )}

        {category === 'Workspaces' && (
          <div className="space-y-3 text-sm">
            <p className="text-xs text-slate-500">
              Configure Personal, Study, Work, Research, and custom Focus Environments.
            </p>
            <button
              onClick={() => openTab('exora://workspaces')}
              className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium"
            >
              Open Workspaces Manager
            </button>
          </div>
        )}

        {category === 'Performance' && (
          <div className="space-y-4 text-sm">
            <label className="flex items-center justify-between">
              <span>Enable Battery Saver mode</span>
              <input
                type="checkbox"
                checked={settings.batterySaver}
                onChange={(e) => void updateSettings({ batterySaver: e.target.checked })}
                className="accent-blue-600 h-4 w-4"
              />
            </label>
            <button
              onClick={() => openTab('exora://performance')}
              className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium"
            >
              Open Performance Center
            </button>
          </div>
        )}

        {category === 'Accessibility' && (
          <div className="space-y-4 text-sm">
            <label className="flex items-center justify-between">
              <span>Reduce animations & motion</span>
              <input
                type="checkbox"
                checked={settings.reducedMotion}
                onChange={(e) => void updateSettings({ reducedMotion: e.target.checked })}
                className="accent-blue-600 h-4 w-4"
              />
            </label>
            <label className="flex items-center justify-between">
              <span>High contrast UI borders</span>
              <input
                type="checkbox"
                checked={settings.highContrast}
                onChange={(e) => void updateSettings({ highContrast: e.target.checked })}
                className="accent-blue-600 h-4 w-4"
              />
            </label>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Interface Font Size</label>
              <select
                value={settings.fontSize}
                onChange={(e) =>
                  void updateSettings({ fontSize: e.target.value as 'sm' | 'base' | 'lg' })
                }
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              >
                <option value="sm">Compact (13px)</option>
                <option value="base">Standard (14px)</option>
                <option value="lg">Large (16px)</option>
              </select>
            </div>
          </div>
        )}

        {category === 'Keyboard shortcuts' && (
          <div className="space-y-2 text-xs">
            {Object.entries(settings.keyboardShortcuts).map(([action, combo]) => (
              <div
                key={action}
                className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800"
              >
                <span className="capitalize font-medium">{action.replace(/([A-Z])/g, ' $1')}</span>
                <input
                  value={combo}
                  onChange={(e) =>
                    void updateSettings({
                      keyboardShortcuts: { ...settings.keyboardShortcuts, [action]: e.target.value },
                    })
                  }
                  className="w-36 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-right"
                />
              </div>
            ))}
          </div>
        )}

        {category === 'Language' && (
          <div className="space-y-3 text-sm">
            <select
              value={settings.language}
              onChange={(e) => void updateSettings({ language: e.target.value })}
              className="w-full max-w-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            >
              <option value="en-US">English (United States)</option>
              <option value="en-GB">English (United Kingdom)</option>
              <option value="de-DE">Deutsch</option>
              <option value="fr-FR">Français</option>
              <option value="ja-JP">日本語</option>
            </select>
          </div>
        )}

        {category === 'Notifications' && (
          <div className="space-y-3 text-sm">
            <label className="flex items-center justify-between">
              <span>Show EXORA download & workspace notifications</span>
              <input
                type="checkbox"
                checked={settings.notificationsEnabled}
                onChange={(e) => void updateSettings({ notificationsEnabled: e.target.checked })}
                className="accent-blue-600 h-4 w-4"
              />
            </label>
          </div>
        )}

        {category === 'Data management' && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleBackupDb}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-medium"
              >
                <Database className="w-3.5 h-3.5" />
                Create SQLite Backup
              </button>
              <button
                disabled={clearing}
                onClick={() => void handleClearData(['history', 'cookies', 'downloads'])}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-300 dark:border-red-900 text-red-600 font-medium"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear History, Cookies & Download Records
              </button>
              <button
                disabled={clearing}
                onClick={() => void handleClearData(['ai_conversations'])}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-medium"
              >
                Clear AI Conversations
              </button>
            </div>
          </div>
        )}

        {category === 'Import and export' && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap gap-3">
              <a
                href="/api/data/export"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700"
              >
                <Download className="w-3.5 h-3.5" />
                Export All Settings, Bookmarks & Notes (JSON)
              </a>
              <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-medium cursor-pointer">
                Import Bookmarks HTML
                <input
                  type="file"
                  accept=".html,.htm"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const c = await importBookmarksHtml(await file.text());
                      addToast(`Imported ${c} bookmark(s).`, 'success');
                    } catch (err) {
                      addToast(err instanceof Error ? err.message : 'Bookmark import failed.', 'error');
                    }
                  }}
                />
              </label>
            </div>
          </div>
        )}

        {category === 'Updates' && (
          <div className="space-y-3 text-sm">
            <p className="text-xs text-slate-500">
              Current version: <span className="font-mono">{EXORA_VERSION}</span> ({EXORA_BUILD_CHANNEL})
            </p>
            <button
              onClick={() => openTab('exora://updates')}
              className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium"
            >
              Open Update Center
            </button>
          </div>
        )}

        {category === 'Advanced settings' && (
          <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300">
            <p>
              EXORA uses Electron <code className="font-mono">WebContentsView</code> isolation with{' '}
              <code className="font-mono">contextIsolation: true</code> and{' '}
              <code className="font-mono">nodeIntegration: false</code> for Chromium desktop builds,
              paired with SSRF-protected server-side extraction in web preview mode.
            </p>
            <button
              onClick={() => openTab('exora://about')}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-medium"
            >
              View Architecture & Credits
            </button>
          </div>
        )}
      </main>
    </div>
  );
};

export const AboutAndUpdatesPage: React.FC<{ mode: 'about' | 'updates' }> = ({ mode }) => {
  const addToast = useExoraStore((s) => s.addToast);
  const openTab = useExoraStore((s) => s.openTab);
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [manifestData, setManifestData] = useState<{
    version?: string;
    channel?: string;
    releaseDate?: string;
    highlights?: string[];
    targets?: {
      windows?: { artifactPattern?: string; architecture?: string };
      android?: { packageId?: string; minSdk?: number; targetSdk?: number };
    };
  } | null>(null);

  const checkUpdates = async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/system/updates');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update check failed');
      setManifestData(data.manifest || null);
      setStatusMessage(
        data.upToDate
          ? `EXORA ${data.installedVersion} is up to date (${data.manifest?.channel || 'stable'} release).`
          : `New release ${data.latestVersion} available (installed ${data.installedVersion}).`
      );
      addToast('Release manifest verified.', 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach update service.';
      setStatusMessage(msg);
      addToast(msg, 'error');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex items-center gap-4">
          <ExoraLogo size={52} />
          <div>
            <h1 className="font-display text-2xl font-bold">
              {mode === 'updates' ? 'EXORA Update Center' : 'About EXORA'}
            </h1>
            <p className="text-sm text-slate-500">
              {AVORA_COMPANY.tagline} · Version {EXORA_VERSION}
            </p>
          </div>
        </div>
        <img
          src={AVORA_COMPANY.logoPath}
          alt="Avora Group"
          className="h-14 w-auto object-contain rounded-lg bg-white p-1.5 border border-slate-200 dark:border-slate-700"
        />
      </div>

      {/* Avora Group Company Attribution */}
      <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 text-sm">
        <div className="font-display text-base font-semibold">{AVORA_COMPANY.attribution}</div>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {AVORA_COMPANY.leadership} Built for Windows 10/11 x64 Desktop (Electron + Chromium WebContentsView)
          and Android Mobile (Kotlin + Jetpack Compose + Room + Keystore).
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            onClick={() => openTab('exora://company')}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Avora Group Company Profile
          </button>
          <button
            onClick={() => openTab('exora://official')}
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            Official EXORA Website
          </button>
        </div>
      </section>

      <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 text-sm">
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60">
            <div className="text-slate-500">Application Version</div>
            <div className="font-mono font-semibold mt-0.5">{EXORA_VERSION}</div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60">
            <div className="text-slate-500">Runtime Target</div>
            <div className="font-mono font-semibold mt-0.5">{EXORA_BUILD_CHANNEL}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => void checkUpdates()}
            disabled={checking}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            Check for Updates
          </button>
          {statusMessage && <span className="text-xs text-slate-600 dark:text-slate-300">{statusMessage}</span>}
        </div>

        {manifestData && (
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2 text-xs">
            <div className="font-semibold">
              Release Channel: {manifestData.channel || 'stable'} · Version {manifestData.version || EXORA_VERSION}
            </div>
            {manifestData.targets?.windows?.artifactPattern && (
              <div className="font-mono text-slate-500">
                Windows x64: {manifestData.targets.windows.artifactPattern}
              </div>
            )}
            {manifestData.targets?.android?.packageId && (
              <div className="font-mono text-slate-500">
                Android Package: {manifestData.targets.android.packageId} (API {manifestData.targets.android.minSdk}–
                {manifestData.targets.android.targetSdk})
              </div>
            )}
            {manifestData.highlights && manifestData.highlights.length > 0 && (
              <ul className="list-disc pl-4 text-slate-600 dark:text-slate-300 space-y-0.5 pt-1">
                {manifestData.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
          Product Credits & Platform Architecture
        </h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>Parent Company: Avora Group (Pakistan) · Founder & CEO: Mukesh Heerani.</li>
          <li>Exclusive Experiences: EXORA ORBIT, INTEL, NEBULA, SHIELD, MEMORY & BRIDGE.</li>
          <li>Desktop Engine: Electron + Chromium WebContentsView, React, TypeScript, SQLite.</li>
          <li>Android Engine: Kotlin, Jetpack Compose, Chromium WebView, Room, AndroidKeyStore.</li>
          <li>AI Engine: Consent-based EXORA AI with webpage, PDF, translation, and multi-tab intelligence.</li>
        </ul>
      </section>

      <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
          Privacy Policy & Security Transparency
        </h2>
        <p>
          EXORA stores bookmarks, browsing history, workspaces, notes, collections, and encrypted
          credentials locally in SQLite without requiring a cloud account. EXORA Bridge sync uses
          AES-256-GCM authenticated encryption, and EXORA AI transmits page context only when explicitly
          initiated by you.
        </p>
      </section>
    </div>
  );
};
