import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Save, Trash2, Upload } from 'lucide-react';
import { adminApi } from '../../services/api.ts';
import { SafeImage } from '../../components/SafeImage.tsx';
import { GlobalTicker } from '../../components/tv/GlobalTicker.tsx';
import type { GlobalSettings, TickerMessage } from '../../types/index.ts';

export function GlobalSettingsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Omit<GlobalSettings, 'id' | 'updatedAt'> | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data: settings, error, isFetching, refetch } = useQuery({
    queryKey: ['settings'],
    queryFn: adminApi.getSettings,
  });

  const { data: messages = [] } = useQuery({
    queryKey: ['ticker'],
    queryFn: adminApi.getTickerMessages,
  });

  useEffect(() => {
    if (settings) {
      const { id: _id, updatedAt: _u, ...rest } = settings;
      setForm(rest);
    }
  }, [settings]);

  const saveSettingsMutation = useMutation({
    mutationFn: () => adminApi.updateSettings(form!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
      void queryClient.invalidateQueries({ queryKey: ['playlist'] });
      setNotice('Global display settings saved and pushed to TV revision.');
    },
  });

  const addMessageMutation = useMutation({
    mutationFn: () => adminApi.createTickerMessage({ text: newMessage.trim(), isEnabled: true }),
    onSuccess: () => {
      setNewMessage('');
      void queryClient.invalidateQueries({ queryKey: ['ticker'] });
    },
  });

  const updateMessageMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<TickerMessage> }) =>
      adminApi.updateTickerMessage(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ticker'] });
    },
  });

  const deleteMessageMutation = useMutation({
    mutationFn: adminApi.deleteTickerMessage,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ticker'] });
    },
  });

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    if (!file || !form) return;
    e.currentTarget.value = '';
    setLogoUploadError(null);
    setUploadingLogo(true);
    try {
      const res = await adminApi.uploadMedia(file);
      setForm((current) => current && { ...current, companyLogoUrl: res.url });
    } catch (error) {
      setLogoUploadError(error instanceof Error ? error.message : 'Logo upload failed');
    } finally {
      setUploadingLogo(false);
    }
  };

  const swapMessageOrder = async (idxA: number, idxB: number) => {
    if (idxB < 0 || idxB >= messages.length) return;
    const msgA = messages[idxA];
    const msgB = messages[idxB];
    await Promise.all([
      adminApi.updateTickerMessage(msgA.id, { sortOrder: idxB }),
      adminApi.updateTickerMessage(msgB.id, { sortOrder: idxA }),
    ]);
    void queryClient.invalidateQueries({ queryKey: ['ticker'] });
  };

  if (!form && error) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-6">
        <h1 className="text-lg font-semibold text-slate-900">Global Display Settings</h1>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-red-700">
          <p role="alert">{error.message}</p>
          <button
            type="button"
            disabled={isFetching}
            onClick={() => void refetch()}
            className="rounded-lg bg-red-50 px-3 py-1.5 font-medium hover:bg-red-100 disabled:opacity-50"
          >
            {isFetching ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" role="status">
        <span className="sr-only">Loading global display settings</span>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            Global Display Settings
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Configure the persistent company logo, idle showroom messaging, and promotional ticker.
          </p>
        </div>

        <button
          type="button"
          disabled={saveSettingsMutation.isPending}
          onClick={() => saveSettingsMutation.mutate()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saveSettingsMutation.isPending ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {/* Company Logo & Idle Screen */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <h2 className="font-display font-semibold text-base text-slate-900">
          Global Company Logo &amp; Idle Screen
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Logo Position
                </label>
                <select
                  value={form.logoPosition}
                  onChange={(e) =>
                    setForm({ ...form, logoPosition: e.target.value as 'top-right' | 'top-left' })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="top-right">Top Right</option>
                  <option value="top-left">Top Left</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Logo Width ({form.logoWidth}px)
                </label>
                <input
                  type="range"
                  min={48}
                  max={320}
                  value={form.logoWidth}
                  onChange={(e) => setForm({ ...form, logoWidth: Number(e.target.value) })}
                  className="w-full accent-teal-700"
                />
              </div>

              <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.logoVisible}
                  onChange={(e) => setForm({ ...form, logoVisible: e.target.checked })}
                  className="accent-teal-700"
                />
                <span>Display company logo on all ads</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Replace Company Logo
              </label>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingLogo ? 'Optimizing...' : 'Upload Logo'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleLogoUpload}
                    disabled={uploadingLogo}
                    className="sr-only"
                  />
                </label>
                <input
                  type="text"
                  value={form.companyLogoUrl}
                  onChange={(e) => setForm({ ...form, companyLogoUrl: e.target.value })}
                  className="flex-1 px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
              </div>
              {logoUploadError && <p className="mt-2 text-xs text-red-700" role="alert">{logoUploadError}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Idle Screen Headline
                </label>
                <input
                  type="text"
                  value={form.idleTitle}
                  onChange={(e) => setForm({ ...form, idleTitle: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Idle Screen Subtitle
                </label>
                <input
                  type="text"
                  value={form.idleSubtitle}
                  onChange={(e) => setForm({ ...form, idleSubtitle: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* Logo Position Preview */}
          <div className="lg:col-span-5 bg-slate-900 rounded-xl p-5 min-h-[210px] flex flex-col justify-between">
            <div
              className={`flex ${
                form.logoPosition === 'top-left' ? 'justify-start' : 'justify-end'
              }`}
            >
              {form.logoVisible ? (
                <div className="bg-white rounded-xl p-2.5 shadow">
                  <SafeImage
                    src={form.companyLogoUrl}
                    alt={form.companyName}
                    style={{ width: Math.min(form.logoWidth * 0.65, 160) }}
                    className="h-auto object-contain"
                  />
                </div>
              ) : (
                <span className="text-xs text-slate-400">Logo hidden</span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Header corner preview ({form.logoPosition} · {form.logoWidth}px on 1080p stage)
            </p>
          </div>
        </div>
      </section>

      {/* Promotional Ticker */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-base text-slate-900">
            Global Promotional Ticker
          </h2>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.tickerEnabled}
              onChange={(e) => setForm({ ...form, tickerEnabled: e.target.checked })}
              className="accent-teal-700"
            />
            <span>Ticker Enabled</span>
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-6 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Direction</label>
            <select
              value={form.tickerDirection}
              onChange={(e) =>
                setForm({ ...form, tickerDirection: e.target.value as 'left' | 'right' })
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="left">Left</option>
              <option value="right">Right</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Speed ({form.tickerSpeed} px/s)
            </label>
            <input
              type="range"
              min={25}
              max={200}
              value={form.tickerSpeed}
              onChange={(e) => setForm({ ...form, tickerSpeed: Number(e.target.value) })}
              className="w-full accent-teal-700 mt-2"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Font Size ({form.tickerFontSize}px)
            </label>
            <input
              type="number"
              min={12}
              max={48}
              value={form.tickerFontSize}
              onChange={(e) => setForm({ ...form, tickerFontSize: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Separator</label>
            <input
              type="text"
              value={form.tickerSeparator}
              onChange={(e) => setForm({ ...form, tickerSeparator: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Background</label>
            <input
              type="color"
              value={form.tickerBgColor}
              onChange={(e) => setForm({ ...form, tickerBgColor: e.target.value.toUpperCase() })}
              className="w-full h-9 rounded border border-slate-200 p-0.5 cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Text Color</label>
            <input
              type="color"
              value={form.tickerTextColor}
              onChange={(e) => setForm({ ...form, tickerTextColor: e.target.value.toUpperCase() })}
              className="w-full h-9 rounded border border-slate-200 p-0.5 cursor-pointer"
            />
          </div>
        </div>

        {/* Live Ticker Preview Bar */}
        <div className="rounded-lg overflow-hidden border border-slate-200">
          <GlobalTicker
            settings={{ ...form, id: 1, updatedAt: '' }}
            messages={messages}
            height={52}
          />
        </div>

        {/* Add & Manage Ticker Messages */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Add new promotional ticker message (e.g. FREE DELIVERY TODAY)"
              className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <button
              type="button"
              disabled={!newMessage.trim() || addMessageMutation.isPending}
              onClick={() => addMessageMutation.mutate()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Message</span>
            </button>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {messages.map((msg, idx) => (
              <div key={msg.id} className="px-4 py-2.5 flex items-center gap-3 bg-white">
                <input
                  type="checkbox"
                  checked={msg.isEnabled}
                  onChange={(e) =>
                    updateMessageMutation.mutate({
                      id: msg.id,
                      payload: { isEnabled: e.target.checked },
                    })
                  }
                  className="accent-teal-700"
                />
                <input
                  type="text"
                  defaultValue={msg.text}
                  onBlur={(e) => {
                    const val = e.target.value.trim();
                    if (val && val !== msg.text) {
                      updateMessageMutation.mutate({ id: msg.id, payload: { text: val } });
                    }
                  }}
                  className="flex-1 text-sm text-slate-900 bg-transparent focus:outline-none focus:bg-slate-50 px-2 py-1 rounded"
                />
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => void swapMessageOrder(idx, idx - 1)}
                  className="p-1.5 rounded border border-slate-200 text-slate-500 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === messages.length - 1}
                  onClick={() => void swapMessageOrder(idx, idx + 1)}
                  className="p-1.5 rounded border border-slate-200 text-slate-500 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteMessageMutation.mutate(msg.id)}
                  className="p-1.5 rounded border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
