import React from 'react';
import type { BrowserTab } from '../../shared/types.ts';
import { AiPanel } from '../ai/AiPanel.tsx';
import { CompanyInfoPage, OfficialPortalPage } from '../pages/AvoraCompanyPages.tsx';
import { BookmarksPage, HistoryPage } from '../pages/BookmarksAndHistoryPage.tsx';
import { DownloadsPage, ExtensionsPage } from '../pages/DownloadsAndExtensionsPage.tsx';
import {
  BridgePage,
  IntelPage,
  MemoryPage,
  NebulaPage,
  OrbitPage,
} from '../pages/ExoraExclusivePages.tsx';
import { HomePage } from '../pages/HomePage.tsx';
import { CollectionsPage, NotesPage, PerformancePage } from '../pages/ProductivityPages.tsx';
import { AboutAndUpdatesPage, SettingsPage } from '../pages/SettingsAndAboutPage.tsx';
import { PasswordVaultPage, PrivacyCenterPage } from '../pages/VaultAndPrivacyPage.tsx';
import { WorkspacesPage } from '../pages/WorkspacesPage.tsx';
import { WebViewport } from './WebViewport.tsx';

export const ViewportRouter: React.FC<{ tab: BrowserTab | undefined }> = ({ tab }) => {
  if (!tab) return null;
  const u = tab.url;
  if (u === 'exora://home') return <HomePage tabId={tab.id} />;
  if (u === 'exora://orbit') return <OrbitPage />;
  if (u === 'exora://intel') return <IntelPage />;
  if (u === 'exora://nebula') return <NebulaPage />;
  if (u === 'exora://shield' || u === 'exora://privacy') return <PrivacyCenterPage />;
  if (u === 'exora://memory') return <MemoryPage />;
  if (u === 'exora://bridge') return <BridgePage />;
  if (u === 'exora://ai') return <AiPanel fullPage />;
  if (u === 'exora://workspaces') return <WorkspacesPage />;
  if (u === 'exora://bookmarks') return <BookmarksPage />;
  if (u === 'exora://history') return <HistoryPage />;
  if (u === 'exora://downloads') return <DownloadsPage />;
  if (u === 'exora://vault') return <PasswordVaultPage />;
  if (u === 'exora://extensions') return <ExtensionsPage />;
  if (u === 'exora://performance') return <PerformancePage />;
  if (u === 'exora://collections') return <CollectionsPage />;
  if (u === 'exora://notes') return <NotesPage />;
  if (u === 'exora://settings') return <SettingsPage />;
  if (u === 'exora://updates') return <AboutAndUpdatesPage mode="updates" />;
  if (u === 'exora://company') return <CompanyInfoPage />;
  if (u === 'exora://official') return <OfficialPortalPage />;
  if (u === 'exora://about') return <AboutAndUpdatesPage mode="about" />;
  return <WebViewport tabId={tab.id} />;
};
