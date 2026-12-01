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

export function ClassicTemplate({ ad, settings, interactive = false }: TemplateProps) {
  const [selectedColorIdx, setSelectedColorIdx] = useState<number>(0);

  const isLightBg = isLightHex(ad.backgroundColor || '#F8FAFC');
  const textPrimary = isLightBg ? 'text-slate-900' : 'text-white';
  const textMuted = isLightBg ? 'text-slate-600' : 'text-slate-300';
  const cardSurface = isLightBg
    ? 'bg-white/90 border-slate-200/80 shadow-sm'
    : 'bg-white/10 border-white/15';

  const activeColor = ad.colors?.[selectedColorIdx];
  const displayImage = activeColor?.colorImageUrl || ad.productImageUrl;
  const visibleFeatures = (ad.features || []).slice(0, 4);

  const regularFormatted = formatPrice(ad.regularPrice, ad.currency);
  const offerFormatted = formatPrice(ad.offerPrice, ad.currency);
  const discountPct = calculateDiscountPercent(ad.regularPrice, ad.offerPrice);
  const hasPricing = Boolean(regularFormatted || offerFormatted);

  const imageOnRight = ad.imagePosition === 'right';
  const imageCentered = ad.imagePosition === 'center';

  return (
    <div
      style={{ backgroundColor: ad.backgroundColor || '#F8F7F4' }}
      className={`relative w-full h-full overflow-hidden flex flex-col justify-between px-16 py-12 ${textPrimary}`}
    >
      {/* Top Bar: Brand Logo & Global Company Logo */}
      <div className="relative z-20 flex items-center justify-between gap-8 shrink-0">
        {settings.logoPosition === 'top-left' && settings.logoVisible && settings.companyLogoUrl ? (
          <div className="bg-white/95 rounded-2xl px-4 py-2.5 shadow-sm border border-slate-200/60">
            <SafeImage
              src={settings.companyLogoUrl}
              alt={settings.companyName}
              style={{ width: settings.logoWidth }}
              className="h-auto max-h-20 object-contain"
            />
          </div>
        ) : (
          <div data-gsap="brand" className="flex items-center gap-5">
            {ad.brand?.logoUrl && (
              <div className="bg-white rounded-2xl px-6 py-3 shadow-sm border border-slate-200/70">
                <SafeImage
                  src={ad.brand.logoUrl}
                  alt={ad.brand.name}
                  className="h-12 w-auto max-w-[260px] object-contain"
                />
              </div>
            )}
          </div>
        )}

        {settings.logoPosition === 'top-right' && settings.logoVisible && settings.companyLogoUrl ? (
          <div className="bg-white/95 rounded-2xl px-4 py-2.5 shadow-sm border border-slate-200/60 ml-auto">
            <SafeImage
              src={settings.companyLogoUrl}
              alt={settings.companyName}
              style={{ width: settings.logoWidth }}
              className="h-auto max-h-20 object-contain"
            />
          </div>
        ) : (
          <div data-gsap="brand" className="flex items-center gap-5 ml-auto">
            {ad.brand?.logoUrl && (
              <div className="bg-white rounded-2xl px-6 py-3 shadow-sm border border-slate-200/70">
                <SafeImage
                  src={ad.brand.logoUrl}
                  alt={ad.brand.name}
                  className="h-12 w-auto max-w-[260px] object-contain"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Content Stage */}
      <div
        className={`relative z-10 flex-1 grid gap-12 items-center my-6 ${
          imageCentered ? 'grid-cols-12' : 'grid-cols-12'
        }`}
      >
        {/* Product Image Column */}
        <div
          data-gsap="media"
          className={`${
            imageOnRight ? 'order-2 col-span-6' : imageCentered ? 'col-span-6' : 'order-1 col-span-6'
          } h-full flex items-center justify-center`}
        >
          <div
            className={`w-full h-[680px] rounded-3xl border flex items-center justify-center p-10 overflow-hidden ${cardSurface}`}
          >
            <SafeImage
              src={displayImage}
              alt={ad.productName}
              fallbackTitle={ad.productName}
              style={{ transform: `scale(${(ad.imageScale || 100) / 100})` }}
              className="max-w-full max-h-full object-contain rounded-2xl transition-transform duration-300"
            />
          </div>
        </div>

        {/* Product Details Column */}
        <div
          className={`${
            imageOnRight ? 'order-1 col-span-6' : 'order-2 col-span-6'
          } flex flex-col justify-center gap-7 pr-4`}
        >
          <div data-gsap="title" className="space-y-3">
            {ad.brand?.name && (
              <p
                style={{ color: ad.accentColor || '#0F766E' }}
                className="text-2xl font-display font-bold tracking-wide uppercase"
              >
                {ad.brand.name}
              </p>
            )}
            <h1 className="text-6xl font-display font-extrabold tracking-tight leading-[1.08] [text-wrap:balance]">
              {ad.productName}
            </h1>
          </div>

          {/* Features List (Max 4) */}
          {visibleFeatures.length > 0 && (
            <ul data-gsap="features" className="space-y-4">
              {visibleFeatures.map((feat, idx) => {
                const Icon = getFeatureIcon(feat.icon);
                return (
                  <li
                    key={`${feat.text}-${idx}`}
                    className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl border ${cardSurface}`}
                  >
                    <span
                      style={{ backgroundColor: ad.accentColor || '#0F766E' }}
                      className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0"
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="text-2xl font-medium leading-snug">{feat.text}</span>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Color Swatches */}
          {ad.colors && ad.colors.length > 0 && (
            <div data-gsap="colors" className="flex flex-wrap items-center gap-4">
              <span className={`text-xl font-medium ${textMuted}`}>Available Finishes:</span>
              <div className="flex flex-wrap items-center gap-3">
                {ad.colors.map((color, idx) => {
                  const active = idx === selectedColorIdx;
                  return (
                    <button
                      key={`${color.colorName}-${idx}`}
                      type="button"
                      onClick={() => interactive && setSelectedColorIdx(idx)}
                      className={`flex items-center gap-2.5 px-4 py-2 rounded-xl border transition-all ${
                        interactive ? 'cursor-pointer' : 'cursor-default'
                      } ${
                        active && interactive
                          ? 'ring-2 ring-emerald-500 border-emerald-500 bg-white/80 text-slate-900'
                          : cardSurface
                      }`}
                    >
                      <span
                        style={{ backgroundColor: color.hexValue }}
                        className="w-6 h-6 rounded-full border border-black/20 shrink-0"
                      />
                      <span className="text-xl font-medium whitespace-nowrap">{color.colorName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pricing Block */}
          {hasPricing && (
            <div
              data-gsap="price"
              className={`mt-1 flex items-center justify-between gap-6 px-8 py-6 rounded-3xl border ${cardSurface}`}
            >
              <div className="space-y-1">
                {offerFormatted && regularFormatted && (
                  <p className={`text-2xl line-through font-mono tabular-nums ${textMuted}`}>
                    {regularFormatted}
                  </p>
                )}
                <p
                  style={{ color: ad.accentColor || '#0F766E' }}
                  className="text-6xl font-display font-extrabold font-mono tabular-nums tracking-tight"
                >
                  {offerFormatted || regularFormatted}
                </p>
              </div>

              {(ad.discountLabel || discountPct) && (
                <div
                  style={{ backgroundColor: ad.accentColor || '#0F766E' }}
                  className="px-6 py-4 rounded-2xl text-white text-right shrink-0"
                >
                  {discountPct ? (
                    <div className="text-3xl font-display font-extrabold font-mono tabular-nums">
                      -{discountPct}%
                    </div>
                  ) : null}
                  {ad.discountLabel && (
                    <div className="text-xl font-bold tracking-wide uppercase">
                      {ad.discountLabel}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
