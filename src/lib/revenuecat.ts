import { Platform } from 'react-native';

export interface RevenueCatPlan {
  id: string;
  title: string;
  description: string;
  price: string;
}

export interface RevenueCatOffering {
  plans: RevenueCatPlan[];
  isPro: boolean;
}

export function isRevenueCatConfigured(): boolean {
  if (Platform.OS === 'web') return Boolean(process.env.EXPO_PUBLIC_REVENUECAT_WEB_API_KEY?.trim());
  if (Platform.OS === 'ios') return Boolean(process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY?.trim());
  if (Platform.OS === 'android') return Boolean(process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY?.trim());
  return false;
}

export function getRevenueCatConfigurationMessage(): string {
  if (Platform.OS === 'web') return 'Set EXPO_PUBLIC_REVENUECAT_WEB_API_KEY to enable web checkout.';
  if (Platform.OS === 'ios') return 'Set EXPO_PUBLIC_REVENUECAT_IOS_API_KEY to enable App Store purchases.';
  if (Platform.OS === 'android') return 'Set EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY to enable Google Play purchases.';
  return 'Subscriptions are not supported on this platform.';
}

function assertAccount(userId: string): void {
  if (!userId || userId === 'guest') {
    throw new Error('Sign in to a Cadence account before starting a subscription.');
  }
}

export async function getRevenueCatOffering(userId: string): Promise<RevenueCatOffering> {
  assertAccount(userId);
  if (!isRevenueCatConfigured()) throw new Error(getRevenueCatConfigurationMessage());

  if (Platform.OS === 'web') {
    const { getWebRevenueCatOffering } = await import('./revenuecat.web');
    return getWebRevenueCatOffering(userId);
  }

  const { getNativeRevenueCatOffering } = await import('./revenuecat.native');
  return getNativeRevenueCatOffering(userId);
}

export async function getRevenueCatEntitlement(userId: string): Promise<boolean> {
  assertAccount(userId);
  if (!isRevenueCatConfigured()) return false;

  if (Platform.OS === 'web') {
    const { getWebRevenueCatEntitlement } = await import('./revenuecat.web');
    return getWebRevenueCatEntitlement(userId);
  }

  const { getNativeRevenueCatEntitlement } = await import('./revenuecat.native');
  return getNativeRevenueCatEntitlement(userId);
}

export async function purchaseRevenueCatPlan(
  userId: string,
  planId: string,
  email?: string,
): Promise<boolean> {
  assertAccount(userId);
  if (!isRevenueCatConfigured()) throw new Error(getRevenueCatConfigurationMessage());

  if (Platform.OS === 'web') {
    const { purchaseWebRevenueCatPlan } = await import('./revenuecat.web');
    return purchaseWebRevenueCatPlan(userId, email);
  }

  const { purchaseNativeRevenueCatPlan } = await import('./revenuecat.native');
  return purchaseNativeRevenueCatPlan(userId, planId);
}

export async function restoreRevenueCatPurchases(userId: string): Promise<boolean> {
  assertAccount(userId);
  if (!isRevenueCatConfigured()) throw new Error(getRevenueCatConfigurationMessage());
  if (Platform.OS === 'web') {
    throw new Error('Restore purchases is available in the iOS and Android apps.');
  }

  const { restoreNativeRevenueCatPurchases } = await import('./revenuecat.native');
  return restoreNativeRevenueCatPurchases(userId);
}
