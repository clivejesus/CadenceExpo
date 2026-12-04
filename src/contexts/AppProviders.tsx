import { PropsWithChildren, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { AppDataProvider, useAppData } from './AppDataContext';
import { AuthProvider, useAuth } from './AuthContext';
import { SubscriptionProvider } from './SubscriptionContext';
import { configureReminderNotifications, reconcileReminderSchedule } from '../lib/reminders';
import { syncWebPushSubscription, unlinkWebPushSubscription } from '../lib/webPush';

function WebPushSync({ children }: PropsWithChildren) {
  const { user } = useAuth();
  const userId = user && user.id !== 'guest' ? user.id : null;
  const previousUserId = useRef<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const previousId = previousUserId.current;
    previousUserId.current = userId;
    if (previousId === userId) return;

    void (async () => {
      if (previousId) await unlinkWebPushSubscription(previousId);
      if (userId) await syncWebPushSubscription(userId);
    })().catch((error: unknown) => {
      console.error('[web-push] subscription sync failed:', error);
    });
  }, [userId]);

  return children;
}

function ReminderScheduler({ children }: PropsWithChildren) {
  const { preferences, tasks, sessions, loading } = useAppData();

  useEffect(() => {
    configureReminderNotifications();
  }, []);

  useEffect(() => {
    if (loading || Platform.OS === 'web') return;
    let active = true;
    const reconcile = () => {
      void reconcileReminderSchedule(preferences, tasks, sessions).catch((error: unknown) => {
        console.error('[notifications] reminder scheduling failed:', error);
      });
    };
    reconcile();
    const subscription = AppState.addEventListener('change', (state) => {
      if (active && state === 'active') reconcile();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [loading, preferences, tasks, sessions]);

  return children;
}

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <AuthProvider>
      <WebPushSync>
        <AppDataProvider>
          <SubscriptionProvider>
            <ReminderScheduler>{children}</ReminderScheduler>
          </SubscriptionProvider>
        </AppDataProvider>
      </WebPushSync>
    </AuthProvider>
  );
}
