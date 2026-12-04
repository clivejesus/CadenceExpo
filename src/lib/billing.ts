import { Platform } from 'react-native';
import type { SubscriptionOffering } from './revenuecat';
import { isNativeRevenueCatConfigured } from './revenuecat';

export type { SubscriptionOffering, SubscriptionPlan } from './revenuecat';

export function isBillingConfigured(): boolean {
  if (Platform.OS === 'web') {
    return Boolean(process.env.EXPO_PUBLIC_PADDLE_CLIENT_TOKEN?.trim());
  }
  return isNativeRevenueCatConfigured();
}

export function getBillingConfigurationMessage(): string {
  if (Platform.OS === 'web') {
    return 'Set EXPO_PUBLIC_PADDLE_CLIENT_TOKEN and the EXPO_PUBLIC_PADDLE_MONTHLY_PRICE_ID and EXPO_PUBLIC_PADDLE_YEARLY_PRICE_ID values to enable web checkout.';
  }
  return 'Set the RevenueCat SDK key for this platform to enable App Store or Google Play purchases.';
}

function assertAccount(userId: string): void {
  if (!userId || userId === 'guest') {
    throw new Error('Sign in to a Cadence account before starting a subscription.');
  }
}

export async function getSubscriptionOffering(userId: string): Promise<SubscriptionOffering> {
  assertAccount(userId);
  if (!isBillingConfigured()) throw new Error(getBillingConfigurationMessage());

  if (Platform.OS === 'web') {
    const { getPaddleOffering } = await import('./paddle.web');
    return getPaddleOffering(userId);
  }

  const { getNativeRevenueCatOffering } = await import('./revenuecat.native');
  return getNativeRevenueCatOffering(userId);
}

export async function getNativeSubscriptionEntitlement(userId: string): Promise<boolean> {
  assertAccount(userId);
  if (Platform.OS === 'web' || !isNativeRevenueCatConfigured()) return false;
  const { getNativeRevenueCatEntitlement } = await import('./revenuecat.native');
  return getNativeRevenueCatEntitlement(userId);
}

export async function purchaseSubscriptionPlan(
  userId: string,
  planId: string,
  email?: string,
): Promise<boolean> {
  assertAccount(userId);
  if (!isBillingConfigured()) throw new Error(getBillingConfigurationMessage());

  if (Platform.OS === 'web') {
    const { purchasePaddlePlan } = await import('./paddle.web');
    return purchasePaddlePlan(userId, planId, email);
  }

  const { purchaseNativeRevenueCatPlan } = await import('./revenuecat.native');
  return purchaseNativeRevenueCatPlan(userId, planId);
}

export async function restoreNativeSubscriptionPurchases(userId: string): Promise<boolean> {
  assertAccount(userId);
  if (Platform.OS === 'web') {
    throw new Error('Restore purchases is available in the iOS and Android apps.');
  }
  if (!isNativeRevenueCatConfigured()) throw new Error(getBillingConfigurationMessage());
  const { restoreNativeRevenueCatPurchases } = await import('./revenuecat.native');
  return restoreNativeRevenueCatPurchases(userId);
}
