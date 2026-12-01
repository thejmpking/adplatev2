import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { KeyRound, LogOut, Save } from 'lucide-react';
import { useAuth } from '../../stores/AuthContext.tsx';
import { adminApi } from '../../services/api.ts';
import { SafeImage } from '../../components/SafeImage.tsx';
import { formatDateTime } from '../../utils/adHelpers.ts';

export function ProfilePage() {
  const { profile, authStatus, logout, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
    }
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: () => adminApi.updateProfile(displayName),
    onSuccess: async () => {
      await refreshProfile();
      setErrorNotice(null);
      setSavedNotice('Profile updated.');
    },
    onError: (err) => {
      setSavedNotice(null);
      setErrorNotice(err instanceof Error ? err.message : 'Failed to update profile');
    },
  });

  const passwordMutation = useMutation({
    mutationFn: () => adminApi.changePassword(currentPassword, newPassword),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setErrorNotice(null);
      setSavedNotice('Password changed successfully.');
    },
    onError: (err) => {
      setSavedNotice(null);
      setErrorNotice(err instanceof Error ? err.message : 'Failed to change password');
    },
  });

  const logoutMutation = useMutation({
    mutationFn: logout,
    onError: (err) => {
      setSavedNotice(null);
      setErrorNotice(err instanceof Error ? err.message : 'Unable to sign out. Try again.');
    },
  });

  if (!profile) return null;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">Profile</h1>
        <p className="text-sm text-slate-500 mt-1">
          Administrator identity, password security, and active session controls.
        </p>
      </div>

      {savedNotice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {savedNotice}
        </div>
      )}

      {errorNotice && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {errorNotice}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex items-center gap-4">
          {profile.avatarUrl ? (
            <SafeImage
              src={profile.avatarUrl}
              alt={profile.displayName}
              className="w-16 h-16 rounded-full object-cover border border-slate-200"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-teal-700 text-white flex items-center justify-center text-lg font-bold">
              {profile.displayName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="font-display font-semibold text-lg text-slate-900">
              {profile.displayName}
            </h2>
            <p className="text-xs text-slate-500">
              {profile.email} · Role: <span className="font-semibold">{profile.role}</span>
            </p>
            <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
              Joined {formatDateTime(profile.createdAt)}
            </p>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full max-w-sm px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={updateMutation.isPending || !displayName.trim()}
              onClick={() => updateMutation.mutate()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{updateMutation.isPending ? 'Saving...' : 'Save Name'}</span>
            </button>

            <button
              type="button"
              disabled={logoutMutation.isPending}
              onClick={() => logoutMutation.mutate()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{logoutMutation.isPending ? 'Signing Out...' : 'Sign Out'}</span>
            </button>
          </div>
        </div>

        {!authStatus?.envConfigured && (
          <div className="border-t border-slate-100 pt-5 space-y-4">
            <h3 className="font-display font-semibold text-sm text-slate-900">Change Password</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  New Password (min 8 chars)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={
                passwordMutation.isPending || !currentPassword || newPassword.length < 8
              }
              onClick={() => passwordMutation.mutate()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-xs font-semibold cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{passwordMutation.isPending ? 'Updating...' : 'Update Password'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
