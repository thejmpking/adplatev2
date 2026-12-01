import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { adminApi } from '../../services/api.ts';
import { AdStage } from '../../components/tv/AdStage.tsx';
import { GlobalTicker } from '../../components/tv/GlobalTicker.tsx';
import { TVViewportScaler } from '../../components/tv/TVViewportScaler.tsx';
import { SafeImage } from '../../components/SafeImage.tsx';
import type { Advertisement, GlobalSettings } from '../../types/index.ts';
import {
  FEATURE_ICON_OPTIONS,
  calculateDiscountPercent,
} from '../../utils/adHelpers.ts';
import { BANNER_COLOR_THEMES } from '../../utils/bannerThemes.ts';

const BANNER_GALLERY_ASSETS = [
  {
    label: 'Crimson Studio Audio',
    url: '/src/assets/images/banner_crimson_audio_1796107668059.jpg',
    bg: '#881337',
    accent: '#F59E0B',
  },
  {
    label: 'Cobalt Sport Runner',
    url: '/src/assets/images/banner_cobalt_sneaker_1796107668291.jpg',
    bg: '#1E3A8A',
    accent: '#F97316',
  },
  {
    label: 'Emerald Botanical Elixir',
    url: '/src/assets/images/banner_emerald_skincare_1796107668404.jpg',
    bg: '#064E3B',
    accent: '#FBBF24',
  },
  {
    label: 'Indigo Cinema Camera',
    url: '/src/assets/images/banner_violet_camera_1796107667820.jpg',
    bg: '#312E81',
    accent: '#FB7185',
  },
];

const designerSchema = z
  .object({
    internalName: z.string().trim().min(1, 'Internal advertisement name is required').max(120),
    productName: z.string().trim().min(1, 'Product title is required').max(140),
    brandId: z.number().int().positive('Select a brand'),
    productImageUrl: z.string().trim().min(1, 'Product image is required'),
    additionalImages: z.array(z.string()).default([]),
    imagePosition: z.enum(['left', 'right', 'center']).default('left'),
    imageScale: z.number().int().min(60).max(140).default(100),
    backgroundColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Valid HEX required'),
    accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Valid HEX required'),
    template: z.enum(['classic', 'modern', 'banner']).default('classic'),
    animationPreset: z
      .enum(['smooth_fade', 'slide_reveal', 'zoom_focus', 'premium_motion', 'minimal_motion'])
      .default('premium_motion'),
    durationSeconds: z.number().int().min(4).max(120).default(12),
    status: z.enum(['draft', 'published', 'archived']).default('draft'),
    currency: z.string().trim().min(1).max(10).default('AED'),
    regularPrice: z.union([z.number().nonnegative(), z.nan(), z.null()]).optional(),
    offerPrice: z.union([z.number().nonnegative(), z.nan(), z.null()]).optional(),
    discountLabel: z.string().max(40).nullable().optional(),
    features: z
      .array(
        z.object({
          text: z.string().trim().min(1, 'Feature text required').max(120),
          icon: z.string().default('check'),
        })
      )
      .max(8),
    colors: z
      .array(
        z.object({
          colorName: z.string().trim().min(1, 'Color name required').max(60),
          hexValue: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'HEX #RRGGBB required'),
          colorImageUrl: z.string().nullable().optional(),
        })
      )
      .max(10),
  })
  .refine(
    (data) => {
      const reg = typeof data.regularPrice === 'number' && !Number.isNaN(data.regularPrice) ? data.regularPrice : null;
      const off = typeof data.offerPrice === 'number' && !Number.isNaN(data.offerPrice) ? data.offerPrice : null;
      if (reg !== null && off !== null) {
        return off <= reg;
      }
      return true;
    },
    {
      message: 'Offer price cannot exceed regular price when both are provided.',
      path: ['offerPrice'],
    }
  );

type DesignerFormValues = z.infer<typeof designerSchema>;

const FALLBACK_SETTINGS: GlobalSettings = {
  id: 1,
  companyName: 'BinaCart',
  companyLogoUrl: '/src/assets/images/company_logo_binacart_1796106150698.jpg',
  logoWidth: 112,
  logoVisible: true,
  logoPosition: 'top-right',
  tickerEnabled: true,
  tickerDirection: 'left',
  tickerSpeed: 65,
  tickerBgColor: '#0F172A',
  tickerTextColor: '#F8FAFC',
  tickerFontSize: 20,
  tickerSeparator: ' | ',
  idleTitle: 'BinaCart Flagship',
  idleSubtitle: 'Live Retail Display',
  updatedAt: '',
};

export function AdDesignerPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [replayKey, setReplayKey] = useState(0);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const { data: brands = [] } = useQuery({
    queryKey: ['brands'],
    queryFn: adminApi.getBrands,
  });

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: adminApi.getSettings,
  });

  const { data: tickerMessages = [] } = useQuery({
    queryKey: ['ticker'],
    queryFn: adminApi.getTickerMessages,
  });

  const { data: existingAd, isLoading: loadingAd } = useQuery({
    queryKey: ['advertisement', id],
    queryFn: () => adminApi.getAd(Number(id)),
    enabled: isEditing,
  });

  const form = useForm<DesignerFormValues>({
    resolver: zodResolver(designerSchema) as never,
    defaultValues: {
      internalName: '',
      productName: '',
      brandId: 0,
      productImageUrl: '/src/assets/images/product_espresso_machine_1796106148997.jpg',
      additionalImages: [],
      imagePosition: 'left',
      imageScale: 100,
      backgroundColor: '#F8F7F4',
      accentColor: '#0F766E',
      template: 'classic',
      animationPreset: 'premium_motion',
      durationSeconds: 12,
      status: 'draft',
      currency: 'AED',
      regularPrice: null,
      offerPrice: null,
      discountLabel: '',
      features: [
        { text: 'Official UAE Warranty Included', icon: 'shield' },
        { text: 'Same-Day Express Delivery', icon: 'zap' },
      ],
      colors: [{ colorName: 'Matte Obsidian', hexValue: '#18181B', colorImageUrl: null }],
    },
  });

  const {
    fields: featureFields,
    append: appendFeature,
    remove: removeFeature,
    move: moveFeature,
  } = useFieldArray({ control: form.control, name: 'features' });

  const {
    fields: colorFields,
    append: appendColor,
    remove: removeColor,
    move: moveColor,
  } = useFieldArray({ control: form.control, name: 'colors' });

  useEffect(() => {
    if (existingAd) {
      form.reset({
        internalName: existingAd.internalName,
        productName: existingAd.productName,
        brandId: existingAd.brandId,
        productImageUrl: existingAd.productImageUrl,
        additionalImages: existingAd.additionalImages || [],
        imagePosition: existingAd.imagePosition,
        imageScale: existingAd.imageScale,
        backgroundColor: existingAd.backgroundColor,
        accentColor: existingAd.accentColor,
        template: existingAd.template,
        animationPreset: existingAd.animationPreset,
        durationSeconds: existingAd.durationSeconds,
        status: existingAd.status,
        currency: existingAd.currency,
        regularPrice: existingAd.regularPrice,
        offerPrice: existingAd.offerPrice,
        discountLabel: existingAd.discountLabel || '',
        features: existingAd.features.map((f) => ({ text: f.text, icon: f.icon || 'check' })),
        colors: existingAd.colors.map((c) => ({
          colorName: c.colorName,
          hexValue: c.hexValue,
          colorImageUrl: c.colorImageUrl || null,
        })),
      });
    } else if (!isEditing && brands.length > 0 && form.getValues('brandId') === 0) {
      form.setValue('brandId', brands[0].id);
    }
  }, [existingAd, brands, isEditing, form]);

  const watched = form.watch();
  const selectedBrand = useMemo(
    () => brands.find((b) => b.id === Number(watched.brandId)),
    [brands, watched.brandId]
  );

  const previewAd: Advertisement = useMemo(() => {
    const reg =
      typeof watched.regularPrice === 'number' && !Number.isNaN(watched.regularPrice)
        ? watched.regularPrice
        : null;
    const off =
      typeof watched.offerPrice === 'number' && !Number.isNaN(watched.offerPrice)
        ? watched.offerPrice
        : null;

    return {
      id: existingAd?.id ?? 0,
      internalName: watched.internalName || 'Untitled Campaign',
      productName: watched.productName || 'Product Showcase Title',
      brandId: Number(watched.brandId) || 1,
      brand: selectedBrand,
      productImageUrl: watched.productImageUrl,
      additionalImages: watched.additionalImages || [],
      imagePosition: watched.imagePosition,
      imageScale: Number(watched.imageScale) || 100,
      backgroundColor: watched.backgroundColor,
      accentColor: watched.accentColor,
      template: watched.template,
      animationPreset: watched.animationPreset,
      durationSeconds: Number(watched.durationSeconds) || 12,
      status: watched.status,
      currency: watched.currency || 'AED',
      regularPrice: reg,
      offerPrice: off,
      discountLabel: watched.discountLabel || null,
      features: (watched.features || []).map((f, idx) => ({
        text: f.text,
        icon: f.icon,
        sortOrder: idx,
      })),
      colors: (watched.colors || []).map((c, idx) => ({
        colorName: c.colorName,
        hexValue: c.hexValue,
        colorImageUrl: c.colorImageUrl || null,
        sortOrder: idx,
      })),
      createdAt: '',
      updatedAt: '',
    };
  }, [watched, selectedBrand, existingAd?.id]);

  const discountPreview = calculateDiscountPercent(previewAd.regularPrice, previewAd.offerPrice);

  const saveMutation = useMutation({
    mutationFn: async (values: DesignerFormValues) => {
      const reg =
        typeof values.regularPrice === 'number' && !Number.isNaN(values.regularPrice)
          ? values.regularPrice
          : null;
      const off =
        typeof values.offerPrice === 'number' && !Number.isNaN(values.offerPrice)
          ? values.offerPrice
          : null;

      const payload = {
        ...values,
        brandId: Number(values.brandId),
        regularPrice: reg,
        offerPrice: off,
        discountLabel: values.discountLabel?.trim() || null,
        features: values.features.map((f, idx) => ({ ...f, sortOrder: idx })),
        colors: values.colors.map((c, idx) => ({ ...c, sortOrder: idx })),
      };

      if (isEditing && id) {
        return adminApi.updateAd(Number(id), payload);
      }
      return adminApi.createAd(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['advertisements'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['playlist'] });
      navigate('/advertisements');
    },
    onError: (err) => {
      setServerError(err instanceof Error ? err.message : 'Failed to save advertisement');
    },
  });

  const handleImageUpload = async (
    file: File,
    onDone: (url: string) => void,
    fieldKey: string
  ) => {
    setUploadingField(fieldKey);
    setServerError(null);
    try {
      const uploaded = await adminApi.uploadMedia(file);
      onDone(uploaded.url);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploadingField(null);
    }
  };

  if (isEditing && loadingAd) {
    return (
      <div className="h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
    );
  }

  return (
    <form
      onSubmit={form.handleSubmit((data) => saveMutation.mutate(data as DesignerFormValues))}
      className="space-y-6"
    >
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/advertisements')}
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
            aria-label="Back to advertisements"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
              {isEditing ? 'Edit Advertisement' : 'Advertisement Designer'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure layout, brand identity, features, finishes, pricing, and GSAP motion.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setReplayKey((k) => k + 1)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay Animation</span>
          </button>

          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saveMutation.isPending ? 'Saving...' : 'Save Advertisement'}</span>
          </button>
        </div>
      </div>

      {serverError && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {serverError}
        </div>
      )}

      {/* Split-Screen Designer & Sticky Live 16:9 TV Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Form Controls */}
        <div className="xl:col-span-6 space-y-6">
          {/* General & Brand */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="font-display font-semibold text-sm text-slate-900">
              1. Identity &amp; Brand Selection
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Internal Ad Name
                </label>
                <input
                  {...form.register('internalName')}
                  placeholder="e.g. Barista Micra Q4 Promo"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
                {form.formState.errors.internalName && (
                  <p className="text-xs text-red-600 mt-1">
                    {form.formState.errors.internalName.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Status
                </label>
                <select
                  {...form.register('status')}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Display Product Title
              </label>
              <input
                {...form.register('productName')}
                placeholder="e.g. Barista Linea Micra Espresso"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              {form.formState.errors.productName && (
                <p className="text-xs text-red-600 mt-1">
                  {form.formState.errors.productName.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Partner Brand
                </label>
                <select
                  {...form.register('brandId', { valueAsNumber: true })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value={0}>Select a brand...</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              {selectedBrand && (
                <div className="h-12 px-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">Auto-loaded logo:</span>
                  <SafeImage
                    src={selectedBrand.logoUrl}
                    alt={selectedBrand.name}
                    className="h-8 w-auto max-w-[120px] object-contain"
                  />
                </div>
              )}
            </div>
          </section>

          {/* Media & Canvas Styling */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="font-display font-semibold text-sm text-slate-900">
              2. Product Media &amp; Template Aesthetics
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Primary Product Image (auto-optimized to WebP)
              </label>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingField === 'primary' ? 'Optimizing...' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        void handleImageUpload(
                          f,
                          (url) => form.setValue('productImageUrl', url),
                          'primary'
                        );
                      }
                    }}
                    className="sr-only"
                  />
                </label>
                <input
                  {...form.register('productImageUrl')}
                  className="flex-1 px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-700 mb-2">
                Colorful Banner Studio Visuals (1-click apply)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {BANNER_GALLERY_ASSETS.map((asset) => {
                  const selected = watched.productImageUrl === asset.url;
                  return (
                    <button
                      key={asset.url}
                      type="button"
                      onClick={() => {
                        form.setValue('productImageUrl', asset.url);
                        form.setValue('backgroundColor', asset.bg);
                        form.setValue('accentColor', asset.accent);
                        form.setValue('template', 'banner');
                      }}
                      className={`group rounded-lg border overflow-hidden text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-teal-700 ring-2 ring-teal-700/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <SafeImage
                        src={asset.url}
                        alt={asset.label}
                        className="w-full h-14 object-cover"
                      />
                      <div className="px-2 py-1 text-[11px] font-medium text-slate-700 truncate bg-white">
                        {asset.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-700 mb-2">
                Colorful Banner Palettes (click to apply gradient &amp; template)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {BANNER_COLOR_THEMES.map((theme) => {
                  const isActive =
                    watched.backgroundColor.toUpperCase() === theme.backgroundColor.toUpperCase() &&
                    watched.accentColor.toUpperCase() === theme.accentColor.toUpperCase();
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => {
                        form.setValue('backgroundColor', theme.backgroundColor);
                        form.setValue('accentColor', theme.accentColor);
                        form.setValue('template', theme.suggestedTemplate);
                      }}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left transition-all cursor-pointer ${
                        isActive
                          ? 'border-teal-700 bg-teal-50/50 ring-1 ring-teal-700/30'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <span
                        style={{
                          background: `linear-gradient(135deg, ${theme.backgroundColor} 50%, ${theme.accentColor} 100%)`,
                        }}
                        className="w-6 h-6 rounded-md shrink-0 border border-slate-900/10"
                      />
                      <span className="text-[11px] font-medium text-slate-800 leading-tight line-clamp-2">
                        {theme.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Template</label>
                <select
                  {...form.register('template')}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="classic">Classic</option>
                  <option value="modern">Modern</option>
                  <option value="banner">Colorful Banner</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Image Position
                </label>
                <select
                  {...form.register('imagePosition')}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                  <option value="center">Balanced</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Background HEX
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={watched.backgroundColor}
                    onChange={(e) => form.setValue('backgroundColor', e.target.value.toUpperCase())}
                    className="w-9 h-9 rounded border border-slate-200 p-0.5 cursor-pointer"
                  />
                  <input
                    {...form.register('backgroundColor')}
                    className="w-full px-2 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Accent HEX</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={watched.accentColor}
                    onChange={(e) => form.setValue('accentColor', e.target.value.toUpperCase())}
                    className="w-9 h-9 rounded border border-slate-200 p-0.5 cursor-pointer"
                  />
                  <input
                    {...form.register('accentColor')}
                    className="w-full px-2 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Image Scale ({watched.imageScale}%)
                </label>
                <input
                  type="range"
                  min={60}
                  max={140}
                  value={watched.imageScale}
                  onChange={(e) => form.setValue('imageScale', Number(e.target.value))}
                  className="w-full accent-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Animation Preset
                </label>
                <select
                  {...form.register('animationPreset')}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="premium_motion">Premium Motion</option>
                  <option value="slide_reveal">Slide Reveal</option>
                  <option value="zoom_focus">Zoom Focus</option>
                  <option value="smooth_fade">Smooth Fade</option>
                  <option value="minimal_motion">Minimal Motion</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Playback Duration (sec)
                </label>
                <input
                  type="number"
                  min={4}
                  max={120}
                  {...form.register('durationSeconds', { valueAsNumber: true })}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </section>

          {/* Pricing */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-sm text-slate-900">
                3. Pricing &amp; Discount
              </h2>
              {discountPreview !== null && (
                <span className="text-xs font-mono font-semibold text-emerald-700">
                  Calculated Discount: -{discountPreview}%
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Currency</label>
                <input
                  {...form.register('currency')}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Regular Price
                </label>
                <input
                  type="number"
                  step="0.01"
                  {...form.register('regularPrice', { valueAsNumber: true })}
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Offer Price
                </label>
                <input
                  type="number"
                  step="0.01"
                  {...form.register('offerPrice', { valueAsNumber: true })}
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
                {form.formState.errors.offerPrice && (
                  <p className="text-xs text-red-600 mt-1">
                    {form.formState.errors.offerPrice.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Discount Label
                </label>
                <input
                  {...form.register('discountLabel')}
                  placeholder="e.g. FLASH OFFER"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </section>

          {/* Product Features */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-semibold text-sm text-slate-900">
                  4. Product Features (top 4 shown on screen)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => appendFeature({ text: '', icon: 'check' })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Feature</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {featureFields.map((field, index) => (
                <div key={field.id} className="flex items-center gap-2">
                  <select
                    {...form.register(`features.${index}.icon`)}
                    className="w-28 px-2 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {FEATURE_ICON_OPTIONS.map((icon) => (
                      <option key={icon} value={icon}>
                        {icon}
                      </option>
                    ))}
                  </select>
                  <input
                    {...form.register(`features.${index}.text`)}
                    placeholder="Key feature highlight..."
                    className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveFeature(index, index - 1)}
                    className="p-2 rounded-lg border border-slate-200 text-slate-500 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === featureFields.length - 1}
                    onClick={() => moveFeature(index, index + 1)}
                    className="p-2 rounded-lg border border-slate-200 text-slate-500 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFeature(index)}
                    className="p-2 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Product Colors */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-sm text-slate-900">
                5. Color Swatches &amp; Variant Images
              </h2>
              <button
                type="button"
                onClick={() =>
                  appendColor({ colorName: 'Space Gray', hexValue: '#475569', colorImageUrl: null })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Swatch</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {colorFields.map((field, index) => (
                <div key={field.id} className="flex flex-wrap items-center gap-2">
                  <input
                    type="color"
                    value={watched.colors?.[index]?.hexValue || '#0F172A'}
                    onChange={(e) =>
                      form.setValue(`colors.${index}.hexValue`, e.target.value.toUpperCase())
                    }
                    className="w-9 h-9 rounded border border-slate-200 p-0.5 cursor-pointer"
                  />
                  <input
                    {...form.register(`colors.${index}.hexValue`)}
                    className="w-24 px-2.5 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                  />
                  <input
                    {...form.register(`colors.${index}.colorName`)}
                    placeholder="Color name"
                    className="flex-1 min-w-[120px] px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{watched.colors?.[index]?.colorImageUrl ? 'Replace Img' : 'Variant Img'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          void handleImageUpload(
                            f,
                            (url) => form.setValue(`colors.${index}.colorImageUrl`, url),
                            `color-${index}`
                          );
                        }
                      }}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveColor(index, index - 1)}
                    className="p-2 rounded-lg border border-slate-200 text-slate-500 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeColor(index)}
                    className="p-2 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right: Sticky Live 16:9 TV Preview */}
        <div className="xl:col-span-6 xl:sticky xl:top-6 space-y-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-semibold text-sm text-slate-900">
                  Live 16:9 TV Display Preview
                </h2>
                <p className="text-xs text-slate-500">
                  Template: {previewAd.template} · Motion: {previewAd.animationPreset.replace('_', ' ')} ·{' '}
                  {previewAd.durationSeconds}s
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplayKey((k) => k + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 cursor-pointer"
              >
                <Play className="w-3 h-3" />
                <span>Play Timeline</span>
              </button>
            </div>

            <div className="rounded-xl overflow-hidden border border-slate-900/15 bg-slate-950">
              <TVViewportScaler>
                <div className="w-full h-full flex flex-col">
                  <div className="flex-1 min-h-0 overflow-hidden">
                    <AdStage
                      ad={previewAd}
                      settings={settings ?? FALLBACK_SETTINGS}
                      replayKey={replayKey}
                      interactive={true}
                    />
                  </div>
                  <GlobalTicker
                    settings={settings ?? FALLBACK_SETTINGS}
                    messages={tickerMessages}
                  />
                </div>
              </TVViewportScaler>
            </div>

            <p className="text-[11px] text-slate-500">
              Click any color swatch in the preview canvas to inspect variant imagery. Click Play
              Timeline to verify the full GSAP entrance, hold, and exit sequence.
            </p>
          </div>
        </div>
      </div>
    </form>
  );
}
