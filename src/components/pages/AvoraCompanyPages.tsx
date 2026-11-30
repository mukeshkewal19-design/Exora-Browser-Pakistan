import React from 'react';
import {
  Cloud,
  Compass,
  Laptop,
  Network,
  Shield,
  Smartphone,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { AVORA_COMPANY, EXORA_VERSION } from '../../shared/constants.ts';
import { useExoraStore } from '../../stores/useExoraStore.ts';
import { ExoraLogo } from '../brand/ExoraLogo.tsx';

export const CompanyInfoPage: React.FC = () => {
  const openTab = useExoraStore((s) => s.openTab);

  return (
    <div className="max-w-4xl mx-auto p-6 md:p-10 space-y-6">
      <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            Official Parent Company Profile
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">{AVORA_COMPANY.parentCompany}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {AVORA_COMPANY.attribution}
          </p>
        </div>
        <img
          src={AVORA_COMPANY.logoPath}
          alt="Avora Group Logo"
          className="h-20 w-auto object-contain rounded-xl bg-white p-2 border border-slate-200 dark:border-slate-700"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Founder & Chief Executive Officer</div>
          <div className="font-display text-lg font-bold mt-1">{AVORA_COMPANY.founderAndCeo}</div>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Headquarters & Origin</div>
          <div className="font-display text-lg font-bold mt-1">{AVORA_COMPANY.country}</div>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500">Flagship Software</div>
          <div className="font-display text-lg font-bold mt-1">{AVORA_COMPANY.productName}</div>
        </div>
      </div>

      <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Leadership & Engineering Mission
        </h2>
        <p>
          {AVORA_COMPANY.leadership} Avora Group builds independent, privacy-first software engineered
          in Pakistan for global users across desktop and mobile platforms.
        </p>
        <p>
          EXORA represents Avora Group&apos;s cross-platform browser architecture—combining a native
          Windows x64 Chromium desktop runtime, a Kotlin Jetpack Compose Android application, local
          SQLite and encrypted Room persistence, and consent-driven EXORA AI.
        </p>
        <div className="pt-2 flex flex-wrap gap-2">
          <button
            onClick={() => openTab('exora://official')}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            Visit Official EXORA Portal
          </button>
          <button
            onClick={() => openTab('exora://about')}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
          >
            About & Release Info
          </button>
        </div>
      </section>
    </div>
  );
};

export const OfficialPortalPage: React.FC = () => {
  const openTab = useExoraStore((s) => s.openTab);

  const pillars = [
    { name: 'EXORA ORBIT', desc: 'Universal command & action launcher across tabs and history.', url: 'exora://orbit', icon: Compass },
    { name: 'EXORA INTEL', desc: 'Multi-source research environment with grounded AI synthesis.', url: 'exora://intel', icon: Sparkles },
    { name: 'EXORA NEBULA', desc: 'Visual connected-tab graph for workspaces & clusters.', url: 'exora://nebula', icon: Network },
    { name: 'EXORA SHIELD', desc: 'Tracker blocking, HTTPS-first, Safe Browsing & Private Mode.', url: 'exora://shield', icon: Shield },
    { name: 'EXORA MEMORY', desc: 'Unified knowledge library for collections, notes & briefs.', url: 'exora://memory', icon: BookOpen },
    { name: 'EXORA BRIDGE', desc: 'AES-256-GCM encrypted Desktop & Android synchronization.', url: 'exora://bridge', icon: Cloud },
  ];

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-10 space-y-8">
      <header className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <ExoraLogo size={48} />
            <div>
              <h1 className="font-display text-3xl font-bold tracking-tight">EXORA Browser</h1>
              <p className="text-sm text-blue-600 dark:text-blue-400 font-medium">
                {AVORA_COMPANY.tagline}
              </p>
            </div>
          </div>
          <img
            src={AVORA_COMPANY.logoPath}
            alt="Avora Group"
            className="h-14 w-auto object-contain rounded-lg bg-white p-1.5 border border-slate-200 dark:border-slate-700"
          />
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
          {AVORA_COMPANY.attribution} {AVORA_COMPANY.leadership} Engineered for high-clarity desktop
          research and fast thumb-first Android browsing.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Laptop className="w-4 h-4 text-blue-600" />
              EXORA Desktop · Windows 10/11 x64
            </div>
            <p className="text-xs text-slate-500">
              Electron + Chromium WebContentsView isolation, local SQLite, AES-256-GCM Password Vault,
              and NSIS/Portable Windows packaging (v{EXORA_VERSION}).
            </p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Smartphone className="w-4 h-4 text-blue-600" />
              EXORA Mobile · Android Smartphones
            </div>
            <p className="text-xs text-slate-500">
              Kotlin + Jetpack Compose bottom-omnibox browser with Android Chromium WebView, Room
              storage, and AndroidKeyStore hardware-backed security.
            </p>
          </div>
        </div>
      </header>

      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-500">
          Six Exclusive EXORA Experiences
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {pillars.map((p) => (
            <button
              key={p.url}
              onClick={() => openTab(p.url)}
              className="text-left p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 transition-colors space-y-2"
            >
              <p.icon className="w-5 h-5 text-blue-600" />
              <div className="font-display text-sm font-bold">{p.name}</div>
              <p className="text-xs text-slate-500 leading-relaxed">{p.desc}</p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
