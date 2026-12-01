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

export function BannerTemplate({ ad, settings, interactive = false }: TemplateProps) {
  const [selectedColorIdx, setSelectedColorIdx] = useState<number>(0);

  const bgHex = ad.backgroundColor || '#1E3A8A';
  const accentHex = ad.accentColor || '#F97316';
  const isLightBg = isLightHex(bgHex);
  const textPrimary = isLightBg ? 'text-slate-900' : 'text-white';
  const textSecondary = isLightBg ? 'text-slate-700' : 'text-white/85';
  const glassCard = isLightBg
    ? 'bg-white/85 border-slate-900/10 text-slate-900'
    : 'bg-slate-950/35 border-white/20 text-white backdrop-blur-md';

  const activeColor = ad.colors?.[selectedColorIdx];
  const displayImage = activeColor?.colorImageUrl || ad.productImageUrl;
  const visibleFeatures = (ad.features || []).slice(0, 4);

  const regularFormatted = formatPrice(ad.regularPrice, ad.currency);
  const offerFormatted = formatPrice(ad.offerPrice, ad.currency);
  const discountPct = calculateDiscountPercent(ad.regularPrice, ad.offerPrice);
  const hasPricing = Boolean(regularFormatted || offerFormatted);

  const imageOnRight = ad.imagePosition === 'right';
  const accentIsLight = isLightHex(accentHex);

  return (
    <div
      style={{
        background: `linear-gradient(128deg, ${bgHex} 0%, ${bgHex} 58%, ${accentHex} 100%)`,
      }}
      className={`relative w-full h-full overflow-hidden flex flex-col justify-between px-16 py-12 ${textPrimary}`}
    >
      {/* Geometric Diagonal Color Block Layer */}
      <div
        style={{
          backgroundColor: accentHex,
          opacity: 0.24,
          clipPath: imageOnRight
            ? 'polygon(52% 0, 100% 0, 100% 100%, 38% 100%)'
            : 'polygon(0 0, 56% 0, 42% 100%, 0 100%)',
        }}
        className="absolute inset-0 pointer-events-none"
      />
      <div
        style={{
          background: `radial-gradient(circle at ${imageOnRight ? '76%' : '26%'} 52%, rgba(255,255,255,0.22) 0%, transparent 55%)`,
        }}
        className="absolute inset-0 pointer-events-none"
      />

      {/* Top Header Bar */}
      <div className="relative z-20 flex items-center justify-between gap-8 shrink-0">
        {settings.logoPosition === 'top-left' && settings.logoVisible && settings.companyLogoUrl ? (
          <div className="bg-white rounded-2xl px-4 py-2.5 shadow-lg">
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
              <div className="bg-white rounded-2xl px-6 py-3 shadow-lg">
                <SafeImage
                  src={ad.brand.logoUrl}
                  alt={ad.brand.name}
                  className="h-11 w-auto max-w-[240px] object-contain"
                />
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-4 ml-auto">
          {(ad.discountLabel || discountPct) && (
            <div
              style={{
                backgroundColor: accentHex,
                color: accentIsLight ? '#0F172A' : '#FFFFFF',
              }}
              className="px-7 py-3 rounded-2xl font-display font-extrabold text-2xl tracking-wide uppercase shadow-lg"
            >
              {ad.discountLabel || `SAVE ${discountPct}%`}
            </div>
          )}

          {settings.logoPosition === 'top-right' && settings.logoVisible && settings.companyLogoUrl ? (
            <div className="bg-white rounded-2xl px-4 py-2.5 shadow-lg">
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
                <div className="bg-white rounded-2xl px-6 py-3 shadow-lg">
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
      </div>

      {/* Main Banner Grid */}
      <div className="relative z-10 flex-1 grid grid-cols-12 gap-12 items-center my-4">
        {/* Product Hero Frame */}
        <div
          data-gsap="media"
          className={`${
            imageOnRight ? 'order-2 col-span-6' : 'order-1 col-span-6'
          } h-full flex items-center justify-center`}
        >
          <div className="relative w-full h-[680px] rounded-[2.25rem] overflow-hidden border-2 border-white/25 bg-black/15 shadow-2xl flex items-center justify-center p-6">
            <SafeImage
              src={displayImage}
              alt={ad.productName}
              fallbackTitle={ad.productName}
              style={{ transform: `scale(${(ad.imageScale || 100) / 100})` }}
              className="w-full h-full object-cover rounded-[1.5rem] transition-transform duration-300"
            />
          </div>
        </div>

        {/* Expressive Offer Copy & Features */}
        <div
          className={`${
            imageOnRight ? 'order-1 col-span-6' : 'order-2 col-span-6'
          } flex flex-col justify-center gap-6`}
        >
          <div data-gsap="title" className="space-y-2.5">
            {ad.brand?.name && (
              <p
                style={{ color: accentHex }}
                className="text-2xl font-display font-extrabold tracking-widest uppercase drop-shadow-sm"
              >
                {ad.brand.name}
              </p>
            )}
            <h1 className="text-6xl font-display font-extrabold tracking-tight leading-[1.06] [text-wrap:balance] drop-shadow-sm">
              {ad.productName}
            </h1>
          </div>

          {/* Features Grid */}
          {visibleFeatures.length > 0 && (
            <div data-gsap="features" className="grid grid-cols-2 gap-3.5">
              {visibleFeatures.map((feat, idx) => {
                const Icon = getFeatureIcon(feat.icon);
                return (
                  <div
                    key={`${feat.text}-${idx}`}
                    className={`flex items-center gap-3.5 px-4 py-3.5 rounded-2xl border ${glassCard}`}
                  >
                    <span
                      style={{
                        backgroundColor: accentHex,
                        color: accentIsLight ? '#0F172A' : '#FFFFFF',
                      }}
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="text-xl font-semibold leading-snug">{feat.text}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Color Finishes */}
          {ad.colors && ad.colors.length > 0 && (
            <div data-gsap="colors" className="flex flex-wrap items-center gap-3">
              <span className={`text-lg font-medium ${textSecondary}`}>Editions:</span>
              {ad.colors.map((color, idx) => {
                const active = idx === selectedColorIdx;
                return (
                  <button
                    key={`${color.colorName}-${idx}`}
                    type="button"
                    onClick={() => interactive && setSelectedColorIdx(idx)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border ${
                      interactive ? 'cursor-pointer' : 'cursor-default'
                    } ${active && interactive ? 'ring-2 ring-white' : ''} ${glassCard}`}
                  >
                    <span
                      style={{ backgroundColor: color.hexValue }}
                      className="w-5 h-5 rounded-full border border-white/40"
                    />
                    <span className="text-lg font-medium whitespace-nowrap">{color.colorName}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* High-Impact Banner Price Block */}
          {hasPricing && (
            <div
              data-gsap="price"
              className="flex items-center justify-between gap-6 px-8 py-6 rounded-3xl bg-white text-slate-900 shadow-2xl"
            >
              <div>
                {offerFormatted && regularFormatted && (
                  <p className="text-2xl line-through font-mono tabular-nums text-slate-400">
                    {regularFormatted}
                  </p>
                )}
                <p className="text-6xl font-display font-extrabold font-mono tabular-nums tracking-tight text-slate-900">
                  {offerFormatted || regularFormatted}
                </p>
              </div>

              {discountPct && (
                <div
                  style={{
                    backgroundColor: accentHex,
                    color: accentIsLight ? '#0F172A' : '#FFFFFF',
                  }}
                  className="px-6 py-4 rounded-2xl text-center shrink-0"
                >
                  <div className="text-4xl font-display font-extrabold font-mono tabular-nums">
                    -{discountPct}%
                  </div>
                  <div className="text-sm font-bold uppercase tracking-wider">Limited Offer</div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
