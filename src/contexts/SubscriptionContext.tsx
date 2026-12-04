import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useAppData } from './AppDataContext';
import { useAuth } from './AuthContext';
import { getNativeSubscriptionEntitlement } from '../lib/billing';
import { isNativeRevenueCatConfigured } from '../lib/revenuecat';

interface SubscriptionContextValue {
  isPro: boolean;
  refreshSubscription: () => Promise<boolean>;
}

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

export function SubscriptionProvider({ children }: PropsWithChildren) {
  const { profile, syncNow } = useAppData();
  const { user, isGuest, loading: authLoading } = useAuth();
  const [revenueCatIsPro, setRevenueCatIsPro] = useState(false);
  const currentUserId = useRef<string | null>(null);

  useEffect(() => {
    currentUserId.current = user && !isGuest ? user.id : null;
  }, [user, isGuest]);

  const refreshSubscription = useCallback(async () => {
    if (Platform.OS === 'web') {
      await syncNow();
      return profile.plan === 'pro';
    }

    if (!user || isGuest || !isNativeRevenueCatConfigured()) {
      setRevenueCatIsPro(false);
      return false;
    }

    const userId = user.id;
    const entitled = await getNativeSubscriptionEntitlement(userId);
    if (currentUserId.current === userId) setRevenueCatIsPro(entitled);
    return entitled;
  }, [user, isGuest, profile.plan, syncNow]);

  useEffect(() => {
    if (authLoading) return undefined;
    if (Platform.OS === 'web' || !user || isGuest || !isNativeRevenueCatConfigured()) {
      setRevenueCatIsPro(false);
      return undefined;
    }

    let active = true;
    const refresh = () => {
      void getNativeSubscriptionEntitlement(user.id)
        .then((entitled) => {
          if (active) setRevenueCatIsPro(entitled);
        })
        .catch((error: unknown) => {
          if (active) console.error('[billing] native store entitlement refresh failed:', error);
        });
    };

    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (active && state === 'active') refresh();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [authLoading, user, isGuest]);

  const value = useMemo<SubscriptionContextValue>(() => ({
    isPro: profile.plan === 'pro' || revenueCatIsPro,
    refreshSubscription,
  }), [profile.plan, revenueCatIsPro, refreshSubscription]);

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
}

export function useSubscription() {
  const value = useContext(SubscriptionContext);
  if (!value) throw new Error('useSubscription must be used within SubscriptionProvider');
  return value;
}
