import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Copy, Edit2, Eye, EyeOff, Plus, Search, Trash2 } from 'lucide-react';
import { adminApi } from '../../services/api.ts';
import { SafeImage } from '../../components/SafeImage.tsx';
import type { AdStatus } from '../../types/index.ts';
import { formatPrice } from '../../utils/adHelpers.ts';

export function AdvertisementsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AdStatus>('all');
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: ads = [], isLoading, error } = useQuery({
    queryKey: ['advertisements'],
    queryFn: adminApi.getAds,
  });

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['advertisements'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    void queryClient.invalidateQueries({ queryKey: ['playlist'] });
  };

  const publishMutation = useMutation({
    mutationFn: ({ id, publish }: { id: number; publish: boolean }) =>
      publish ? adminApi.publishAd(id) : adminApi.unpublishAd(id),
    onSuccess: refreshAll,
    onError: (err) => setActionError(err instanceof Error ? err.message : 'Status update failed'),
  });

  const duplicateMutation = useMutation({
    mutationFn: adminApi.duplicateAd,
    onSuccess: refreshAll,
    onError: (err) => setActionError(err instanceof Error ? err.message : 'Duplicate failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: adminApi.deleteAd,
    onSuccess: refreshAll,
    onError: (err) => setActionError(err instanceof Error ? err.message : 'Delete failed'),
  });

  const filtered = useMemo(() => {
    return ads.filter((ad) => {
      const matchesStatus = statusFilter === 'all' || ad.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchesQuery =
        !q ||
        ad.internalName.toLowerCase().includes(q) ||
        ad.productName.toLowerCase().includes(q) ||
        (ad.brand?.name || '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [ads, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            Advertisements
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Design, preview, publish, and duplicate product advertisements for the TV display loop.
          </p>
        </div>

        <Link
          to="/advertisements/new"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>Design Advertisement</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product, internal name, or brand..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['all', 'published', 'draft', 'archived'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                statusFilter === tab
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse px-6 py-4" />
          ))}
        </div>
      ) : error ? (
        <div className="bg-white border border-red-200 rounded-xl p-6 text-sm text-red-700">
          Failed to load advertisements.
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900">No advertisements found</p>
          <p className="text-xs text-slate-500">
            Create a new advertisement using the Classic, Modern, or Colorful Banner display templates.
          </p>
          <Link
            to="/advertisements/new"
            className="inline-block px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold"
          >
            Create Advertisement
          </Link>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-5">Advertisement</th>
                  <th className="py-3 px-4">Brand</th>
                  <th className="py-3 px-4">Template &amp; Motion</th>
                  <th className="py-3 px-4 text-right">Duration</th>
                  <th className="py-3 px-4 text-right">Offer Price</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((ad) => {
                  const offer = formatPrice(ad.offerPrice, ad.currency);
                  const regular = formatPrice(ad.regularPrice, ad.currency);
                  return (
                    <tr key={ad.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-3.5">
                          <SafeImage
                            src={ad.productImageUrl}
                            alt={ad.productName}
                            className="w-14 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0">
                            <Link
                              to={`/advertisements/${ad.id}`}
                              className="font-semibold text-slate-900 hover:text-teal-700 block truncate max-w-[240px]"
                            >
                              {ad.internalName}
                            </Link>
                            <span className="text-xs text-slate-500 block truncate max-w-[240px]">
                              {ad.productName}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {ad.brand?.name || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap capitalize">
                        {ad.template} · {ad.animationPreset.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {ad.durationSeconds}s
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        {offer ? (
                          <span className="font-semibold text-slate-900">{offer}</span>
                        ) : regular ? (
                          <span className="text-slate-700">{regular}</span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            ad.status === 'published'
                              ? 'text-emerald-700'
                              : ad.status === 'draft'
                              ? 'text-amber-600'
                              : 'text-slate-500'
                          }
                        >
                          {ad.status === 'published'
                            ? 'Published'
                            : ad.status === 'draft'
                            ? 'Draft'
                            : 'Archived'}
                        </span>
                      </td>
                      <td className="py-3 px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/advertisements/${ad.id}`}
                            className="p-1.5 rounded-md hover:bg-slate-100 text-slate-600 hover:text-slate-900"
                            title="Edit in Designer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() =>
                              publishMutation.mutate({
                                id: ad.id,
                                publish: ad.status !== 'published',
                              })
                            }
                            className="p-1.5 rounded-md hover:bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
                            title={ad.status === 'published' ? 'Unpublish to Draft' : 'Publish'}
                          >
                            {ad.status === 'published' ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateMutation.mutate(ad.id)}
                            className="p-1.5 rounded-md hover:bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
                            title="Duplicate"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMutation.mutate(ad.id)}
                            className="p-1.5 rounded-md hover:bg-red-50 text-slate-500 hover:text-red-700 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
