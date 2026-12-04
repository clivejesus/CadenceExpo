import { Platform } from 'react-native';

export interface SubscriptionPlan {
  id: string;
  title: string;
  description: string;
  price: string;
}

export interface SubscriptionOffering {
  plans: SubscriptionPlan[];
  isPro: boolean;
}

export function isNativeRevenueCatConfigured(): boolean {
  if (Platform.OS === 'ios') return Boolean(process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY?.trim());
  if (Platform.OS === 'android') return Boolean(process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY?.trim());
  return false;
}

export function getNativeRevenueCatConfigurationMessage(): string {
  if (Platform.OS === 'ios') return 'Set EXPO_PUBLIC_REVENUECAT_IOS_API_KEY to enable App Store purchases.';
  if (Platform.OS === 'android') return 'Set EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY to enable Google Play purchases.';
  return 'Subscriptions are not supported on this platform.';
}
