import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Cloud,
  Compass,
  Download,
  History,
  Home,
  KeyRound,
  Layers,
  Lock,
  Menu,
  Network,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useExoraStore } from '../../stores/useExoraStore.ts';
import { AiPanel } from '../ai/AiPanel.tsx';
import { ExoraLogo } from '../brand/ExoraLogo.tsx';
import {
  CommandCenterModal,
  SessionRecoveryModal,
  UniversalSavePopover,
  WebsiteIntelligencePopover,
} from '../overlays/BrowserOverlays.tsx';
import { ViewportRouter } from './ViewportRouter.tsx';

export const MobileBrowserShell: React.FC = () => {
  const tabs = useExoraStore((s) => s.tabs);
  const activeTabId = useExoraStore((s) => s.activeTabId);
  const activeWorkspaceId = useExoraStore((s) => s.activeWorkspaceId);
  const openTab = useExoraStore((s) => s.openTab);
  const activateTab = useExoraStore((s) => s.activateTab);
  const closeTab = useExoraStore((s) => s.closeTab);
  const navigateTab = useExoraStore((s) => s.navigateTab);
  const goBack = useExoraStore((s) => s.goBack);
  const goForward = useExoraStore((s) => s.goForward);
  const reloadTab = useExoraStore((s) => s.reloadTab);
  const aiPanelOpen = useExoraStore((s) => s.aiPanelOpen);
  const setAiPanelOpen = useExoraStore((s) => s.setAiPanelOpen);
  const setWebsiteInfoOpen = useExoraStore((s) => s.setWebsiteInfoOpen);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const wsTabs = tabs.filter((t) => t.workspaceId === activeWorkspaceId);

  const [address, setAddress] = useState(activeTab?.url || 'exora://home');
  const [addressEditing, setAddressEditing] = useState(false);
  const [tabGridOpen, setTabGridOpen] = useState(false);
  const [menuSheetOpen, setMenuSheetOpen] = useState(false);

  useEffect(() => {
    if (activeTab && !addressEditing) {
      setAddress(activeTab.url);
    }
  }, [activeTab, addressEditing]);

  const handleNavigate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTab) return;
    setAddressEditing(false);
    void navigateTab(activeTab.id, address, 'typed');
  };

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Compact Top Mobile Header */}
      <header className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => setWebsiteInfoOpen(true)}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0"
            aria-label="Site Security"
          >
            {activeTab?.isPrivate ? (
              <Lock className="w-3.5 h-3.5 text-slate-900 dark:text-slate-100" />
            ) : activeTab?.securityState === 'https' ? (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            ) : activeTab?.securityState === 'http' || activeTab?.securityState === 'warning' ? (
              <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
            ) : (
              <ExoraLogo size={14} />
            )}
          </button>
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">
              {activeTab?.isPrivate ? 'Private · ' : ''}
              {activeTab?.title || 'EXORA'}
            </div>
            <div className="text-[10px] font-mono text-slate-400 truncate">{activeTab?.url}</div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => activeTab && void reloadTab(activeTab.id)}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Reload"
          >
            <RefreshCw className={`w-4 h-4 ${activeTab?.loading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
          <button
            onClick={() => setAiPanelOpen(!aiPanelOpen)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium ${
              aiPanelOpen
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI
          </button>
        </div>
      </header>

      {/* Main Viewport */}
      <main className="flex-1 min-h-0 overflow-y-auto relative">
        <ViewportRouter tab={activeTab} />
      </main>

      {/* Mobile AI Bottom Sheet */}
      {aiPanelOpen && (
        <div className="fixed inset-0 z-40 bg-slate-950/50 flex flex-col justify-end">
          <div className="h-[82vh] w-full rounded-t-2xl overflow-hidden bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-2xl">
            <AiPanel fullPage />
            <button
              onClick={() => setAiPanelOpen(false)}
              className="fixed top-[19vh] right-4 z-50 p-2 rounded-full bg-slate-900 text-white shadow"
              aria-label="Close AI"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Tab Switcher Sheet */}
      {tabGridOpen && (
        <div className="fixed inset-0 z-40 bg-slate-950/95 text-slate-100 flex flex-col p-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <span className="font-display text-base font-bold">Open Tabs ({wsTabs.length})</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  openTab('exora://home', { isPrivate: true });
                  setTabGridOpen(false);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-medium"
              >
                <Lock className="w-3.5 h-3.5" />
                Private
              </button>
              <button
                onClick={() => {
                  openTab('exora://home');
                  setTabGridOpen(false);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                New Tab
              </button>
              <button onClick={() => setTabGridOpen(false)} className="p-1.5 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto grid grid-cols-2 gap-3 pt-4 content-start">
            {wsTabs.map((t) => (
              <div
                key={t.id}
                onClick={() => {
                  activateTab(t.id);
                  setTabGridOpen(false);
                }}
                className={`p-3 rounded-xl border cursor-pointer space-y-2 ${
                  t.id === activeTab?.id
                    ? 'border-blue-500 bg-slate-900'
                    : 'border-slate-800 bg-slate-900/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold truncate">
                    {t.isPrivate ? '[Private] ' : ''}
                    {t.title}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(t.id);
                    }}
                    className="p-0.5 text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-[10px] font-mono text-slate-400 truncate">{t.url}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mobile Navigation & Feature Menu Sheet */}
      {menuSheetOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 flex flex-col justify-end"
          onClick={() => setMenuSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="rounded-t-2xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-5 space-y-4 max-h-[78vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold">EXORA Mobile Menu</span>
              <button onClick={() => setMenuSheetOpen(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              {[
                { label: 'ORBIT', url: 'exora://orbit', icon: Compass },
                { label: 'INTEL', url: 'exora://intel', icon: Sparkles },
                { label: 'NEBULA', url: 'exora://nebula', icon: Network },
                { label: 'SHIELD', url: 'exora://shield', icon: Shield },
                { label: 'MEMORY', url: 'exora://memory', icon: BookOpen },
                { label: 'BRIDGE', url: 'exora://bridge', icon: Cloud },
                { label: 'Bookmarks', url: 'exora://bookmarks', icon: Bookmark },
                { label: 'History', url: 'exora://history', icon: History },
                { label: 'Downloads', url: 'exora://downloads', icon: Download },
                { label: 'Vault', url: 'exora://vault', icon: KeyRound },
                { label: 'Workspaces', url: 'exora://workspaces', icon: Layers },
                { label: 'Settings', url: 'exora://settings', icon: Settings },
              ].map((item) => (
                <button
                  key={item.url}
                  onClick={() => {
                    openTab(item.url);
                    setMenuSheetOpen(false);
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60"
                >
                  <item.icon className="w-4 h-4 text-blue-600" />
                  <span className="font-medium">{item.label}</span>
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <button
                onClick={() => {
                  openTab('exora://company');
                  setMenuSheetOpen(false);
                }}
                className="text-blue-600 font-medium"
              >
                Avora Group
              </button>
              <button
                onClick={() => {
                  openTab('exora://official');
                  setMenuSheetOpen(false);
                }}
                className="text-blue-600 font-medium"
              >
                Official Portal
              </button>
              <button
                onClick={() => {
                  openTab('exora://about');
                  setMenuSheetOpen(false);
                }}
                className="text-slate-500"
              >
                About EXORA
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Thumb-First Bottom Navigation & Omnibox */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-2 space-y-1.5 shrink-0">
        <form onSubmit={handleNavigate} className="flex items-center gap-2">
          <input
            value={address}
            onFocus={(e) => {
              setAddressEditing(true);
              e.currentTarget.select();
            }}
            onBlur={() => setAddressEditing(false)}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Search or enter website URL..."
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 text-xs font-mono focus:outline-none focus:border-blue-500"
          />
        </form>
        <div className="flex items-center justify-around">
          <button
            onClick={() => activeTab && goBack(activeTab.id)}
            disabled={!activeTab || activeTab.historyIndex <= 0}
            className="p-2 text-slate-600 dark:text-slate-300 disabled:opacity-30"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => activeTab && goForward(activeTab.id)}
            disabled={!activeTab || activeTab.historyIndex >= activeTab.historyStack.length - 1}
            className="p-2 text-slate-600 dark:text-slate-300 disabled:opacity-30"
            aria-label="Forward"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <button
            onClick={() => activeTab && void navigateTab(activeTab.id, 'exora://home')}
            className="p-2 text-slate-600 dark:text-slate-300"
            aria-label="Home"
          >
            <Home className="w-5 h-5" />
          </button>
          <button
            onClick={() => setTabGridOpen(true)}
            className="px-2.5 py-1 rounded-md border-2 border-slate-600 dark:border-slate-300 text-xs font-bold tabular-nums"
            aria-label="Tabs"
          >
            {wsTabs.length}
          </button>
          <button
            onClick={() => setMenuSheetOpen(true)}
            className="p-2 text-slate-600 dark:text-slate-300"
            aria-label="Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </footer>

      <CommandCenterModal />
      <WebsiteIntelligencePopover />
      <UniversalSavePopover />
      <SessionRecoveryModal />
    </div>
  );
};
