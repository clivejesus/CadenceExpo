import { useCallback, useEffect, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import Check from 'lucide-react-native/icons/check';
import Crown from 'lucide-react-native/icons/crown';
import Palette from 'lucide-react-native/icons/palette';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import { useAppData } from '../src/contexts/AppDataContext';
import { useAuth } from '../src/contexts/AuthContext';
import { useSubscription } from '../src/contexts/SubscriptionContext';
import { FREE_LAUNCH } from '../src/lib/featureAccess';
import {
  getBillingConfigurationMessage,
  getSubscriptionOffering,
  isBillingConfigured,
  purchaseSubscriptionPlan,
  restoreNativeSubscriptionPurchases,
} from '../src/lib/billing';
import type { SubscriptionPlan } from '../src/lib/billing';
import { colors, fonts, radii } from '../src/theme';

const benefits = [
  {
    title: 'Advanced distraction plan',
    description: 'Plan reminders by schedule, app, or website.',
    icon: ShieldCheck,
    color: '#059669',
  },
  {
    title: 'Premium focus sounds',
    description: 'Unlock the full library of ambient sounds.',
    icon: Palette,
    color: '#f59e0b',
  },
];

function PaywallContent() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile, syncNow } = useAppData();
  const { user, isGuest, loading: authLoading } = useAuth();
  const { isPro, refreshSubscription } = useSubscription();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [plansLoading, setPlansLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const canPurchase = Boolean(user && !isGuest && user.id !== 'guest');
  const isWeb = Platform.OS === 'web';

  const loadPlans = useCallback(async () => {
    if (!user || isGuest || user.id === 'guest') {
      setError('Sign in to a Cadence account before starting a subscription.');
      return;
    }
    if (!isBillingConfigured()) {
      setError(getBillingConfigurationMessage());
      return;
    }

    setPlansLoading(true);
    setError('');
    try {
      const offering = await getSubscriptionOffering(user.id);
      setPlans(offering.plans);
      setSelectedPlanId((current) => (
        offering.plans.some((plan) => plan.id === current)
          ? current
          : offering.plans[0]?.id ?? ''
      ));
      if (offering.isPro) await refreshSubscription();
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load subscription plans.');
    } finally {
      setPlansLoading(false);
    }
  }, [user, isGuest, refreshSubscription]);

  useEffect(() => {
    if (!authLoading && !isPro) void loadPlans();
  }, [authLoading, isPro, loadPlans]);

  const handlePurchase = async () => {
    if (busy) return;
    if (!user || isGuest || user.id === 'guest') {
      setError('Sign in to a Cadence account before starting a subscription.');
      return;
    }
    if (!selectedPlanId) {
      setError('Choose an available subscription plan first.');
      return;
    }

    setBusy(true);
    setError('');
    setNotice('');
    try {
      const purchased = await purchaseSubscriptionPlan(user.id, selectedPlanId, user.email || undefined);
      if (!purchased) return;

      if (isWeb) {
        await syncNow();
        setNotice('Checkout completed. Paddle is confirming your subscription; Pro access will unlock when the signed confirmation arrives.');
      } else {
        const entitled = await refreshSubscription();
        await syncNow();
        setNotice(entitled
          ? 'Your Cadence Pro purchase is confirmed and your membership is active.'
          : 'Your purchase is confirmed. Cadence is syncing your membership to this account.');
      }
    } catch (purchaseError) {
      setError(purchaseError instanceof Error ? purchaseError.message : 'Could not complete the purchase. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    if (busy || !user || isGuest || user.id === 'guest') return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const restored = await restoreNativeSubscriptionPurchases(user.id);
      if (!restored) {
        setNotice('No active Cadence Pro purchase was found for this store account.');
        return;
      }

      await refreshSubscription();
      await syncNow();
      setNotice('Your purchase was restored and your Cadence account is syncing.');
    } catch (restoreError) {
      setError(restoreError instanceof Error ? restoreError.message : 'Could not restore purchases. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const displayName = profile.name || user?.name || user?.email?.split('@')[0] || 'Student';
  const nameParts = displayName.trim().split(/\s+/);
  const signature = nameParts.length > 1
    ? `${nameParts[0]} ${nameParts[nameParts.length - 1].charAt(0)}.`
    : displayName;

  return (
    <View style={{ flex: 1, backgroundColor: colors.ink[950] }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
        <Image
          source={require('../assets/onboarding-blur.jpg')}
          resizeMode="cover"
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', opacity: 0.8 }}
        />
        <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(10,13,16,0.64)' }} />
        <View style={{ position: 'absolute', right: 0, bottom: 0, left: 0, height: 360, backgroundColor: 'rgba(234,88,12,0.09)' }} />
      </View>

      <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 12) }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
            style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.07)' }}
          >
            <ChevronLeft color={colors.neutral[300]} size={20} />
          </Pressable>

          <View style={{
            width: 240,
            alignSelf: 'center',
            marginTop: 22,
            paddingHorizontal: 18,
            paddingVertical: 15,
            borderRadius: 18,
            backgroundColor: '#f3efe6',
            shadowColor: '#000',
            shadowOpacity: 0.3,
            shadowRadius: 20,
            shadowOffset: { width: 0, height: 12 },
            transform: [{ rotate: '-6deg' }],
          }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {Array.from({ length: 9 }, (_, index) => (
                <View key={index} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(10,13,16,0.16)' }} />
              ))}
            </View>
            <View style={{ marginTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 13, fontWeight: '700' }}>
                Focus Pass <Text style={{ color: colors.ember[600], fontSize: 9 }}>PRO</Text>
              </Text>
              <Text style={{ color: 'rgba(10,13,16,0.5)', fontFamily: fonts.display, fontSize: 13, fontStyle: 'italic' }}>Cadence</Text>
            </View>
            <View style={{ marginTop: 12, gap: 8 }}>
              <View>
                <Text style={{ color: 'rgba(10,13,16,0.45)', fontFamily: fonts.sans, fontSize: 8, textTransform: 'uppercase' }}>Student</Text>
                <Text numberOfLines={1} style={{ color: 'rgba(10,13,16,0.8)', fontFamily: fonts.sans, fontSize: 11 }}>{displayName}</Text>
              </View>
              <View>
                <Text style={{ color: 'rgba(10,13,16,0.45)', fontFamily: fonts.sans, fontSize: 8, textTransform: 'uppercase' }}>Focus goal</Text>
                <Text style={{ color: 'rgba(10,13,16,0.8)', fontFamily: fonts.sans, fontSize: 11 }}>Deep Work</Text>
              </View>
              <View>
                <Text style={{ color: 'rgba(10,13,16,0.45)', fontFamily: fonts.sans, fontSize: 8, textTransform: 'uppercase' }}>Signed</Text>
                <Text numberOfLines={1} style={{ color: 'rgba(10,13,16,0.7)', fontFamily: fonts.display, fontSize: 13, fontStyle: 'italic' }}>{signature}</Text>
              </View>
            </View>
            <View style={{ marginTop: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
              {Array.from({ length: 9 }, (_, index) => (
                <View key={index} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(10,13,16,0.16)' }} />
              ))}
            </View>
          </View>

          <Text style={{ marginTop: 25, color: colors.white, fontFamily: fonts.display, fontSize: 32, textAlign: 'center' }}>
            Cadence <Text style={{ color: colors.ember[400], fontStyle: 'italic' }}>Pro</Text>
          </Text>
          <Text style={{ maxWidth: 290, alignSelf: 'center', marginTop: 7, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 13, lineHeight: 21, textAlign: 'center' }}>
            A little more room for your best focus.
          </Text>

          {isPro ? (
            <View style={{ marginTop: 22, alignItems: 'center', borderRadius: radii.panel, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'rgba(24,28,34,0.9)', padding: 18 }}>
              <Crown color={colors.ember[400]} size={26} />
              <Text style={{ marginTop: 9, color: colors.white, fontFamily: fonts.sans, fontSize: 15, fontWeight: '700' }}>You’re on Cadence Pro</Text>
              <Text style={{ marginTop: 5, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11, lineHeight: 17, textAlign: 'center' }}>
                Your full sound library and advanced distraction plan are unlocked.
              </Text>
            </View>
          ) : (
            <View style={{ marginTop: 22, borderRadius: radii.panel, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'rgba(24,28,34,0.88)', padding: 16 }}>
              <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 13, fontWeight: '700', textAlign: 'center' }}>
                Choose the plan that works for you
              </Text>
              {plans.length > 0 ? (
                <View style={{ marginTop: 12, gap: 8 }}>
                  {plans.map((plan) => {
                    const selected = plan.id === selectedPlanId;
                    return (
                      <Pressable
                        key={plan.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => setSelectedPlanId(plan.id)}
                        style={{
                          minHeight: 66,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 11,
                          borderRadius: 14,
                          borderWidth: 1,
                          borderColor: selected ? 'rgba(251,146,60,0.7)' : 'rgba(255,255,255,0.08)',
                          backgroundColor: selected ? 'rgba(245,158,11,0.1)' : 'rgba(255,255,255,0.025)',
                          paddingHorizontal: 13,
                          paddingVertical: 10,
                        }}
                      >
                        <View style={{ width: 19, height: 19, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: selected ? colors.ember[400] : 'rgba(255,255,255,0.2)', backgroundColor: selected ? colors.ember[500] : 'transparent' }}>
                          {selected && <Check color={colors.ink[950]} size={12} />}
                        </View>
                        <View style={{ minWidth: 0, flex: 1 }}>
                          <Text numberOfLines={1} style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 12, fontWeight: '600' }}>{plan.title}</Text>
                          {plan.description ? <Text numberOfLines={1} style={{ marginTop: 3, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>{plan.description}</Text> : null}
                        </View>
                        <Text style={{ color: colors.ember[300], fontFamily: fonts.numeric, fontSize: 13, fontWeight: '600' }}>{plan.price}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <Text style={{ marginTop: 6, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11, lineHeight: 17, textAlign: 'center' }}>
                  {plansLoading ? 'Loading plans…' : 'Plans will appear here when billing is configured.'}
                </Text>
              )}
            </View>
          )}

          {!canPurchase && !isPro && (
            <View style={{ marginTop: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.05)', padding: 13 }}>
              <Text style={{ color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 11, lineHeight: 17, textAlign: 'center' }}>
                Sign in from your Profile first so your subscription stays linked to your Cadence account.
              </Text>
            </View>
          )}

          {error ? (
            <Text accessibilityRole="alert" style={{ marginTop: 12, color: '#fca5a5', fontFamily: fonts.sans, fontSize: 11, lineHeight: 17, textAlign: 'center' }}>
              {error}
            </Text>
          ) : null}
          {notice ? (
            <Text accessibilityRole="status" style={{ marginTop: 12, color: '#86efac', fontFamily: fonts.sans, fontSize: 11, lineHeight: 17, textAlign: 'center' }}>
              {notice}
            </Text>
          ) : null}

          <View style={{ marginTop: 28 }}>
            <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 16, fontWeight: '700' }}>PRO Benefits</Text>
            <View style={{ marginTop: 15, gap: 16 }}>
              {benefits.map(({ title, description, icon: Icon, color }) => (
                <View key={title} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 11 }}>
                  <View style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: color }}>
                    <Icon color={colors.white} size={17} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 12, fontWeight: '600' }}>{title}</Text>
                    <Text style={{ marginTop: 3, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 10, lineHeight: 16 }}>{description}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </ScrollView>

        <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)', backgroundColor: 'rgba(10,13,16,0.94)', paddingHorizontal: 20, paddingTop: 12 }}>
          <View style={{ width: '100%', maxWidth: 620, alignSelf: 'center' }}>
            <Pressable
              accessibilityRole="button"
              disabled={busy || plansLoading || (!isPro && canPurchase && !selectedPlanId)}
              onPress={() => {
                if (isPro) router.back();
                else if (canPurchase) void handlePurchase();
                else router.replace('/(tabs)/profile');
              }}
              style={{ minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingHorizontal: 18, opacity: busy || plansLoading ? 0.65 : 1 }}
            >
              <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 13, fontWeight: '700' }}>
                {isPro
                  ? 'Back to Cadence'
                  : !canPurchase
                    ? 'Go to Profile to sign in'
                    : busy
                      ? 'Connecting to checkout…'
                      : plansLoading
                        ? 'Loading plans…'
                        : isWeb
                        ? 'Continue to secure checkout'
                          : 'Continue with selected plan'}
              </Text>
            </Pressable>
            {!isPro && canPurchase && Platform.OS !== 'web' && (
              <Pressable disabled={busy} onPress={() => void handleRestore()} style={{ alignItems: 'center', paddingVertical: 9, opacity: busy ? 0.6 : 1 }}>
                <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11 }}>Restore purchases</Text>
              </Pressable>
            )}
            {!isPro && (
              <Text style={{ marginTop: 4, marginBottom: 10, color: colors.neutral[600], fontFamily: fonts.sans, fontSize: 9, lineHeight: 14, textAlign: 'center' }}>
                Subscription terms and renewal details are shown before purchase. By subscribing, you agree to our{' '}
                <Text onPress={() => router.push('/terms')} style={{ color: colors.neutral[400], textDecorationLine: 'underline' }}>Terms</Text>
                {' '}and{' '}
                <Text onPress={() => router.push('/privacy')} style={{ color: colors.neutral[400], textDecorationLine: 'underline' }}>Privacy Policy</Text>.
              </Text>
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

export default function PaywallScreen() {
  if (FREE_LAUNCH) return <Redirect href="/(tabs)" />;
  return <PaywallContent />;
}
