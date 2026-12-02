'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { supabase } from './supabase';
import type { Profile } from './types';
import { logActivity } from './activity';

interface AuthState {
  loading: boolean;
  profile: Profile | null;
  signIn: (phone: string, password: string) => Promise<{ error: string | null }>;
  signUp: (phone: string, name: string, password: string, role: Profile['role']) => Promise<{ error: string | null }>;
  guestSignIn: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

function normalizePhone(phone: string): string {
  // Supabase phone auth expects E.164; we only use phone as a login handle
  // mapped to a synthetic email, so we just store what the user typed.
  return phone.trim();
}

function phoneToEmail(phone: string): string {
  return `${phone.replace(/[^a-zA-Z0-9]/g, '')}@phone.mc.local`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);

  const loadProfile = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      setProfile(null);
      setLoading(false);
      return;
    }
    const uid = sessionData.session.user.id;
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
    if (data) {
      setProfile(data as Profile);
    } else {
      setProfile(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadProfile();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      (async () => {
        await loadProfile();
      })();
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  const signIn = useCallback(async (phone: string, password: string) => {
    const email = phoneToEmail(normalizePhone(phone));
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      // Friendlier message for the common wrong-credentials case.
      if (error.message.includes('Invalid login credentials')) {
        return { error: 'Phone number or password is incorrect.' };
      }
      return { error: error.message };
    }
    await loadProfile();
    return { error: null };
  }, [loadProfile]);

  const signUp = useCallback(
    async (phone: string, name: string, password: string, role: Profile['role']) => {
      const clean = normalizePhone(phone);
      if (clean.length < 7) return { error: 'Please enter a valid phone number.' };
      if (password.length < 6) return { error: 'Password must be at least 6 characters.' };
      const email = phoneToEmail(clean);

      // Check whether this phone already has a profile.
      const { data: existing } = await supabase
        .from('profiles')
        .select('id')
        .eq('phone', clean)
        .maybeSingle();
      if (existing) {
        return { error: 'An account with this phone number already exists. Please sign in.' };
      }

      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { phone: clean, full_name: name, app_role: role } },
      });
      if (signUpError) {
        if (signUpError.message.includes('already registered')) {
          return { error: 'This phone number is already registered. Please sign in.' };
        }
        return { error: signUpError.message };
      }
      const user = signUpData.user;
      if (!user) return { error: 'Could not create the account. Please try again.' };

      // Attach role to app metadata (server-side metadata can't be set client-side;
      // we persist role on the profile row which is the source we read back).
      const { error: profileError } = await supabase.from('profiles').upsert({
        id: user.id,
        phone: clean,
        name,
        role,
      });
      if (profileError) {
        return { error: 'Account created but profile setup failed: ' + profileError.message };
      }
      await logActivity('created', 'account', user.id, name, `role: ${role}`);
      await loadProfile();
      return { error: null };
    },
    [loadProfile]
  );

  const guestSignIn = useCallback(async () => {
    const tag = Math.random().toString(36).slice(2, 10);
    const email = `guest_${tag}@phone.mc.local`;
    const password = `guest-${tag}-${Math.random().toString(36).slice(2, 10)}`;
    const phone = `+000${tag.replace(/[^0-9]/g, '').padEnd(9, '7')}`;
    const name = `Guest ${tag.slice(0, 4).toUpperCase()}`;

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({ email, password });
    if (signUpError) return { error: signUpError.message };
    const user = signUpData.user;
    if (!user) return { error: 'Could not start a guest session. Please try again.' };

    const { error: profileError } = await supabase
      .from('profiles')
      .upsert({ id: user.id, phone, name, role: 'client_manager' });
    if (profileError) return { error: 'Guest session started but setup failed: ' + profileError.message };

    await logActivity('signed in as guest', 'account', user.id, name);
    await loadProfile();
    return { error: null };
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadProfile();
  }, [loadProfile]);

  return (
    <AuthContext.Provider
      value={{ loading, profile, signIn, signUp, guestSignIn, signOut, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
