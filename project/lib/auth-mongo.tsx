'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export interface AuthProfile {
  id: string;
  phone: string;
  name: string;
  role: 'admin' | 'client_manager';
  active: boolean;
}

interface AuthState {
  loading: boolean;
  profile: AuthProfile | null;
  signIn: (phone: string, password: string) => Promise<{ error: string | null }>;
  signUp: (phone: string, name: string, password: string, role: AuthProfile['role']) => Promise<{ error: string | null }>;
  guestSignIn: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<AuthProfile | null>(null);

  const refreshProfile = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/me', { cache: 'no-store' });
      const data = await response.json();
      setProfile(data.profile ?? null);
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refreshProfile(); }, [refreshProfile]);

  const signIn = useCallback(async (phone: string, password: string) => {
    const response = await fetch('/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, password }),
    });
    const data = await response.json();
    if (!response.ok) return { error: data.error || 'Sign-in failed.' };
    await refreshProfile();
    return { error: null };
  }, [refreshProfile]);

  const signUp = useCallback(async (phone: string, name: string, password: string, role: AuthProfile['role']) => {
    const response = await fetch('/api/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, name, password, role }),
    });
    const data = await response.json();
    if (!response.ok) return { error: data.error || 'Account creation failed.' };
    await refreshProfile();
    return { error: null };
  }, [refreshProfile]);

  const guestSignIn = useCallback(async () => {
    const response = await fetch('/api/auth/guest', { method: 'POST' });
    const data = await response.json();
    if (!response.ok) return { error: data.error || 'Could not start a guest session.' };
    await refreshProfile();
    return { error: null };
  }, [refreshProfile]);

  const signOut = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider value={{ loading, profile, signIn, signUp, guestSignIn, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
