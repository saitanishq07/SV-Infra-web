import React, { useState } from 'react';
import { Lock, Mail, Eye, EyeOff, ShieldCheck, ExternalLink, AlertCircle, Info } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { LOCAL_MANAGEMENT_ACCOUNTS, portalService } from '../services/expenseService';
import type { ManagementUser } from '../types/expense';

interface LoginPageProps {
  onLoginSuccess: (user: ManagementUser) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isFirebase = portalService.isUsingFirebase();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await portalService.signIn(email, password);
      onLoginSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemoAccount = (idx: number) => {
    const acc = LOCAL_MANAGEMENT_ACCOUNTS[idx];
    if (!acc) return;
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
          {/* Top Navy Header */}
          <div className="bg-slate-900 px-6 py-6 text-white">
            <div className="flex items-center justify-between">
              <BrandLogo dark />
              <a
                href="https://svinfradeveloper.com/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-700 hover:text-white transition"
              >
                Website
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="mt-5 flex items-center gap-2 text-xs font-medium text-blue-300">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Authorised Management Access Only</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="px-6 py-6 space-y-5">
            <div>
              <h1 className="text-lg font-semibold text-slate-900">Management Sign In</h1>
              <p className="mt-1 text-sm text-slate-500">
                Sign in with your authorised SV Infra management account to manage expenses, bills, and reports.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
              >
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Management Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@svinfradeveloper.com"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 disabled:opacity-60 transition cursor-pointer"
            >
              {loading ? 'Verifying Access...' : 'Sign In to Portal'}
            </button>

            {!isFirebase && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-slate-700 space-y-2">
                <div className="flex items-start gap-2 font-medium text-blue-900">
                  <Info className="h-4 w-4 mt-0.5 shrink-0 text-blue-600" />
                  <span>
                    Local Preview Mode active (configure <code className="font-mono">.env</code> with Firebase Web Config for Cloud Firestore &amp; Storage).
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => fillDemoAccount(0)}
                    className="rounded-md bg-white border border-blue-300 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 transition cursor-pointer"
                  >
                    Use Managing Director
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoAccount(1)}
                    className="rounded-md bg-white border border-blue-300 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 transition cursor-pointer"
                  >
                    Use Accounts Manager
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>

        <p className="mt-5 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} SV Infra Developers ·{' '}
          <a
            href="https://svinfradeveloper.com/"
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 hover:underline"
          >
            svinfradeveloper.com
          </a>
        </p>
      </div>
    </div>
  );
};
