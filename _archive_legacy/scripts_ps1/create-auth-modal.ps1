$ErrorActionPreference = "Stop"

$compDir = Join-Path (Get-Location) "src\components"
if (-not (Test-Path -LiteralPath $compDir)) {
  New-Item -ItemType Directory -Path $compDir -Force | Out-Null
}

$modalPath = Join-Path $compDir "AuthAccountModal.tsx"

$modalCode = @'
'use client';

import React, { useState } from 'react';
import { X, LogIn, UserPlus, LogOut, ShieldCheck } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '../lib/supabase';

export interface ActiveAccountUser {
  id: string;
  email: string;
  fullName?: string;
  mode: 'supabase' | 'local';
}

interface AuthAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: ActiveAccountUser | null;
  onUserChange: (user: ActiveAccountUser | null) => void;
}

const LOCAL_AUTH_KEY = 'msp_active_account_v1';

export function readSavedAccount(): ActiveAccountUser | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(LOCAL_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.email) return parsed as ActiveAccountUser;
    return null;
  } catch {
    return null;
  }
}

export function writeSavedAccount(user: ActiveAccountUser | null): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (!user) {
      window.localStorage.removeItem(LOCAL_AUTH_KEY);
    } else {
      window.localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(user));
    }
  } catch {}
}

export default function AuthAccountModal({
  isOpen,
  onClose,
  currentUser,
  onUserChange,
}: AuthAccountModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !password.trim()) {
      setErrorMsg('Please enter email and password.');
      return;
    }

    setLoading(true);
    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        if (mode === 'login') {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });
          if (error) {
            setErrorMsg(error.message);
            setLoading(false);
            return;
          }
          if (data?.user) {
            const acc: ActiveAccountUser = {
              id: data.user.id,
              email: data.user.email || cleanEmail,
              fullName: (data.user.user_metadata?.full_name as string) || fullName.trim() || undefined,
              mode: 'supabase',
            };
            writeSavedAccount(acc);
            onUserChange(acc);
            setMessage('Signed in successfully.');
            setLoading(false);
            onClose();
            return;
          }
        } else {
          const { data, error } = await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: {
              data: { full_name: fullName.trim() || undefined },
            },
          });
          if (error) {
            setErrorMsg(error.message);
            setLoading(false);
            return;
          }
          const acc: ActiveAccountUser = {
            id: data?.user?.id || ('acc-' + Date.now()),
            email: data?.user?.email || cleanEmail,
            fullName: fullName.trim() || undefined,
            mode: data?.session ? 'supabase' : 'local',
          };
          writeSavedAccount(acc);
          onUserChange(acc);
          setMessage(
            data?.session
              ? 'Account created and signed in.'
              : 'Account registered. Check email if confirmation is enabled, or continue working.'
          );
          setLoading(false);
          onClose();
          return;
        }
      }

      const localAcc: ActiveAccountUser = {
        id: 'local-user-' + Date.now(),
        email: cleanEmail,
        fullName: fullName.trim() || undefined,
        mode: 'local',
      };
      writeSavedAccount(localAcc);
      onUserChange(localAcc);
      setMessage('Account session saved.');
      setLoading(false);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Authentication failed.');
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    setMessage(null);
    setLoading(true);
    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        await supabase.auth.signOut();
      }
      writeSavedAccount(null);
      onUserChange(null);
      setLoading(false);
      onClose();
    } catch {
      writeSavedAccount(null);
      onUserChange(null);
      setLoading(false);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-bold">Account & Team Access</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {currentUser ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-700/50 bg-emerald-950/30 p-4">
              <div className="text-xs text-emerald-300">Signed in as</div>
              <div className="mt-1 text-sm font-semibold text-white">{currentUser.email}</div>
              {currentUser.fullName && (
                <div className="mt-0.5 text-xs text-slate-300">{currentUser.fullName}</div>
              )}
              <div className="mt-2 inline-block rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                Source: {currentUser.mode}
              </div>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleSignOut}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <div>
            <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                }}
                className={lex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition }
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg(null);
                }}
                className={lex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition }
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Create Account</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'signup' && (
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ahmad Safety Officer"
                    className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs text-slate-300">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-rose-700/60 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                  {errorMsg}
                </div>
              )}

              {message && (
                <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-200">
                  {message}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <span>{loading ? 'Processing...' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
'@

$utf8Bom = New-Object System.Text.UTF8Encoding $true
[System.IO.File]::WriteAllText($modalPath, $modalCode, $utf8Bom)
Write-Host "AUTH_MODAL_CREATED_OK"
