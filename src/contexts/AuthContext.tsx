import AsyncStorage from '@react-native-async-storage/async-storage';
import { Session } from '@supabase/supabase-js';
import { createContext, PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { disableWebPush } from '../lib/webPush';
import { Platform } from 'react-native';

const GUEST_KEY = 'cadence:expo:guest';

export interface AppUser {
  id: string;
  email: string;
  name: string;
}

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  isConfigured: boolean;
  isGuest: boolean;
  continueAsGuest: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<{ needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function userFromSession(session: Session | null): AppUser | null {
  const user = session?.user;
  if (!user) return null;
  const name = typeof user.user_metadata?.name === 'string' ? user.user_metadata.name.trim() : '';
  return { id: user.id, email: user.email ?? '', name };
}

function guestUser(): AppUser {
  return { id: 'guest', email: '', name: '' };
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    if (!supabase) {
      void AsyncStorage.getItem(GUEST_KEY)
        .then((guest) => {
          if (active && guest === '1') setUser(guestUser());
        })
        .catch((error) => console.error('[auth] guest state load failed:', error))
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = userFromSession(session);
      setUser(currentUser);
      if (currentUser) {
        void AsyncStorage.removeItem(GUEST_KEY).catch((error) => {
          console.error('[auth] guest state cleanup failed:', error);
        });
      }
    });

    void Promise.all([supabase.auth.getSession(), AsyncStorage.getItem(GUEST_KEY)])
      .then(([{ data, error }, guest]) => {
        if (error) throw error;
        if (!active) return;
        setUser(userFromSession(data.session) ?? (guest === '1' ? guestUser() : null));
      })
      .catch((error) => {
        console.error('[auth] session restore failed:', error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    isConfigured: isSupabaseConfigured,
    isGuest: user?.id === 'guest',
    continueAsGuest: async () => {
      await AsyncStorage.setItem(GUEST_KEY, '1');
      setUser(guestUser());
    },
    signIn: async (email, password) => {
      if (!supabase) throw new Error('Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to enable accounts.');
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    signUp: async (email, password, name) => {
      if (!supabase) throw new Error('Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to enable accounts.');
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name } },
      });
      if (error) throw error;
      return { needsConfirmation: !data.session };
    },
    signOut: async () => {
      if (Platform.OS === 'web' && user && user.id !== 'guest') {
        try {
          await disableWebPush();
        } catch (error) {
          console.error('[auth] could not remove web push subscription before sign-out:', error);
        }
      }
      await AsyncStorage.removeItem(GUEST_KEY);
      if (supabase) {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      }
      setUser(null);
    },
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
