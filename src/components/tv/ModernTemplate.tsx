import React, { useState } from 'react';
import { SafeImage } from '../SafeImage.tsx';
import type { Advertisement, GlobalSettings } from '../../types/index.ts';
import {
  calculateDiscountPercent,
  formatPrice,
  getFeatureIcon,
  isLightHex,
} from '../../utils/adHelpers.ts';

interface TemplateProps {
  ad: Advertisement;
  settings: GlobalSettings;
  interactive?: boolean;
}

export function ModernTemplate({ ad, settings, interactive = false }: TemplateProps) {
  const [selectedColorIdx, setSelectedColorIdx] = useState<number>(0);

  const isLightBg = isLightHex(ad.backgroundColor || '#0F172A');
  const textPrimary = isLightBg ? 'text-slate-900' : 'text-white';
  const textMuted = isLightBg ? 'text-slate-600' : 'text-slate-300';
  const cardBg = isLightBg
    ? 'bg-white/85 border-slate-200/80'
    : 'bg-slate-900/75 border-white/12';

  const activeColor = ad.colors?.[selectedColorIdx];
  const displayImage = activeColor?.colorImageUrl || ad.productImageUrl;
  const visibleFeatures = (ad.features || []).slice(0, 4);

  const regularFormatted = formatPrice(ad.regularPrice, ad.currency);
  const offerFormatted = formatPrice(ad.offerPrice, ad.currency);
  const discountPct = calculateDiscountPercent(ad.regularPrice, ad.offerPrice);
  const hasPricing = Boolean(regularFormatted || offerFormatted);

  const imageOnRight = ad.imagePosition === 'right';

  return (
    <div
      style={{ backgroundColor: ad.backgroundColor || '#0F172A' }}
      className={`relative w-full h-full overflow-hidden flex flex-col justify-between px-16 py-12 ${textPrimary}`}
    >
      {/* Subtle architectural radial lighting accent */}
      <div
        style={{
          background: `radial-gradient(circle at ${imageOnRight ? '75%' : '25%'} 50%, ${
            ad.accentColor || '#10B981'
          }26 0%, transparent 60%)`,
        }}
        className="absolute inset-0 pointer-events-none"
      />

      {/* Header Row */}
      <div className="relative z-20 flex items-center justify-between gap-8 shrink-0">
        {settings.logoPosition === 'top-left' && settings.logoVisible && settings.companyLogoUrl ? (
          <div className="bg-white rounded-2xl px-4 py-2.5 shadow-md">
            <SafeImage
              src={settings.companyLogoUrl}
              alt={settings.companyName}
              style={{ width: settings.logoWidth }}
              className="h-auto max-h-20 object-contain"
            />
          </div>
        ) : (
          <div data-gsap="brand" className="flex items-center gap-4">
            {ad.brand?.logoUrl && (
              <div className="bg-white rounded-2xl px-6 py-3 shadow-md">
                <SafeImage
                  src={ad.brand.logoUrl}
                  alt={ad.brand.name}
                  className="h-11 w-auto max-w-[240px] object-contain"
                />
              </div>
            )}
          </div>
        )}

        {settings.logoPosition === 'top-right' && settings.logoVisible && settings.companyLogoUrl ? (
          <div className="bg-white rounded-2xl px-4 py-2.5 shadow-md ml-auto">
            <SafeImage
              src={settings.companyLogoUrl}
              alt={settings.companyName}
              style={{ width: settings.logoWidth }}
              className="h-auto max-h-20 object-contain"
            />
          </div>
        ) : (
          <div data-gsap="brand" className="flex items-center gap-4 ml-auto">
            {ad.brand?.logoUrl && (
              <div className="bg-white rounded-2xl px-6 py-3 shadow-md">
                <SafeImage
                  src={ad.brand.logoUrl}
                  alt={ad.brand.name}
                  className="h-11 w-auto max-w-[240px] object-contain"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Split Editorial Layout */}
      <div className="relative z-10 flex-1 grid grid-cols-12 gap-14 items-center my-4">
        {/* Info & Feature Cards */}
        <div
          className={`${
            imageOnRight ? 'order-1 col-span-6' : 'order-2 col-span-6'
          } flex flex-col justify-center gap-7`}
        >
          <div data-gsap="title" className="space-y-3">
            <div className="flex items-center gap-3">
              {ad.brand?.name && (
                <span
                  style={{ color: ad.accentColor || '#10B981' }}
                  className="text-2xl font-display font-bold tracking-wider uppercase"
                >
                  {ad.brand.name}
                </span>
              )}
              {(ad.discountLabel || discountPct) && (
                <>
                  <span className={textMuted}>·</span>
                  <span className={`text-xl font-bold uppercase tracking-wide ${textMuted}`}>
                    {ad.discountLabel || `Save ${discountPct}%`}
                  </span>
                </>
              )}
            </div>
            <h1 className="text-6xl font-display font-extrabold tracking-tight leading-[1.05] [text-wrap:balance]">
              {ad.productName}
            </h1>
          </div>

          {/* 2x2 Feature Cards */}
          {visibleFeatures.length > 0 && (
            <div data-gsap="features" className="grid grid-cols-2 gap-4">
              {visibleFeatures.map((feat, idx) => {
                const Icon = getFeatureIcon(feat.icon);
                return (
                  <div
                    key={`${feat.text}-${idx}`}
                    className={`p-5 rounded-2xl border backdrop-blur-sm flex flex-col gap-3 ${cardBg}`}
                  >
                    <div
                      style={{
                        backgroundColor: `${ad.accentColor || '#10B981'}22`,
                        color: ad.accentColor || '#10B981',
                      }}
                      className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <p className="text-xl font-semibold leading-snug">{feat.text}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Colors & Pricing Footer */}
          <div className="flex items-end justify-between gap-6 pt-2">
            {ad.colors && ad.colors.length > 0 ? (
              <div data-gsap="colors" className="space-y-2.5">
                <span className={`block text-lg font-medium ${textMuted}`}>Edition Finishes</span>
                <div className="flex items-center gap-3">
                  {ad.colors.map((color, idx) => {
                    const active = idx === selectedColorIdx;
                    return (
                      <button
                        key={`${color.colorName}-${idx}`}
                        type="button"
                        onClick={() => interactive && setSelectedColorIdx(idx)}
                        title={color.colorName}
                        className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border ${
                          interactive ? 'cursor-pointer' : 'cursor-default'
                        } ${active && interactive ? 'ring-2 ring-emerald-400' : ''} ${cardBg}`}
                      >
                        <span
                          style={{ backgroundColor: color.hexValue }}
                          className="w-5 h-5 rounded-full border border-white/30"
                        />
                        <span className="text-lg font-medium whitespace-nowrap">
                          {color.colorName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div />
            )}

            {hasPricing && (
              <div
                data-gsap="price"
                style={{ borderColor: `${ad.accentColor || '#10B981'}66` }}
                className={`px-7 py-5 rounded-3xl border-2 text-right shrink-0 ${cardBg}`}
              >
                {offerFormatted && regularFormatted && (
                  <p className={`text-xl line-through font-mono tabular-nums ${textMuted}`}>
                    {regularFormatted}
                  </p>
                )}
                <p
                  style={{ color: ad.accentColor || '#10B981' }}
                  className="text-5xl font-display font-extrabold font-mono tabular-nums tracking-tight"
                >
                  {offerFormatted || regularFormatted}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Hero Product Stage */}
        <div
          data-gsap="media"
          className={`${
            imageOnRight ? 'order-2 col-span-6' : 'order-1 col-span-6'
          } h-full flex items-center justify-center`}
        >
          <div className="relative w-full h-[690px] rounded-[2rem] overflow-hidden border border-white/15 bg-white/5 flex items-center justify-center p-8 shadow-2xl">
            <SafeImage
              src={displayImage}
              alt={ad.productName}
              fallbackTitle={ad.productName}
              style={{ transform: `scale(${(ad.imageScale || 100) / 100})` }}
              className="max-w-full max-h-full object-contain rounded-2xl transition-transform duration-300"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
