import { Capacitor, registerPlugin } from '@capacitor/core';
import type { FirebaseMessagingPlugin } from '@capacitor-firebase/messaging';
import type { LocalNotificationsPlugin } from '@capacitor/local-notifications';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '';
const NATIVE_PUSH_CHANNEL = 'reminders';

let nativePushUserId: string | null = null;
let nativePushToken: string | null = null;
let nativePushListeners: Promise<void> | null = null;
let foregroundNotificationId = Math.floor(Date.now() % 1_000_000_000);
// Browser installs use VAPID Web Push, so register only the native FCM bridge here.
const FirebaseMessaging = registerPlugin<FirebaseMessagingPlugin>('FirebaseMessaging');
const LocalNotifications = registerPlugin<LocalNotificationsPlugin>('LocalNotifications');

export function pushSupported(): boolean {
  if (isNativePushPlatform()) return true;
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isNativePushPlatform(): boolean {
  return Capacitor.isNativePlatform() &&
    (Capacitor.getPlatform() === 'android' || Capacitor.getPlatform() === 'ios');
}

export function notificationPermission(): NotificationPermission | 'unsupported' {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

function handleNativeNotificationAction(data: unknown): void {
  if (!data || typeof data !== 'object' || !('url' in data) || typeof data.url !== 'string') return;
  const url = data.url;
  if (!url.startsWith('/') || url.startsWith('//') || url.includes('\\')) return;
  const target = new URL(url, window.location.origin);
  if (target.origin !== window.location.origin || !target.pathname.startsWith('/app/')) return;
  window.location.assign(`${target.pathname}${target.search}${target.hash}`);
}

function notificationUrl(data: unknown): string | undefined {
  if (!data || typeof data !== 'object' || !('url' in data) || typeof data.url !== 'string') return undefined;
  return data.url;
}

function showAndroidForegroundNotification(notification: {
  title?: string;
  body?: string;
  data?: unknown;
}): void {
  if (!notification.title && !notification.body) return;
  foregroundNotificationId = (foregroundNotificationId % 1_000_000_000) + 1;
  const url = notificationUrl(notification.data);
  void LocalNotifications.schedule({
    notifications: [{
      id: foregroundNotificationId,
      title: notification.title ?? 'Kade',
      body: notification.body ?? '',
      channelId: NATIVE_PUSH_CHANNEL,
      smallIcon: 'ic_stat_notification',
      ...(url ? { extra: { url } } : {})
    }]
  }).catch((error) => {
    console.error('[push] failed to display foreground notification:', error);
  });
}

async function persistNativePushToken(token: string, userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Push notifications require a configured Kade account.');
  }
  if (!token || token.length > 4096) {
    throw new Error('The device returned an invalid push token. Please try again.');
  }
  const { error } = await supabase.rpc('register_native_push_token', {
    p_token: token,
    p_platform: Capacitor.getPlatform()
  });
  if (error) {
    console.error('[push] failed to save native device token:', error);
    throw new Error('Could not save this device for push notifications. Please try again.');
  }
  nativePushUserId = userId;
  nativePushToken = token;
}

async function ensureNativePushListeners(): Promise<void> {
  if (nativePushListeners) return nativePushListeners;
  nativePushListeners = (async () => {
    const listeners = [
      FirebaseMessaging.addListener('tokenReceived', ({ token }) => {
        if (!nativePushUserId) return;
        void persistNativePushToken(token, nativePushUserId).catch((error) => {
          console.error('[push] failed to refresh native device token:', error);
        });
      }),
      FirebaseMessaging.addListener('notificationActionPerformed', ({ notification }) => {
        handleNativeNotificationAction(notification.data);
      })
    ];
    if (Capacitor.getPlatform() === 'android') {
      listeners.push(
        FirebaseMessaging.addListener('notificationReceived', ({ notification }) => {
          showAndroidForegroundNotification(notification);
        }),
        LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
          handleNativeNotificationAction(notification.extra);
        })
      );
    }
    await Promise.all(listeners);
  })().catch((error: unknown) => {
    nativePushListeners = null;
    throw error;
  });
  return nativePushListeners;
}

async function enableNativePush(userId: string, requestPermission: boolean): Promise<boolean> {
  await ensureNativePushListeners();
  let permission = await FirebaseMessaging.checkPermissions();
  if (permission.receive !== 'granted' && requestPermission) {
    permission = await FirebaseMessaging.requestPermissions();
  }
  if (permission.receive !== 'granted') return false;
  nativePushUserId = userId;

  if (Capacitor.getPlatform() === 'android') {
    await FirebaseMessaging.createChannel({
      id: NATIVE_PUSH_CHANNEL,
      name: 'Reminders',
      description: 'Study and task reminders from Kade.',
      importance: 4
    });
  }

  const { token } = await FirebaseMessaging.getToken();
  await persistNativePushToken(token, userId);
  return true;
}

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return buffer;
}

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing) return existing;
  try {
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

async function persistSubscription(sub: PushSubscription, userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Push notifications require a configured Kade account.');
  }
  const json = sub.toJSON();
  const keys = json.keys ?? {};
  if (!keys.p256dh || !keys.auth) {
    throw new Error('The browser returned an incomplete push subscription. Refresh and try again.');
  }
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint: sub.endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      user_agent: navigator.userAgent.slice(0, 300)
    },
    { onConflict: 'endpoint' }
  );
  if (error) {
    console.error('[push] failed to save device subscription:', error);
    throw new Error('Could not save this device for push notifications. Please try again.');
  }
}

/**
 * Requests notification permission (must be called from a user gesture) and
 * registers this device for Web Push or native FCM. Returns true on success.
 */
export async function enablePush(userId: string): Promise<boolean> {
  if (!pushSupported()) return false;
  if (isNativePushPlatform()) return enableNativePush(userId, true);
  if (!VAPID_PUBLIC_KEY) {
    throw new Error('Push notifications are not configured. Set VITE_VAPID_PUBLIC_KEY and redeploy.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return false;

  const registration = await getRegistration();
  if (!registration) {
    throw new Error('Kade has not finished installing its notification service worker. Refresh and try again.');
  }

  let sub = await registration.pushManager.getSubscription();
  if (!sub) {
    sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    });
  }

  await persistSubscription(sub, userId);
  return true;
}

export async function disablePush(userId: string): Promise<void> {
  if (isNativePushPlatform()) {
    let token = nativePushToken;
    if (!token && supabase) {
      try {
        token = (await FirebaseMessaging.getToken()).token;
      } catch (error) {
        console.error('[push] failed to read native device token before sign-out:', error);
        throw new Error('Could not remove this device’s push subscription.');
      }
    }
    if (supabase && !token) {
      throw new Error('Could not identify this device’s push subscription.');
    }
    if (supabase) {
      const { error } = await supabase
        .from('native_push_tokens')
        .delete()
        .eq('user_id', userId)
        .eq('token', token);
      if (error) {
        console.error('[push] failed to remove native device token:', error);
        throw new Error('Could not remove this device’s push subscription.');
      }
    }
    nativePushUserId = null;
    nativePushToken = null;
    try {
      await FirebaseMessaging.deleteToken();
    } catch (error) {
      console.error('[push] failed to delete native device token:', error);
    }
    return;
  }
  if (!pushSupported()) return;
  const registration = await getRegistration();
  if (!registration) return;
  const sub = await registration.pushManager.getSubscription();
  if (!sub) return;
  const endpoint = sub.endpoint;
  try {
    await sub.unsubscribe();
  } catch {
    // proceed to delete server-side row regardless
  }
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint);
    if (error) {
      console.error('[push] failed to remove device subscription:', error);
      throw new Error('Could not remove this device’s push subscription.');
    }
  }
}

/**
 * Re-sync the current device registration with the server (e.g. after sign-in
 * or when permission was already granted on a previous visit).
 */
export async function syncPushSubscription(userId: string): Promise<void> {
  if (isNativePushPlatform()) {
    await enableNativePush(userId, false);
    return;
  }
  if (!pushSupported() || !VAPID_PUBLIC_KEY) return;
  if (Notification.permission !== 'granted') return;
  const registration = await getRegistration();
  if (!registration) return;
  const sub = await registration.pushManager.getSubscription();
  if (!sub) return;
  await persistSubscription(sub, userId);
}
