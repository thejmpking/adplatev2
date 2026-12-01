import React, { useEffect, useState } from 'react';
import { SafeImage } from '../SafeImage.tsx';
import type { GlobalSettings } from '../../types/index.ts';

interface IdleScreenProps {
  settings: GlobalSettings;
}

export function IdleScreen({ settings }: IdleScreenProps) {
  const [clock, setClock] = useState(() =>
    new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date())
  );

  useEffect(() => {
    const id = setInterval(() => {
      setClock(
        new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date())
      );
    }, 15000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="relative w-full h-full bg-slate-950 text-white overflow-hidden flex flex-col justify-between p-16">
      <SafeImage
        src="/src/assets/images/tv_idle_backdrop_1796106151342.jpg"
        alt="Showroom architectural interior"
        className="absolute inset-0 w-full h-full object-cover opacity-55"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/50" />

      <div className="relative z-10 flex items-start justify-between">
        <div className="space-y-2">
          <p className="text-xl uppercase tracking-[0.22em] text-emerald-400 font-semibold">
            {settings.companyName}
          </p>
          <p className="text-lg text-slate-300 font-mono tabular-nums">{clock}</p>
        </div>

        {settings.logoVisible && settings.companyLogoUrl && (
          <div className="bg-white/95 rounded-2xl p-4 shadow-lg">
            <SafeImage
              src={settings.companyLogoUrl}
              alt={settings.companyName}
              style={{ width: Math.min(settings.logoWidth * 1.2, 220) }}
              className="h-auto object-contain"
            />
          </div>
        )}
      </div>

      <div className="relative z-10 max-w-4xl space-y-6 pb-8">
        <h1 className="text-7xl font-display font-bold tracking-tight leading-[1.05] text-white">
          {settings.idleTitle}
        </h1>
        <p className="text-3xl text-slate-200 font-normal leading-relaxed">
          {settings.idleSubtitle}
        </p>
      </div>
    </div>
  );
}
