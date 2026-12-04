import { isSupabaseConfigured, supabase } from './supabase';

const VAPID_PUBLIC_KEY = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? '';

export type WebPushPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export function webPushSupported(): boolean {
  return typeof window !== 'undefined'
    && window.isSecureContext
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window;
}

export function webPushConfigured(): boolean {
  return Boolean(VAPID_PUBLIC_KEY);
}

export function getWebPushPermission(): WebPushPermission {
  if (!webPushSupported()) return 'unsupported';
  if (Notification.permission === 'default') return 'undetermined';
  return Notification.permission;
}

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index);
  }
  return buffer;
}

async function getPushRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration('/');
  if (existing) return existing;
  return navigator.serviceWorker.register('/push-sw.js', { scope: '/' });
}

async function persistSubscription(subscription: PushSubscription, userId: string): Promise<void> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    throw new Error('Web push requires a configured Cadence account.');
  }

  const { keys } = subscription.toJSON();
  if (!keys?.p256dh || !keys.auth) {
    throw new Error('The browser returned an incomplete push subscription. Refresh and try again.');
  }

  const { error } = await client.from('push_subscriptions').upsert({
    user_id: userId,
    endpoint: subscription.endpoint,
    p256dh: keys.p256dh,
    auth: keys.auth,
    user_agent: navigator.userAgent.slice(0, 300),
  }, { onConflict: 'endpoint' });
  if (error) {
    console.error('[web-push] failed to save device subscription:', error);
    throw new Error('Could not save this device for push notifications. Please try again.');
  }
}

export async function enableWebPush(userId: string): Promise<boolean> {
  if (!webPushSupported()) {
    throw new Error('This browser does not support web push notifications.');
  }
  if (!VAPID_PUBLIC_KEY) {
    throw new Error('Web push is not configured. Set EXPO_PUBLIC_VAPID_PUBLIC_KEY and redeploy.');
  }
  if (!userId || userId === 'guest') {
    throw new Error('Sign in to a Cadence account to enable web push notifications.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return false;

  const registration = await getPushRegistration();
  const subscription = await registration.pushManager.getSubscription()
    ?? await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });

  await persistSubscription(subscription, userId);
  return true;
}

export async function hasWebPushSubscription(): Promise<boolean> {
  if (!webPushSupported()) return false;
  const registration = await navigator.serviceWorker.getRegistration('/');
  if (!registration) return false;
  return (await registration.pushManager.getSubscription()) !== null;
}

export async function disableWebPush(): Promise<void> {
  if (!webPushSupported()) return;
  const registration = await navigator.serviceWorker.getRegistration('/');
  if (!registration) return;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;

  const endpoint = subscription.endpoint;
  try {
    await subscription.unsubscribe();
  } catch (error) {
    console.warn('[web-push] browser could not unsubscribe; removing the server registration anyway:', error);
  }

  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    throw new Error('Could not remove the device from push notifications because Cadence is not configured.');
  }

  const { error } = await client.from('push_subscriptions').delete().eq('endpoint', endpoint);
  if (error) {
    console.error('[web-push] failed to remove device subscription:', error);
    throw new Error('Could not remove this device’s push subscription.');
  }
}

export async function unlinkWebPushSubscription(userId: string): Promise<void> {
  if (!webPushSupported()) return;
  const registration = await navigator.serviceWorker.getRegistration('/');
  if (!registration) return;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;

  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    throw new Error('Could not unlink this device from push notifications because Cadence is not configured.');
  }

  const { error } = await client
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', subscription.endpoint)
    .eq('user_id', userId);
  if (error) {
    console.error('[web-push] failed to unlink device subscription:', error);
    throw new Error('Could not unlink this device from the signed-out account.');
  }
}

export async function syncWebPushSubscription(userId: string): Promise<void> {
  if (!webPushSupported() || !VAPID_PUBLIC_KEY || Notification.permission !== 'granted') return;
  const registration = await getPushRegistration();
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;
  await persistSubscription(subscription, userId);
}
