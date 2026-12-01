import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './stores/AuthContext.tsx';
import { AdminLayout } from './admin/components/AdminLayout.tsx';
import { LoginPage } from './admin/pages/LoginPage.tsx';
import { DashboardPage } from './admin/pages/DashboardPage.tsx';
import { BrandsPage } from './admin/pages/BrandsPage.tsx';
import { AdvertisementsPage } from './admin/pages/AdvertisementsPage.tsx';
import { AdDesignerPage } from './admin/pages/AdDesignerPage.tsx';
import { PlaylistPage } from './admin/pages/PlaylistPage.tsx';
import { DisplayPreviewPage } from './admin/pages/DisplayPreviewPage.tsx';
import { GlobalSettingsPage } from './admin/pages/GlobalSettingsPage.tsx';
import { ActivityLogsPage } from './admin/pages/ActivityLogsPage.tsx';
import { ProfilePage } from './admin/pages/ProfilePage.tsx';
import { DisplayPlayerPage } from './display/DisplayPlayerPage.tsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      retry: 1,
    },
  },
});

function AdminGuard() {
  const { profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Loading administration console...
      </div>
    );
  }

  if (!profile) {
    return <LoginPage />;
  }

  return <AdminLayout />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Dedicated Fullscreen TV Display Player */}
            <Route path="/display" element={<DisplayPlayerPage />} />

            {/* Protected Admin Console */}
            <Route path="/" element={<AdminGuard />}>
              <Route index element={<DashboardPage />} />
              <Route path="advertisements" element={<AdvertisementsPage />} />
              <Route path="advertisements/new" element={<AdDesignerPage />} />
              <Route path="advertisements/:id" element={<AdDesignerPage />} />
              <Route path="brands" element={<BrandsPage />} />
              <Route path="playlist" element={<PlaylistPage />} />
              <Route path="preview" element={<DisplayPreviewPage />} />
              <Route path="settings" element={<GlobalSettingsPage />} />
              <Route path="logs" element={<ActivityLogsPage />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
