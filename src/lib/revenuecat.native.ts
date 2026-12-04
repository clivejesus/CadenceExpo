import { Platform } from 'react-native';
import Purchases from 'react-native-purchases';
import type { SubscriptionOffering } from './revenuecat';

function apiKey(): string {
  if (Platform.OS === 'ios') return process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY?.trim() ?? '';
  if (Platform.OS === 'android') return process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY?.trim() ?? '';
  return '';
}

async function purchasesForUser(userId: string) {
  const key = apiKey();
  if (!key) throw new Error('Add the RevenueCat SDK key for this platform to enable purchases.');

  if (!(await Purchases.isConfigured())) {
    Purchases.configure({ apiKey: key, appUserID: userId });
  } else if ((await Purchases.getAppUserID()) !== userId) {
    await Purchases.logIn(userId);
  }

  return Purchases;
}

function hasProEntitlement(customerInfo: Awaited<ReturnType<typeof Purchases.getCustomerInfo>>): boolean {
  return Boolean(customerInfo.entitlements.active.pro);
}

export async function getNativeRevenueCatOffering(userId: string): Promise<SubscriptionOffering> {
  const purchases = await purchasesForUser(userId);
  const [offerings, customerInfo] = await Promise.all([
    purchases.getOfferings(),
    purchases.getCustomerInfo(),
  ]);
  const current = offerings.current;
  if (!current) throw new Error('No current subscription offering is configured in RevenueCat.');
  if (current.availablePackages.length === 0) {
    throw new Error('The current RevenueCat offering has no available subscription plans.');
  }

  return {
    plans: current.availablePackages.map((plan) => ({
      id: plan.identifier,
      title: plan.product.title,
      description: plan.product.description,
      price: plan.product.priceString,
    })),
    isPro: hasProEntitlement(customerInfo),
  };
}

export async function getNativeRevenueCatEntitlement(userId: string): Promise<boolean> {
  const purchases = await purchasesForUser(userId);
  return hasProEntitlement(await purchases.getCustomerInfo());
}

function isPurchaseCancelled(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && error.code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;
}

export async function purchaseNativeRevenueCatPlan(userId: string, planId: string): Promise<boolean> {
  const purchases = await purchasesForUser(userId);
  const offering = (await purchases.getOfferings()).current;
  const selected = offering?.availablePackages.find((plan) => plan.identifier === planId);
  if (!selected) throw new Error('That subscription plan is no longer available. Reload the plans and try again.');

  try {
    const result = await purchases.purchasePackage(selected);
    return hasProEntitlement(result.customerInfo);
  } catch (error) {
    if (isPurchaseCancelled(error)) return false;
    throw error;
  }
}

export async function restoreNativeRevenueCatPurchases(userId: string): Promise<boolean> {
  const purchases = await purchasesForUser(userId);
  return hasProEntitlement(await purchases.restorePurchases());
}
