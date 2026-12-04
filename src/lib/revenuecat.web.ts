import { ErrorCode, Purchases, PurchasesError } from '@revenuecat/purchases-js';
import type { RevenueCatOffering } from './revenuecat';

const apiKey = process.env.EXPO_PUBLIC_REVENUECAT_WEB_API_KEY?.trim() ?? '';

async function purchasesForUser(userId: string): Promise<Purchases> {
  if (!apiKey) throw new Error('Set EXPO_PUBLIC_REVENUECAT_WEB_API_KEY to enable web checkout.');
  if (!userId || userId === 'guest') {
    throw new Error('Sign in to a Cadence account before starting a subscription.');
  }

  if (!Purchases.isConfigured()) return Purchases.configure({ apiKey, appUserId: userId });

  const purchases = Purchases.getSharedInstance();
  if (purchases.getAppUserId() !== userId) await purchases.changeUser(userId);
  return purchases;
}

function hasProEntitlement(customerInfo: Awaited<ReturnType<Purchases['getCustomerInfo']>>): boolean {
  return Boolean(customerInfo.entitlements.active.pro);
}

export async function getWebRevenueCatOffering(userId: string): Promise<RevenueCatOffering> {
  const purchases = await purchasesForUser(userId);
  const offerings = await purchases.getOfferings();
  if (!offerings.current) throw new Error('No current subscription offering is configured in RevenueCat.');
  return {
    plans: [],
    isPro: hasProEntitlement(await purchases.getCustomerInfo()),
  };
}

export async function getWebRevenueCatEntitlement(userId: string): Promise<boolean> {
  const purchases = await purchasesForUser(userId);
  return hasProEntitlement(await purchases.getCustomerInfo());
}

export async function purchaseWebRevenueCatPlan(userId: string, email?: string): Promise<boolean> {
  const purchases = await purchasesForUser(userId);
  const offering = (await purchases.getOfferings()).current;
  if (!offering) throw new Error('No current subscription offering is configured in RevenueCat.');

  try {
    const result = await purchases.presentPaywall({
      offering,
      customerEmail: email,
    });
    return hasProEntitlement(result.customerInfo);
  } catch (error) {
    if (error instanceof PurchasesError && error.errorCode === ErrorCode.UserCancelledError) return false;
    throw error;
  }
}
