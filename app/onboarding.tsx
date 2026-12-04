import { useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Check from 'lucide-react-native/icons/check';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import Eye from 'lucide-react-native/icons/eye';
import Lock from 'lucide-react-native/icons/lock';
import Mail from 'lucide-react-native/icons/mail';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import UserRound from 'lucide-react-native/icons/user-round';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { Avatar } from '../src/components/Avatar';
import { GlassCard } from '../src/components/GlassCard';
import {
  BlockOnboardingVisual,
  InsightsOnboardingVisual,
  PlannerOnboardingVisual,
  TimerOnboardingVisual,
} from '../src/components/OnboardingVisuals';
import { avatarPresets, presetAvatarValue } from '../src/data/avatars';
import { sanitizeText } from '../src/data/sanitize';
import { useAppData } from '../src/contexts/AppDataContext';
import { useAuth } from '../src/contexts/AuthContext';
import { colors, fonts, radii, surfaces } from '../src/theme';

const ONBOARDING_KEY = 'cadence:expo:onboarding:v1';

const featureSlides = [
  {
    title: 'Find your flow',
    subtitle: 'Time blocks built for deep work—so you stay sharp without burning out.',
    Visual: TimerOnboardingVisual,
  },
  {
    title: 'Protect your focus',
    subtitle: 'Plan your boundaries before a session begins and give your attention room to settle.',
    Visual: BlockOnboardingVisual,
  },
  {
    title: 'Level up over time',
    subtitle: 'Discover when you focus best and build habits that actually stick.',
    Visual: InsightsOnboardingVisual,
  },
  {
    title: 'Stay ahead with ease',
    subtitle: 'Turn your workload into doable focus blocks—no more deadline panic.',
    Visual: PlannerOnboardingVisual,
  },
];

type AuthMode = 'signin' | 'signup';

function ActionButton({ label, onPress, disabled = false, secondary = false, fontSize = 13 }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  fontSize?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: 56,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radii.pill,
        borderWidth: secondary ? 1 : 0,
        borderColor: 'rgba(255,255,255,0.12)',
        backgroundColor: secondary ? 'rgba(255,255,255,0.04)' : colors.white,
        opacity: disabled ? 0.45 : 1,
      }}
    >
      <Text style={{ color: secondary ? colors.neutral[300] : colors.ink[950], fontFamily: fonts.sans, fontSize, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

export default function OnboardingScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const desktop = width >= 768;
  const { profile, loading: dataLoading, updateProfile } = useAppData();
  const { user, loading: authLoading, isConfigured, continueAsGuest, signIn, signUp } = useAuth();
  const [step, setStep] = useState(0);
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState(profile.name || user?.name || '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('');
  const [guestChosen, setGuestChosen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const finish = async () => {
    const safeName = sanitizeText(displayName, 60);
    if (!safeName || !selectedAvatar || busy || dataLoading || (!user && isConfigured && !guestChosen)) return;
    setError('');
    setBusy(true);
    try {
      if (!user) await continueAsGuest();
      updateProfile({ name: safeName, avatarUrl: selectedAvatar });
      await AsyncStorage.setItem(ONBOARDING_KEY, '1');
      router.replace('/(tabs)');
    } catch (finishError) {
      console.error('[onboarding] profile setup failed:', finishError);
      setError(finishError instanceof Error ? finishError.message : 'Could not save your profile. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const submitAuth = async () => {
    setError('');
    setNotice('');
    const cleanEmail = email.trim().toLowerCase();
    const safeName = sanitizeText(displayName, 60);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6 || password.length > 72) {
      setError('Password must be between 6 and 72 characters.');
      return;
    }
    if (authMode === 'signup' && !safeName) {
      setError('Enter your name to create an account.');
      return;
    }

    setBusy(true);
    setGuestChosen(false);
    try {
      if (authMode === 'signup') {
        const result = await signUp(cleanEmail, password, safeName);
        if (result.needsConfirmation) {
          setAuthMode('signin');
          setPassword('');
          setNotice(`We sent a confirmation link to ${cleanEmail}. Confirm it, then sign in.`);
          return;
        }
      } else {
        await signIn(cleanEmail, password);
      }
      setStep(6);
      setPassword('');
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Could not complete sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const continueAsGuestMode = async () => {
    setError('');
    setBusy(true);
    try {
      await continueAsGuest();
      setGuestChosen(true);
      setStep(6);
    } catch (guestError) {
      setError(guestError instanceof Error ? guestError.message : 'Could not start guest mode. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const goToAccountStep = () => {
    setError('');
    setStep(5);
  };

  if (authLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink[950] }}>
        <ActivityIndicator color={colors.ember[400]} />
      </View>
    );
  }

  if (step === 0) {
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: 'flex-end', overflow: 'hidden', backgroundColor: colors.ink[950], paddingHorizontal: 24, paddingBottom: 40 }}>
        <Image source={require('../assets/onboarding-hero.jpg')} resizeMode="cover" blurRadius={24} style={{ position: 'absolute', top: -10, right: -10, bottom: -10, left: -10, width: undefined, height: undefined, opacity: 0.9 }} />
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(10,13,16,0.45)' }} />
        <Image source={require('../assets/onboarding-hero.jpg')} resizeMode={desktop ? 'contain' : 'cover'} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%' }} />
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(10,13,16,0.08)', 'rgba(10,13,16,0.62)', colors.ink[950]]}
          locations={[0, 0.55, 1]}
          style={{ position: 'absolute', right: 0, bottom: 0, left: 0, height: '75%' }}
        />
        <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', alignItems: 'center' }}>
          <Text style={{ color: colors.white, fontFamily: fonts.display, fontSize: 48, fontStyle: 'italic', letterSpacing: -1 }}>Cadence</Text>
          <Text style={{ marginTop: 7, color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 14 }}>Your rhythm. Your focus.</Text>
          <View style={{ width: '100%', marginTop: 36 }}>
            <ActionButton label="Get Started" onPress={() => setStep(1)} fontSize={15} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (step >= 1 && step <= 4) {
    const { title, subtitle, Visual } = featureSlides[step - 1];
    return (
      <SafeAreaView style={{ flex: 1, overflow: 'hidden', backgroundColor: colors.ink[950], paddingHorizontal: 20, paddingTop: 20, paddingBottom: 28 }}>
        <Image source={require('../assets/onboarding-blur.jpg')} resizeMode="cover" blurRadius={10} style={{ position: 'absolute', top: -30, right: -50, bottom: -30, left: -50, width: undefined, height: undefined }} />
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(10,13,16,0.45)' }} />
        <View pointerEvents="none" style={{ position: 'absolute', top: -40, right: -64, width: 288, height: 288, borderRadius: 144, backgroundColor: 'rgba(245,158,11,0.11)' }} />
        <View pointerEvents="none" style={{ position: 'absolute', bottom: -70, left: -64, width: 288, height: 288, borderRadius: 144, backgroundColor: 'rgba(14,165,233,0.08)' }} />
        <View style={{ width: '100%', maxWidth: 1024, alignSelf: 'center', alignItems: 'flex-end' }}>
          <Pressable accessibilityRole="button" onPress={goToAccountStep} style={{ paddingHorizontal: 12, paddingVertical: 4 }}>
            <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 12 }}>Skip</Text>
          </Pressable>
        </View>
        <View style={{
          flex: 1,
          width: '100%',
          maxWidth: 1024,
          alignSelf: 'center',
          justifyContent: 'center',
          flexDirection: desktop ? 'row' : 'column',
          alignItems: 'center',
          gap: desktop ? 48 : 0,
          paddingHorizontal: desktop ? 20 : 0,
        }}>
          <View style={{ flex: desktop ? 1 : 0, alignItems: 'center', justifyContent: 'center', transform: desktop ? [{ scale: 1.1 }] : undefined }}>
            <Visual />
          </View>
          <View style={{ flex: desktop ? 1 : 0, alignItems: desktop ? 'flex-start' : 'center' }}>
            <Text style={{
              marginTop: desktop ? 0 : 32,
              color: colors.white,
              fontFamily: fonts.display,
              fontSize: desktop ? 36 : 24,
              letterSpacing: -0.5,
              textAlign: desktop ? 'left' : 'center',
            }}>
              {title}
            </Text>
            <Text style={{
              maxWidth: desktop ? 440 : 280,
              marginTop: 10,
              color: colors.neutral[400],
              fontFamily: fonts.sans,
              fontSize: desktop ? 16 : 14,
              lineHeight: desktop ? 28 : 24,
              textAlign: desktop ? 'left' : 'center',
            }}>
              {subtitle}
            </Text>
          </View>
        </View>
        <View style={{ width: '100%', maxWidth: 1024, alignSelf: 'center' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 24 }}>
            {featureSlides.map((_, index) => (
              <View key={index} style={{ width: index === step - 1 ? 20 : 6, height: 6, borderRadius: 3, backgroundColor: index === step - 1 ? colors.ember[400] : colors.ink[600] }} />
            ))}
          </View>
          <ActionButton label="Continue" onPress={() => setStep(step === 4 ? 5 : step + 1)} fontSize={15} />
        </View>
      </SafeAreaView>
    );
  }

  if (step === 5 && !user) {
    return (
      <SafeAreaView style={{ flex: 1, overflow: 'hidden', backgroundColor: colors.ink[950] }}>
        <Image source={require('../assets/onboarding-hero.jpg')} resizeMode="cover" blurRadius={24} style={{ position: 'absolute', top: -20, right: -20, bottom: -20, left: -20, width: undefined, height: undefined, opacity: 0.9 }} />
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(10,13,16,0.5)' }} />
        <View pointerEvents="none" style={{ position: 'absolute', top: -40, right: -64, width: 288, height: 288, borderRadius: 144, backgroundColor: 'rgba(245,158,11,0.11)' }} />
        <View pointerEvents="none" style={{ position: 'absolute', bottom: -70, left: -64, width: 288, height: 288, borderRadius: 144, backgroundColor: 'rgba(14,165,233,0.08)' }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => setStep(4)}
          style={{ position: 'absolute', zIndex: 2, top: 18, left: 20, width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.08)' }}
        >
          <ChevronLeft color={colors.white} size={19} />
        </Pressable>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 40 }} keyboardShouldPersistTaps="handled">
            <View style={{ width: '100%', maxWidth: 448, alignSelf: 'center' }}>
              <View style={{ marginBottom: 30, alignItems: 'center' }}>
                <Text style={{ color: colors.white, fontFamily: fonts.display, fontSize: width >= 640 ? 48 : 36, fontStyle: 'italic', letterSpacing: -0.5 }}>Cadence</Text>
                <Text style={{ marginTop: 8, color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 14 }}>
                  {authMode === 'signin' ? 'Welcome back' : 'Create your account'}
                </Text>
                <Text style={{ marginTop: 6, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 14, textAlign: 'center' }}>
                  {authMode === 'signin' ? 'Sign in to access your focus space.' : 'Sign up to sync your focus data across devices.'}
                </Text>
              </View>

              {isConfigured ? (
                <GlassCard padding={20} style={{ marginTop: 2, borderRadius: 24 }}>
                  <View style={{ flexDirection: 'row', padding: 4, borderRadius: radii.pill, backgroundColor: 'rgba(255,255,255,0.045)' }}>
                    {(['signin', 'signup'] as const).map((mode) => (
                      <Pressable
                        key={mode}
                        accessibilityRole="button"
                        accessibilityState={{ selected: authMode === mode }}
                        onPress={() => { setAuthMode(mode); setError(''); setNotice(''); }}
                        style={{ flex: 1, alignItems: 'center', borderRadius: radii.pill, backgroundColor: authMode === mode ? colors.white : 'transparent', paddingVertical: 11 }}
                      >
                        <Text style={{ color: authMode === mode ? colors.ink[950] : colors.neutral[300], fontFamily: fonts.sans, fontSize: 12, fontWeight: '600' }}>
                          {mode === 'signin' ? 'Sign in' : 'Sign up'}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  <View style={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 2 }}>
                    {authMode === 'signup' && (
                      <View style={{ marginBottom: 15 }}>
                        <Text style={{ marginBottom: 6, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11, fontWeight: '500' }}>Name</Text>
                        <View style={{ minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radii.control, paddingHorizontal: 13, ...surfaces.inset }}>
                          <UserRound color={colors.neutral[500]} size={16} />
                          <TextInput
                            value={displayName}
                            onChangeText={setDisplayName}
                            maxLength={60}
                            autoComplete="name"
                            placeholder="e.g. Alex Rivera"
                            placeholderTextColor={colors.neutral[600]}
                            style={{ minWidth: 0, flex: 1, paddingVertical: 10, color: colors.white, fontFamily: fonts.sans, fontSize: 13 }}
                          />
                        </View>
                      </View>
                    )}
                    <View style={{ marginBottom: 15 }}>
                      <Text style={{ marginBottom: 6, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11, fontWeight: '500' }}>Email</Text>
                      <View style={{ minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radii.control, paddingHorizontal: 13, ...surfaces.inset }}>
                        <Mail color={colors.neutral[500]} size={16} />
                        <TextInput
                          value={email}
                          onChangeText={setEmail}
                          autoCapitalize="none"
                          autoComplete="email"
                          keyboardType="email-address"
                          maxLength={254}
                          placeholder="you@school.edu"
                          placeholderTextColor={colors.neutral[600]}
                          style={{ minWidth: 0, flex: 1, paddingVertical: 10, color: colors.white, fontFamily: fonts.sans, fontSize: 13 }}
                        />
                      </View>
                    </View>
                    <View>
                      <Text style={{ marginBottom: 6, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11, fontWeight: '500' }}>Password</Text>
                      <View style={{ minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radii.control, paddingHorizontal: 13, ...surfaces.inset }}>
                        <Lock color={colors.neutral[500]} size={16} />
                        <TextInput
                          value={password}
                          onChangeText={setPassword}
                          secureTextEntry
                          autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                          maxLength={72}
                          placeholder="At least 6 characters"
                          placeholderTextColor={colors.neutral[600]}
                          style={{ minWidth: 0, flex: 1, paddingVertical: 10, color: colors.white, fontFamily: fonts.sans, fontSize: 13 }}
                        />
                      </View>
                    </View>
                    {notice ? <Text style={{ marginTop: 12, borderRadius: 12, backgroundColor: 'rgba(16,185,129,0.1)', paddingHorizontal: 12, paddingVertical: 9, color: '#86efac', fontFamily: fonts.sans, fontSize: 11, lineHeight: 17 }}>{notice}</Text> : null}
                    {error ? <Text accessibilityRole="alert" style={{ marginTop: 12, borderRadius: 12, backgroundColor: 'rgba(239,68,68,0.1)', paddingHorizontal: 12, paddingVertical: 9, color: '#fca5a5', fontFamily: fonts.sans, fontSize: 11, lineHeight: 17 }}>{error}</Text> : null}
                    <Pressable disabled={busy} onPress={() => void submitAuth()} style={{ marginTop: 18, overflow: 'hidden', borderRadius: radii.pill, opacity: busy ? 0.6 : 1 }}>
                      <LinearGradient colors={[colors.ember[500], colors.ember[600], '#ea580c']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 }}>
                        <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 15, fontWeight: '700' }}>
                          {busy ? 'Please wait…' : authMode === 'signin' ? 'Sign in' : 'Create account'}
                        </Text>
                      </LinearGradient>
                    </Pressable>
                    <View style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
                      <ShieldCheck color={colors.neutral[500]} size={14} />
                      <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>Your data stays private &amp; encrypted</Text>
                    </View>
                  </View>
                </GlassCard>
              ) : (
                <GlassCard padding={14} style={{ marginTop: 22, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Eye color={colors.neutral[400]} size={17} />
                  <Text style={{ flex: 1, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11, lineHeight: 17 }}>
                    Account sync is not configured in this build. You can still use Cadence offline.
                  </Text>
                </GlassCard>
              )}

              {isConfigured && (
                <Text style={{ marginTop: 16, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 12, textAlign: 'center' }}>
                  {authMode === 'signin' ? 'New to Cadence?' : 'Already have an account?'}{' '}
                  <Text
                    accessibilityRole="button"
                    onPress={() => { setAuthMode(authMode === 'signin' ? 'signup' : 'signin'); setError(''); setNotice(''); }}
                    style={{ color: colors.ember[400], fontWeight: '700' }}
                  >
                    {authMode === 'signin' ? 'Create one' : 'Sign in'}
                  </Text>
                </Text>
              )}
              {error && !isConfigured ? <Text accessibilityRole="alert" style={{ marginTop: 11, color: '#fca5a5', fontFamily: fonts.sans, fontSize: 11, textAlign: 'center' }}>{error}</Text> : null}
              <Pressable onPress={() => void continueAsGuestMode()} disabled={busy} style={{ alignSelf: 'center', marginTop: 10, paddingHorizontal: 14, paddingVertical: 10, opacity: busy ? 0.6 : 1 }}>
                <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 13 }}>
                  {busy ? 'Please wait…' : 'Continue as guest'}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.ink[950] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={() => { setError(''); setStep(user ? 4 : 5); }}
        style={{ position: 'absolute', zIndex: 2, top: 18, left: 20, width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.06)' }}
      >
        <ChevronLeft color={colors.white} size={19} />
      </Pressable>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
          <View style={{ width: '100%', maxWidth: 448, alignSelf: 'center', justifyContent: 'center', flexGrow: 1, paddingTop: 36 }}>
          <View style={{ marginBottom: 26, alignItems: 'center' }}>
            <Text style={{ color: colors.white, fontFamily: fonts.display, fontSize: 30, letterSpacing: -0.5, textAlign: 'center' }}>Make it yours</Text>
            <Text style={{ marginTop: 8, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 14, textAlign: 'center' }}>Add your name and choose an avatar to get started.</Text>
          </View>

          <GlassCard padding={16} style={{ borderRadius: radii.card }}>
            <Text style={{ marginBottom: 8, color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 12, fontWeight: '500' }}>Your name</Text>
            <TextInput
              value={displayName}
              onChangeText={(value) => { setDisplayName(value); setError(''); }}
              maxLength={60}
              autoComplete="name"
              placeholder="What should we call you?"
              placeholderTextColor={colors.neutral[600]}
              style={{ ...surfaces.inset, borderRadius: radii.control, paddingHorizontal: 15, paddingVertical: 13, color: colors.white, fontFamily: fonts.sans, fontSize: 14 }}
            />
            <View style={{ marginTop: 20, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
              {avatarPresets.map((avatar) => {
                const avatarValue = presetAvatarValue(avatar.id);
                const selected = selectedAvatar === avatarValue;
                const itemWidth = width >= 640 ? '23%' : '31%';
                return (
                  <Pressable
                    key={avatar.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Choose ${avatar.name} avatar`}
                    accessibilityState={{ selected }}
                    onPress={() => { setSelectedAvatar(avatarValue); setError(''); }}
                    style={{ width: itemWidth, aspectRatio: 1, overflow: 'hidden', borderWidth: 1, borderColor: selected ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.07)', borderRadius: radii.control, backgroundColor: selected ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.025)', padding: 5 }}
                  >
                    <Avatar value={avatarValue} size={84} borderRadius={12} alt={`${avatar.name} avatar`} style={{ width: '100%', height: '100%' }} />
                    {selected && <View style={{ position: 'absolute', right: 7, top: 7, width: 18, height: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: colors.white }}><Check color={colors.ink[950]} size={11} strokeWidth={3} /></View>}
                  </Pressable>
                );
              })}
            </View>
            {error ? <Text accessibilityRole="alert" style={{ marginTop: 16, color: '#fca5a5', fontFamily: fonts.sans, fontSize: 13, lineHeight: 20, textAlign: 'center' }}>{error}</Text> : null}
            <View style={{ marginTop: 24 }}>
              <ActionButton
                label={busy ? 'Saving…' : dataLoading ? 'Restoring your data…' : !user && isConfigured && !guestChosen ? 'Finishing sign in…' : 'Continue'}
                onPress={() => void finish()}
                disabled={!sanitizeText(displayName, 60) || !selectedAvatar || busy || dataLoading || (!user && isConfigured && !guestChosen)}
                fontSize={15}
              />
            </View>
            {dataLoading && <ActivityIndicator color={colors.ember[400]} style={{ marginTop: 12 }} />}
          </GlassCard>
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
