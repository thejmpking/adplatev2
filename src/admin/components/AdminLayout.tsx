import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  ExternalLink,
  Layers,
  LayoutDashboard,
  ListVideo,
  Menu,
  MonitorPlay,
  Sliders,
  Tag,
  Tv,
  UserCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../../stores/AuthContext.tsx';
import { SafeImage } from '../../components/SafeImage.tsx';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/advertisements', label: 'Advertisements', icon: Layers, end: false },
  { to: '/brands', label: 'Brands', icon: Tag, end: false },
  { to: '/playlist', label: 'Playlist', icon: ListVideo, end: false },
  { to: '/preview', label: 'Display Preview', icon: MonitorPlay, end: false },
  { to: '/settings', label: 'Global Settings', icon: Sliders, end: false },
  { to: '/logs', label: 'Activity Logs', icon: Activity, end: false },
  { to: '/profile', label: 'Profile', icon: UserCircle, end: false },
];

function resolveBreadcrumb(pathname: string): string {
  if (pathname === '/') return 'Overview';
  if (pathname.startsWith('/advertisements/new')) return 'Advertisements / New Designer';
  if (pathname.startsWith('/advertisements/')) return 'Advertisements / Edit Designer';
  if (pathname.startsWith('/advertisements')) return 'Advertisements';
  if (pathname.startsWith('/brands')) return 'Brands';
  if (pathname.startsWith('/playlist')) return 'Playlist';
  if (pathname.startsWith('/preview')) return 'Display Preview';
  if (pathname.startsWith('/settings')) return 'Global Settings';
  if (pathname.startsWith('/logs')) return 'Activity Logs';
  if (pathname.startsWith('/profile')) return 'Profile';
  return 'Console';
}

export function AdminLayout() {
  const { profile } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const breadcrumb = resolveBreadcrumb(location.pathname);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-slate-200 shrink-0">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200">
          <div className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
            <Tv className="w-4 h-4" />
          </div>
          <span className="font-display font-bold text-base tracking-tight text-slate-900 whitespace-nowrap">
            TV Ad Manager
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-teal-50 text-teal-800 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <Link
            to="/display"
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-sm font-medium text-slate-800 transition-colors"
          >
            <span className="whitespace-nowrap">Open TV Display</span>
            <ExternalLink className="w-4 h-4 text-slate-500 shrink-0" />
          </Link>

          {profile && (
            <Link
              to="/profile"
              className="flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-slate-50 transition-colors"
            >
              {profile.avatarUrl ? (
                <SafeImage
                  src={profile.avatarUrl}
                  alt={profile.displayName}
                  className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-bold shrink-0">
                  {profile.displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">{profile.displayName}</p>
                <p className="text-[11px] text-slate-500 truncate">{profile.email}</p>
              </div>
            </Link>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="font-display font-bold text-base text-slate-900">TV Ad Manager</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                        isActive
                          ? 'bg-teal-50 text-teal-800 font-semibold'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span className="font-medium text-slate-900">Console</span>
              <span aria-hidden="true">/</span>
              <span className="truncate">{breadcrumb}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/advertisements/new"
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              New Advertisement
            </Link>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
