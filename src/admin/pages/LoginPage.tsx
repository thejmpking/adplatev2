import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Lock, Mail, Tv, User } from 'lucide-react';
import { useAuth } from '../../stores/AuthContext.tsx';

export function LoginPage() {
  const { authStatus, login, setupAdmin, authError, clearError } = useAuth();
  const isFirstRunSetup = authStatus !== null && !authStatus.initialized && !authStatus.envConfigured;

  const [displayName, setDisplayName] = useState('Administrator');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    if (!email.trim() || !password) {
      setLocalError('Please enter your email ID and password.');
      return;
    }

    if (isFirstRunSetup) {
      if (password.length < 8) {
        setLocalError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isFirstRunSetup) {
        await setupAdmin(email.trim(), password, displayName.trim() || 'Admin');
      } else {
        await login(email.trim(), password);
      }
    } catch {
      // authError is populated by AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = localError || authError;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
            <Tv className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display font-bold text-xl text-slate-900 tracking-tight">
              TV Ad Manager
            </h1>
            <p className="text-xs text-slate-500">
              {isFirstRunSetup
                ? 'Initial Administrator Account Setup'
                : 'Digital Signage Administration Console'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="border-t border-slate-100 pt-5 space-y-4">
          {isFirstRunSetup && (
            <p className="text-xs text-slate-600 leading-relaxed">
              Create your administrator email ID and password to secure the management console.
            </p>
          )}

          {displayError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {displayError}
            </div>
          )}

          {isFirstRunSetup && (
            <div>
              <label
                htmlFor="admin-display-name"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Display Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-display-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Store Administrator"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="admin-email" className="block text-xs font-medium text-slate-700 mb-1">
              Email ID
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@company.com"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="admin-password"
                type="password"
                required
                autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isFirstRunSetup ? 'Minimum 8 characters' : 'Enter your password'}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
          </div>

          {isFirstRunSetup && (
            <div>
              <label
                htmlFor="admin-confirm-password"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-confirm-password"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting
              ? isFirstRunSetup
                ? 'Creating Account...'
                : 'Signing In...'
              : isFirstRunSetup
              ? 'Create Admin Account'
              : 'Sign In'}
          </button>
        </form>

        <div className="border-t border-slate-100 pt-4 flex items-center justify-between text-xs text-slate-500">
          <span>Display screen terminal</span>
          <Link
            to="/display"
            className="inline-flex items-center gap-1.5 font-medium text-teal-700 hover:text-teal-800"
          >
            <span>Open TV Player (/display)</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
