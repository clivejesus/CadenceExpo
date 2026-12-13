import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { adoptLocalData, setSyncUserId, updateProfile } from '../db/repo';
import { runSync, initSync } from '../db/sync';
import { seedIfEmpty } from '../db/seed';
import { detectTimezone } from '../utils/timezone';
import { syncPushSubscription } from '../utils/push';
import { consume, reset, formatRetry, AUTH_LIMIT } from '../utils/rateLimit';
import { isValidEmail, sanitizeEmail, sanitizeName } from '../utils/sanitize';
import {
  identifyAnalyticsUser,
  resetAnalyticsIdentity,
  trackAnalyticsEvent
} from '../lib/analytics';

export interface AppUser {
  id: string;
  email: string;
  name: string;
  emailConfirmed: boolean;
}

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<{ needsConfirmation: boolean }>;
  resendConfirmation: (email: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  recoveryMode: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function toAppUser(user: User): AppUser {
  const metaName = sanitizeName(user.user_metadata?.name, 60);
  return {
    id: user.id,
    email: user.email ?? '',
    name: metaName,
    emailConfirmed: Boolean(user.email_confirmed_at)
  };
}

async function applyUserSession(user: User): Promise<void> {
  if (!user.email_confirmed_at) {
    await supabase?.auth.signOut();
    return;
  }
  await seedIfEmpty();
  setSyncUserId(user.id);
  await adoptLocalData(user.id);

  const metaName = sanitizeName(user.user_metadata?.name, 60);
  await updateProfile({ name: metaName, email: sanitizeEmail(user.email), timezone: detectTimezone() });

  void syncPushSubscription(user.id).catch((error) => {
    console.error('[auth] failed to sync push subscription:', error);
  });
  await runSync();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const analyticsUserId = useRef<string | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery'
  );

  useEffect(() => {
    if (user?.id) {
      if (analyticsUserId.current && analyticsUserId.current !== user.id) {
        resetAnalyticsIdentity();
      }
      identifyAnalyticsUser(user.id);
      analyticsUserId.current = user.id;
    } else if (analyticsUserId.current) {
      resetAnalyticsIdentity();
      analyticsUserId.current = null;
    }
  }, [user?.id]);

  useEffect(() => {
    let mounted = true;

    if (!supabase) {
      setSyncUserId(null);
      void seedIfEmpty().finally(() => {
        if (mounted) setLoading(false);
      });
      return () => {
        mounted = false;
      };
    }

    const subscribe = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true);
      const u = session?.user ?? null;
      if (u) {
        setUser(toAppUser(u));
        void applyUserSession(u);
      } else {
        setSyncUserId(null);
        setUser(null);
      }
    });

    (async () => {
      await seedIfEmpty();
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      const u = data.session?.user ?? null;
      if (u) {
        setUser(toAppUser(u));
        await applyUserSession(u);
      } else {
        setUser(null);
      }
      setLoading(false);
    })();

    return () => {
      mounted = false;
      subscribe.data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    return initSync();
  }, []);

  const signIn = async (email: string, password: string): Promise<void> => {
    if (!supabase) throw new Error('Supabase isn’t configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env to enable accounts.');
    const cleanEmail = sanitizeEmail(email);
    if (!isValidEmail(cleanEmail) || !password || password.length > 72) {
      throw new Error('Enter a valid email address and password.');
    }
    const limit = consume('auth', AUTH_LIMIT);
    if (!limit.allowed) {
      throw new Error(`Too many attempts. Please wait ${formatRetry(limit.retryAfterMs)} and try again.`);
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    if (error) throw error;
    if (!data.user?.email_confirmed_at) {
      await supabase.auth.signOut();
      throw new Error('Please confirm your email before signing in.');
    }
    setRecoveryMode(false);
    reset('auth');
    trackAnalyticsEvent('account_signed_in');
  };

  const signUp = async (email: string, password: string, name: string): Promise<{ needsConfirmation: boolean }> => {
    if (!supabase) throw new Error('Supabase isn’t configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env to enable accounts.');
    const cleanEmail = sanitizeEmail(email);
    const cleanName = sanitizeName(name, 60);
    if (!isValidEmail(cleanEmail) || !cleanName || password.length < 12 || password.length > 72) {
      throw new Error('Enter a valid email, a name, and a password between 12 and 72 characters.');
    }
    const limit = consume('auth', AUTH_LIMIT);
    if (!limit.allowed) {
      throw new Error(`Too many attempts. Please wait ${formatRetry(limit.retryAfterMs)} and try again.`);
    }
    const search = new URLSearchParams(window.location.search);
    const returnTo = search.get('returnTo') ?? '';
    const safeReturnTo = /^\/app\/shared\/[a-f0-9]{32}$/.test(returnTo) ? returnTo : null;
    const confirmationRedirect = safeReturnTo
      ? new URL(`/signup?returnTo=${encodeURIComponent(safeReturnTo)}`, window.location.origin).toString()
      : search.get('install') === '1'
        ? new URL('/signup?install=1', window.location.origin).toString()
        : undefined;
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: { name: cleanName },
        ...(confirmationRedirect ? { emailRedirectTo: confirmationRedirect } : {})
      }
    });
    if (error) throw error;
    if (data.user && data.session && data.user.email_confirmed_at) {
      await applyUserSession(data.user);
    } else if (data.user && data.session) {
      await supabase.auth.signOut();
    }
    reset('auth');
    const needsConfirmation = !data.session || !data.user?.email_confirmed_at;
    trackAnalyticsEvent('account_signup_submitted', { needs_email_confirmation: needsConfirmation });
    return { needsConfirmation };
  };

  const resendConfirmation = async (email: string): Promise<void> => {
    if (!supabase) throw new Error('Supabase isn’t configured yet.');
    const cleanEmail = sanitizeEmail(email);
    if (!isValidEmail(cleanEmail)) throw new Error('Please enter a valid email address.');
    const limit = consume('auth', AUTH_LIMIT);
    if (!limit.allowed) {
      throw new Error(`Too many attempts. Please wait ${formatRetry(limit.retryAfterMs)} and try again.`);
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: { emailRedirectTo: new URL('/signup', window.location.origin).toString() }
    });
    if (error) throw error;
  };

  const requestPasswordReset = async (email: string): Promise<void> => {
    if (!supabase) throw new Error('Supabase isn’t configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env to enable accounts.');
    const cleanEmail = sanitizeEmail(email);
    if (!isValidEmail(cleanEmail)) throw new Error('Please enter a valid email address.');
    const limit = consume('auth', AUTH_LIMIT);
    if (!limit.allowed) {
      throw new Error(`Too many attempts. Please wait ${formatRetry(limit.retryAfterMs)} and try again.`);
    }
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: new URL('/sign-in', window.location.origin).toString()
    });
    if (error) throw error;
  };

  const updatePassword = async (password: string): Promise<void> => {
    if (!supabase) throw new Error('Supabase isn’t configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env to enable accounts.');
    if (password.length < 12 || password.length > 72) {
      throw new Error('Your password must be between 12 and 72 characters.');
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setRecoveryMode(false);
    reset('auth');
    window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.search}`);
  };

  const signOut = async (): Promise<void> => {
    if (supabase) await supabase.auth.signOut();
    trackAnalyticsEvent('account_signed_out');
    setRecoveryMode(false);
    setSyncUserId(null);
    setUser(null);
  };

  const value: AuthContextValue = {
    user,
    loading,
    isConfigured: isSupabaseConfigured,
    signIn,
    signUp,
    resendConfirmation,
    requestPasswordReset,
    updatePassword,
    recoveryMode,
    signOut
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}