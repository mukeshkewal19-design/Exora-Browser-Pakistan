import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { ExoraLogo } from '../brand/ExoraLogo.tsx';
import { useExoraStore } from '../../stores/useExoraStore.ts';

export const SplashScreen: React.FC = () => {
  const showSplash = useExoraStore((s) => s.showSplash);
  const bootstrapped = useExoraStore((s) => s.bootstrapped);
  const reducedMotion = useExoraStore((s) => s.settings.reducedMotion);
  const dismissSplash = useExoraStore((s) => s.dismissSplash);

  useEffect(() => {
    if (!showSplash || !bootstrapped) return;
    const timer = setTimeout(() => dismissSplash(), reducedMotion ? 150 : 750);
    return () => clearTimeout(timer);
  }, [showSplash, bootstrapped, reducedMotion, dismissSplash]);

  if (!showSplash) return null;

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: bootstrapped ? 0 : 1 }}
      transition={{ duration: reducedMotion ? 0.05 : 0.35, delay: reducedMotion ? 0 : 0.4 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 text-slate-100 select-none"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: reducedMotion ? 0.05 : 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center gap-4"
      >
        <ExoraLogo size={68} />
        <div className="text-center">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">EXORA</h1>
          <p className="mt-1 text-sm text-slate-400">The Browser Beyond Browsing.</p>
        </div>
      </motion.div>
    </motion.div>
  );
};
