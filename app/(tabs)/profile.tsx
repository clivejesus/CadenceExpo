import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import Bell from 'lucide-react-native/icons/bell';
import BookOpen from 'lucide-react-native/icons/book-open';
import CalendarClock from 'lucide-react-native/icons/calendar-clock';
import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Coffee from 'lucide-react-native/icons/coffee';
import Crown from 'lucide-react-native/icons/crown';
import FileText from 'lucide-react-native/icons/file-text';
import Flame from 'lucide-react-native/icons/flame';
import LockKeyhole from 'lucide-react-native/icons/lock-keyhole';
import LogIn from 'lucide-react-native/icons/log-in';
import LogOut from 'lucide-react-native/icons/log-out';
import Play from 'lucide-react-native/icons/play';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import Target from 'lucide-react-native/icons/target';
import UserRound from 'lucide-react-native/icons/user-round';
import X from 'lucide-react-native/icons/x';
import { Page } from '../../src/components/Page';
import { Divider, GlassCard } from '../../src/components/GlassCard';
import { Avatar } from '../../src/components/Avatar';
import { useAppData } from '../../src/contexts/AppDataContext';
import { useAuth } from '../../src/contexts/AuthContext';
import { useSubscription } from '../../src/contexts/SubscriptionContext';
import { FREE_LAUNCH } from '../../src/lib/featureAccess';
import { getReminderPermission, reconcileReminderSchedule, requestReminderPermission } from '../../src/lib/reminders';
import type { ReminderPermission } from '../../src/lib/reminders';
import {
  disableWebPush,
  enableWebPush,
  getWebPushPermission,
  hasWebPushSubscription,
  webPushConfigured,
} from '../../src/lib/webPush';
import { colors, fonts, radii, surfaces } from '../../src/theme';
import { getFocusLevel } from '../../src/lib/gamification';

type AuthMode = 'signin' | 'signup';

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getBadgeProgress(sessions: { type: string; completed: boolean; date: string; durationMinutes: number }[], dailyGoal: number) {
  const focused = sessions.filter((session) => session.type === 'focus' && session.completed);
  const totalMinutes = focused.reduce((sum, session) => sum + session.durationMinutes, 0);
  const activeDays = [...new Set(focused.map((session) => session.date))].sort();
  let longestStreak = 0;
  let streak = 0;
  let previous: number | null = null;
  for (const day of activeDays) {
    const [year, month, date] = day.split('-').map(Number);
    const current = Date.UTC(year, month - 1, date);
    streak = previous !== null && current - previous === 86400000 ? streak + 1 : 1;
    longestStreak = Math.max(longestStreak, streak);
    previous = current;
  }
  let weeklyGoalDays = 0;
  const now = new Date();
  for (let offset = 0; offset < 7; offset += 1) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const key = localDateKey(day);
    const minutes = focused.filter((session) => session.date === key).reduce((sum, session) => sum + session.durationMinutes, 0);
    if (dailyGoal > 0 && minutes >= dailyGoal) weeklyGoalDays += 1;
  }
  const todayMinutes = focused.filter((session) => session.date === localDateKey(now)).reduce((sum, session) => sum + session.durationMinutes, 0);
  const values = [
    { name: 'First Step', value: focused.length, target: 1 },
    { name: 'Warming Up', value: longestStreak, target: 3 },
    { name: 'Week Warrior', value: longestStreak, target: 7 },
    { name: 'Unbreakable', value: longestStreak, target: 30 },
    { name: 'Ten Hours', value: totalMinutes, target: 600 },
    { name: 'Deep Diver', value: totalMinutes, target: 3000 },
    { name: 'Half Century', value: focused.length, target: 50 },
    { name: 'Goal Crusher', value: weeklyGoalDays, target: 7 },
    { name: 'Marathon', value: focused.some((session) => session.durationMinutes >= 90) ? 1 : 0, target: 1 },
    { name: 'On Target', value: todayMinutes >= dailyGoal ? 1 : 0, target: 1 },
  ];
  return values.map((badge) => ({ ...badge, earned: badge.value >= badge.target }));
}

function OptionRow({ title, options, value, suffix, onSelect }: {
  title: string;
  options: number[];
  value: number;
  suffix: string;
  onSelect: (value: number) => void;
}) {
  return (
    <View style={{ padding: 15 }}>
      <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 13, fontWeight: '600' }}>{title}</Text>
      <View style={{ marginTop: 11, flexDirection: 'row', gap: 7 }}>
        {options.map((option) => (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected: option === value }}
            onPress={() => onSelect(option)}
            style={{
              flex: 1,
              alignItems: 'center',
              borderRadius: 12,
              borderWidth: 1,
              borderColor: option === value ? 'rgba(251,146,60,0.65)' : 'rgba(255,255,255,0.07)',
              backgroundColor: option === value ? 'rgba(245,158,11,0.14)' : 'rgba(255,255,255,0.025)',
              paddingVertical: 11,
            }}
          >
            <Text style={{ color: option === value ? colors.ember[300] : colors.neutral[400], fontFamily: fonts.numeric, fontSize: 11 }}>
              {option}{suffix}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function ToggleRow({ title, description, value, onChange, icon: Icon, disabled = false }: {
  title: string;
  description: string;
  value: boolean;
  onChange: (value: boolean) => void;
  icon: typeof Bell;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={{ minHeight: 69, paddingHorizontal: 15, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: disabled ? 0.6 : 1 }}
    >
      <View style={{ width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)' }}>
        <Icon color={colors.neutral[300]} size={16} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 12, fontWeight: '600' }}>{title}</Text>
        <Text style={{ marginTop: 3, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>{description}</Text>
      </View>
      <View style={{ width: 38, height: 22, justifyContent: 'center', borderRadius: 11, paddingHorizontal: 3, backgroundColor: value ? colors.ember[500] : 'rgba(255,255,255,0.14)' }}>
        <View style={{ width: 16, height: 16, alignSelf: value ? 'flex-end' : 'flex-start', borderRadius: 8, backgroundColor: value ? colors.ink[950] : colors.neutral[300] }} />
      </View>
    </Pressable>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, preferences, tasks, sessions, currentStreak, updatePreferences, updateProfile, syncNow, syncError } = useAppData();
  const { user, isGuest, isConfigured, signIn, signUp, signOut, continueAsGuest } = useAuth();
  const { isPro } = useSubscription();
  const [showProfile, setShowProfile] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [showBadges, setShowBadges] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [name, setName] = useState(profile.name);
  const [school, setSchool] = useState(profile.school);
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [notificationPermission, setNotificationPermission] = useState<ReminderPermission | 'checking' | 'error'>('checking');
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [webPushSubscribed, setWebPushSubscribed] = useState(false);
  const allRemindersOff = !preferences.sessionReminders && !preferences.taskReminders && !preferences.dailySummary;
  const totalMinutes = sessions
    .filter((session) => session.type === 'focus' && session.completed)
    .reduce((sum, session) => sum + session.durationMinutes, 0);
  const completedSessions = sessions.filter((session) => session.type === 'focus' && session.completed).length;
  const level = getFocusLevel(sessions);
  const badges = getBadgeProgress(sessions, preferences.dailyGoalMinutes);
  const earnedBadges = badges.filter((badge) => badge.earned).length;
  const xpToNextLevel = Math.max(0, level.xpForNextLevel - level.xpIntoLevel);

  const refreshNotificationPermission = useCallback(async () => {
    try {
      if (Platform.OS === 'web') {
        setNotificationPermission(getWebPushPermission());
        setWebPushSubscribed(await hasWebPushSubscription());
      } else {
        setNotificationPermission(await getReminderPermission());
        setWebPushSubscribed(false);
      }
    } catch (error) {
      console.error('[notifications] permission status check failed:', error);
      setNotificationPermission('error');
      setWebPushSubscribed(false);
    }
  }, []);

  useEffect(() => {
    void refreshNotificationPermission();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshNotificationPermission();
    });
    return () => subscription.remove();
  }, [refreshNotificationPermission]);

  const updateReminderPreference = (key: 'sessionReminders' | 'taskReminders' | 'dailySummary', value: boolean) => {
    if (key === 'sessionReminders') updatePreferences({ sessionReminders: value });
    else if (key === 'taskReminders') updatePreferences({ taskReminders: value });
    else updatePreferences({ dailySummary: value });
  };

  const handleReminderToggle = async (key: 'sessionReminders' | 'taskReminders' | 'dailySummary', value: boolean) => {
    if (Platform.OS === 'web') {
      updateReminderPreference(key, value);

      if (!value) {
        const nextPreferences = { ...preferences, [key]: false };
        const remindersRemain = nextPreferences.sessionReminders
          || nextPreferences.taskReminders
          || nextPreferences.dailySummary;
        if (!remindersRemain) {
          setNotificationBusy(true);
          try {
            await disableWebPush();
            setWebPushSubscribed(false);
          } catch (error) {
            console.error('[web-push] could not disable browser notifications:', error);
            Alert.alert('Could not disable notifications', error instanceof Error ? error.message : 'Please try again.');
          } finally {
            setNotificationBusy(false);
          }
        }
        return;
      }

      if (!user || isGuest) {
        Alert.alert('Sign in required', 'Your reminder preference is saved, but web push requires a signed-in Cadence account.');
        return;
      }

      setNotificationBusy(true);
      try {
        const enabled = await enableWebPush(user.id);
        await refreshNotificationPermission();
        if (!enabled) {
          Alert.alert('Notifications are off', 'Allow browser notifications for Cadence to receive reminders.');
        }
      } catch (error) {
        console.error('[web-push] could not enable browser notifications:', error);
        Alert.alert('Could not enable notifications', error instanceof Error ? error.message : 'Please try again.');
      } finally {
        setNotificationBusy(false);
      }
      return;
    }

    if (!value) {
      updateReminderPreference(key, false);
      return;
    }

    setNotificationBusy(true);
    try {
      const granted = await requestReminderPermission();
      await refreshNotificationPermission();
      if (!granted) {
        Alert.alert(
          'Notifications are off',
          'Allow notifications in your device settings to receive Cadence reminders.',
        );
        return;
      }
      updateReminderPreference(key, true);
    } catch (error) {
      console.error('[notifications] permission request failed:', error);
      Alert.alert('Could not enable notifications', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setNotificationBusy(false);
    }
  };

  const handleNotificationSettings = async () => {
    if (Platform.OS === 'web') {
      if (notificationPermission === 'unsupported') {
        Alert.alert('Web push unavailable', 'Use a supported browser over HTTPS to receive push notifications.');
        return;
      }
      if (notificationPermission === 'denied') {
        Alert.alert('Notifications are blocked', 'Allow notifications for Cadence in your browser’s site settings, then try again.');
        return;
      }
      if (!user || isGuest) {
        Alert.alert('Sign in required', 'Sign in to a Cadence account before enabling web push notifications.');
        return;
      }

      setNotificationBusy(true);
      try {
        const enabled = await enableWebPush(user.id);
        await refreshNotificationPermission();
        if (!enabled) {
          Alert.alert('Notifications are off', 'Allow browser notifications for Cadence to receive reminders.');
        }
      } catch (error) {
        console.error('[web-push] subscription setup failed:', error);
        Alert.alert('Could not enable notifications', error instanceof Error ? error.message : 'Please try again.');
      } finally {
        setNotificationBusy(false);
      }
      return;
    }

    if (notificationPermission === 'denied' || notificationPermission === 'granted') {
      try {
        await Linking.openSettings();
      } catch (error) {
        console.error('[notifications] could not open device settings:', error);
        Alert.alert('Could not open settings', 'Please enable notifications from your device settings.');
      }
      return;
    }

    setNotificationBusy(true);
    try {
      const granted = await requestReminderPermission();
      await refreshNotificationPermission();
      if (!granted) {
        Alert.alert(
          'Notifications are off',
          'Allow notifications in your device settings to receive Cadence reminders.',
        );
      } else {
        await reconcileReminderSchedule(preferences, tasks, sessions);
      }
    } catch (error) {
      console.error('[notifications] permission request failed:', error);
      Alert.alert('Could not enable notifications', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setNotificationBusy(false);
    }
  };

  const openProfile = () => {
    setName(profile.name);
    setSchool(profile.school);
    setShowProfile(true);
  };

  const saveProfile = () => {
    updateProfile({ name: name.trim(), school: school.trim() });
    setShowProfile(false);
  };

  const openAuth = (mode: AuthMode = 'signin') => {
    setAuthMode(mode);
    setAuthError('');
    setAuthNotice('');
    setPassword('');
    setEmail(user?.email ?? '');
    setShowAuth(true);
  };

  const submitAuth = async () => {
    setAuthError('');
    setAuthNotice('');
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Enter a valid email address.');
      return;
    }
    if (password.length < 6 || password.length > 72) {
      setAuthError('Password must be between 6 and 72 characters.');
      return;
    }
    if (authMode === 'signup' && !name.trim()) {
      setAuthError('Enter your name to create an account.');
      return;
    }

    setBusy(true);
    try {
      if (authMode === 'signup') {
        const { needsConfirmation } = await signUp(cleanEmail, password, name.trim().slice(0, 60));
        if (needsConfirmation) {
          setAuthMode('signin');
          setPassword('');
          setAuthNotice(`We sent a confirmation link to ${cleanEmail}. Confirm it, then sign in.`);
          return;
        }
      } else {
        await signIn(cleanEmail, password);
      }
      setShowAuth(false);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not complete sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert(isGuest ? 'Leave guest mode?' : 'Sign out?', 'Your focus data stays saved on this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: isGuest ? 'Leave guest mode' : 'Sign out',
        style: 'destructive',
        onPress: () => {
          void signOut().catch((error: unknown) => {
            Alert.alert('Could not sign out', error instanceof Error ? error.message : 'Please try again.');
          });
        },
      },
    ]);
  };

  return (
    <Page>
      <Text style={{ color: colors.white, fontFamily: fonts.display, fontSize: 32 }}>Profile</Text>
      <Text style={{ marginTop: 5, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 13 }}>Make your focus routine yours.</Text>

      <GlassCard padding={17} style={{ marginTop: 22 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
          <Avatar value={profile.avatarUrl} size={62} borderRadius={21} alt="Your profile avatar" />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ color: colors.white, fontFamily: fonts.script, fontSize: 31 }}>
              {profile.name || user?.name || 'Your name'}
            </Text>
            <Text numberOfLines={1} style={{ marginTop: 1, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>
              {profile.school || profile.email || (isGuest ? 'Guest account' : user?.email || 'Cadence member')}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit profile" onPress={openProfile} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.06)' }}>
            <UserRound color={colors.neutral[300]} size={16} />
          </Pressable>
        </View>
        <View style={{ marginTop: 15, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Flame color={colors.ember[400]} size={13} />
          <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 10 }}>{currentStreak} day streak</Text>
          <Text style={{ color: colors.neutral[600] }}>·</Text>
          <Text style={{ color: colors.neutral[400], fontFamily: fonts.numeric, fontSize: 10 }}>{totalMinutes} min focused</Text>
          <Text style={{ color: colors.neutral[600] }}>·</Text>
          <Text style={{ color: colors.neutral[400], fontFamily: fonts.numeric, fontSize: 10 }}>{completedSessions} sessions</Text>
        </View>
      </GlassCard>

      <GlassCard padding={0} style={{ marginTop: 16, overflow: 'hidden' }}>
        <View style={{ padding: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
            <View>
              <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9, fontWeight: '700', letterSpacing: 2 }}>FOCUS LEVEL</Text>
              <View style={{ marginTop: 7, flexDirection: 'row', alignItems: 'baseline', gap: 9 }}>
                <Text style={{ color: colors.white, fontFamily: fonts.numeric, fontSize: 40, lineHeight: 44 }}>{String(level.level).padStart(2, '0')}</Text>
                <Text style={{ color: colors.neutral[300], fontFamily: fonts.display, fontSize: 19 }}>{level.title}</Text>
              </View>
            </View>
            <View style={{ maxWidth: '44%', alignItems: 'flex-end', marginTop: 2 }}>
              <Text style={{ color: colors.neutral[600], fontFamily: fonts.sans, fontSize: 8, fontWeight: '700', letterSpacing: 1.4 }}>
                {level.level < 99 ? `NEXT · ${String(level.level + 1).padStart(2, '0')}` : 'HIGHEST LEVEL'}
              </Text>
              {level.level < 99 && <Text style={{ marginTop: 5, color: colors.neutral[300], fontFamily: fonts.display, fontSize: 13 }}>Keep your rhythm</Text>}
            </View>
          </View>
          <View style={{ height: 7, marginTop: 18, overflow: 'hidden', borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.07)' }}>
            <View style={{ width: `${Math.round(level.progress * 100)}%`, height: '100%', borderRadius: 4, backgroundColor: colors.ember[400] }} />
          </View>
          <View style={{ marginTop: 8, flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ color: colors.neutral[300], fontFamily: fonts.numeric, fontSize: 10 }}>{level.xpIntoLevel} / {level.xpForNextLevel} XP</Text>
            <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9 }}>{level.level < 99 ? `${xpToNextLevel} XP to next level` : 'All levels complete'}</Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showBadges }}
          onPress={() => setShowBadges((expanded) => !expanded)}
          style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)', paddingHorizontal: 18 }}
        >
          <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11 }}>
            Badges <Text style={{ color: colors.neutral[600] }}>{earnedBadges} / {badges.length} earned</Text>
          </Text>
          <ChevronDown color={colors.neutral[500]} size={15} style={{ transform: [{ rotate: showBadges ? '180deg' : '0deg' }] }} />
        </Pressable>
        {showBadges && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)', padding: 13 }}>
            {badges.map((badge) => (
              <View key={badge.name} style={{ minWidth: '46%', flexGrow: 1, borderRadius: 12, borderWidth: 1, borderColor: badge.earned ? 'rgba(251,146,60,0.24)' : 'rgba(255,255,255,0.06)', backgroundColor: badge.earned ? 'rgba(245,158,11,0.08)' : 'rgba(255,255,255,0.025)', paddingHorizontal: 10, paddingVertical: 9 }}>
                <Text style={{ color: badge.earned ? colors.ember[300] : colors.neutral[400], fontFamily: fonts.sans, fontSize: 10, fontWeight: '600' }}>{badge.name}</Text>
                <Text style={{ marginTop: 3, color: colors.neutral[600], fontFamily: fonts.numeric, fontSize: 9 }}>{Math.min(badge.value, badge.target)} / {badge.target}</Text>
              </View>
            ))}
          </View>
        )}
      </GlassCard>

      {!FREE_LAUNCH && (
        <GlassCard padding={0} style={{ marginTop: 13, overflow: 'hidden' }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/paywall')}
            style={{ minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 15 }}
          >
            <View style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: 'rgba(245,158,11,0.14)' }}>
              <Crown color={colors.ember[300]} size={17} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 12, fontWeight: '700' }}>
                {isPro ? 'Cadence Pro' : 'Explore Cadence Pro'}
              </Text>
              <Text style={{ marginTop: 3, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>
                {isPro ? 'Your premium focus tools are unlocked' : 'Unlock premium sounds and distraction planning'}
              </Text>
            </View>
            <ChevronRight color={colors.neutral[500]} size={16} />
          </Pressable>
        </GlassCard>
      )}

      <View style={{ marginTop: 25 }}>
        <Text style={{ marginHorizontal: 4, marginBottom: 10, color: colors.white, fontFamily: fonts.sans, fontSize: 14, fontWeight: '600' }}>Focus preferences</Text>
        <GlassCard padding={0} style={{ overflow: 'hidden' }}>
          <OptionRow title="Default session" options={[15, 25, 50, 90]} value={preferences.defaultDuration} suffix="m" onSelect={(value) => updatePreferences({ defaultDuration: value })} />
          <Divider />
          <OptionRow title="Break length" options={[5, 10, 15]} value={preferences.breakLength} suffix="m" onSelect={(value) => updatePreferences({ breakLength: value })} />
          <Divider />
          <ToggleRow title="Auto-start breaks" description="Begin a break when a focus session ends." icon={Play} value={preferences.autoStartBreaks} onChange={(value) => updatePreferences({ autoStartBreaks: value })} />
          <Divider />
          <OptionRow title="Daily focus goal" options={[30, 60, 90, 120]} value={preferences.dailyGoalMinutes} suffix="m" onSelect={(value) => updatePreferences({ dailyGoalMinutes: value })} />
        </GlassCard>
      </View>

      <View style={{ marginTop: 24 }}>
        <Text style={{ marginHorizontal: 4, marginBottom: 10, color: colors.white, fontFamily: fonts.sans, fontSize: 14, fontWeight: '600' }}>Reminders</Text>
        <GlassCard padding={0} style={{ overflow: 'hidden' }}>
          <ToggleRow title="Session reminders" description="At 4 PM if you haven't focused today." icon={Bell} value={preferences.sessionReminders} disabled={notificationBusy} onChange={(value) => void handleReminderToggle('sessionReminders', value)} />
          <Divider />
          <ToggleRow title="Task reminders" description="At 4 PM for overdue or due-today tasks." icon={Target} value={preferences.taskReminders} disabled={notificationBusy} onChange={(value) => void handleReminderToggle('taskReminders', value)} />
          <Divider />
          <ToggleRow title="Daily summary" description="At 6 PM when you have focus sessions today." icon={BookOpen} value={preferences.dailySummary} disabled={notificationBusy} onChange={(value) => void handleReminderToggle('dailySummary', value)} />
        </GlassCard>
        {Platform.OS === 'web' ? (
          <>
            <Text style={{ marginTop: 7, marginHorizontal: 4, color: colors.neutral[600], fontFamily: fonts.sans, fontSize: 10, lineHeight: 16 }}>
              {notificationPermission === 'checking'
                ? 'Checking browser notification support…'
                : notificationPermission === 'error'
                  ? 'Could not check browser notification support. Try again.'
                  : notificationPermission === 'unsupported'
                    ? 'Web push requires a supported browser and a secure connection.'
                    : !webPushConfigured()
                      ? 'Web push is not configured for this deployment.'
                      : allRemindersOff
                        ? 'Turn on a reminder to receive push notifications in your browser.'
                        : notificationPermission === 'denied'
                          ? 'Notifications are blocked. Allow them for Cadence in your browser’s site settings.'
                          : webPushSubscribed
                            ? 'Web push is enabled on this browser.'
                            : !user || isGuest
                              ? 'Sign in to a Cadence account to receive browser push notifications.'
                              : 'Allow browser notifications to receive your reminders.'}
            </Text>
            {!allRemindersOff && user && !isGuest && !webPushSubscribed && notificationPermission !== 'unsupported' && webPushConfigured() && (
              <Pressable
                accessibilityRole="button"
                disabled={notificationBusy || notificationPermission === 'checking'}
                onPress={() => void handleNotificationSettings()}
                style={{ marginTop: 9, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(251,146,60,0.25)', backgroundColor: 'rgba(245,158,11,0.08)', paddingHorizontal: 14, paddingVertical: 12, opacity: notificationBusy || notificationPermission === 'checking' ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.ember[300], fontFamily: fonts.sans, fontSize: 11, fontWeight: '700' }}>
                  {notificationBusy ? 'Setting up…' : notificationPermission === 'denied' ? 'How to allow notifications' : 'Enable web notifications'}
                </Text>
              </Pressable>
            )}
          </>
        ) : (
          <>
            <Text style={{ marginTop: 7, marginHorizontal: 4, color: colors.neutral[600], fontFamily: fonts.sans, fontSize: 10, lineHeight: 16 }}>
              {notificationPermission === 'granted'
                ? 'Reminders are scheduled locally and only fire when their conditions are met.'
                : notificationPermission === 'denied'
                  ? 'Notifications are blocked. Allow them in device settings to receive reminders.'
                  : notificationPermission === 'error'
                    ? 'Could not check notification permission. Try again below.'
                    : 'Allow notifications on this device to receive your reminders.'}
            </Text>
            {!allRemindersOff && (
              <Pressable
                accessibilityRole="button"
                disabled={notificationBusy || notificationPermission === 'checking'}
                onPress={() => void handleNotificationSettings()}
                style={{ marginTop: 9, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(251,146,60,0.25)', backgroundColor: 'rgba(245,158,11,0.08)', paddingHorizontal: 14, paddingVertical: 12, opacity: notificationBusy || notificationPermission === 'checking' ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.ember[300], fontFamily: fonts.sans, fontSize: 11, fontWeight: '700' }}>
                  {notificationBusy ? 'Checking…' : notificationPermission === 'denied' || notificationPermission === 'granted' ? 'Manage device notifications' : 'Enable device notifications'}
                </Text>
              </Pressable>
            )}
          </>
        )}
      </View>

      <View style={{ marginTop: 24 }}>
        <Text style={{ marginHorizontal: 4, marginBottom: 10, color: colors.white, fontFamily: fonts.sans, fontSize: 14, fontWeight: '600' }}>Focus shield</Text>
        <GlassCard padding={0} style={{ overflow: 'hidden' }}>
          <ToggleRow title="Stay off distractions" description="Keep focus mode aware of interruptions." icon={ShieldCheck} value={preferences.blockDuringFocus} onChange={(value) => updatePreferences({ blockDuringFocus: value })} />
          <Divider />
          <ToggleRow title="Strict mode" description="Don't allow ending a session early." icon={LockKeyhole} value={preferences.strictMode} onChange={(value) => updatePreferences({ strictMode: value })} />
          <Divider />
          <Pressable onPress={() => router.push('/blocking')} style={{ minHeight: 65, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)' }}>
              <CalendarClock color={colors.neutral[300]} size={16} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 12, fontWeight: '600' }}>Distraction plan</Text>
              <Text style={{ marginTop: 3, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>
                {!FREE_LAUNCH && !isPro ? 'Advanced planning with Cadence Pro' : 'Plan reminders by schedule, app, or website'}
              </Text>
            </View>
            <ChevronRight color={colors.neutral[500]} size={16} />
          </Pressable>
        </GlassCard>
      </View>

      <View style={{ marginTop: 24, marginBottom: 20 }}>
        <Text style={{ marginHorizontal: 4, marginBottom: 10, color: colors.white, fontFamily: fonts.sans, fontSize: 14, fontWeight: '600' }}>Account</Text>
        <GlassCard padding={0} style={{ overflow: 'hidden' }}>
          {(isGuest || !user ? [
            {
              title: 'Sign in or create account',
              detail: isConfigured ? 'Sync your focus data across devices' : 'Add Supabase credentials to enable accounts',
              icon: LogIn,
              onPress: () => openAuth(),
            },
          ] : [
            {
              title: 'Sync now',
              detail: syncError ? 'Last sync failed — tap to retry' : `Signed in as ${user.email}`,
              icon: Check,
              onPress: () => { void syncNow(); },
            },
          ]).map(({ title, detail, icon: Icon, onPress }) => (
            <Pressable key={title} onPress={onPress} style={{ minHeight: 67, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)' }}>
                <Icon color={colors.neutral[300]} size={16} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 12, fontWeight: '600' }}>{title}</Text>
                <Text numberOfLines={1} style={{ marginTop: 3, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>{detail}</Text>
              </View>
              <ChevronRight color={colors.neutral[500]} size={16} />
            </Pressable>
          ))}
          {(isGuest || !user) && (
            <>
              <Divider />
              <Pressable
                onPress={() => {
                  void continueAsGuest().catch((error: unknown) => Alert.alert('Could not continue as guest', error instanceof Error ? error.message : 'Please try again.'));
                }}
                style={{ minHeight: 58, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 12 }}
              >
                <Coffee color={colors.neutral[400]} size={16} />
                <Text style={{ flex: 1, color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 12 }}>Continue as guest</Text>
                <ChevronRight color={colors.neutral[500]} size={16} />
              </Pressable>
            </>
          )}
          {user && (
            <>
              <Divider />
              <Pressable onPress={handleSignOut} style={{ minHeight: 58, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <LogOut color={colors.neutral[400]} size={16} />
                <Text style={{ flex: 1, color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 12 }}>{isGuest ? 'Leave guest mode' : 'Sign out'}</Text>
                <ChevronRight color={colors.neutral[500]} size={16} />
              </Pressable>
            </>
          )}
        </GlassCard>
        {syncError ? <Text style={{ marginTop: 7, marginHorizontal: 4, color: colors.ember[300], fontFamily: fonts.sans, fontSize: 10 }}>{syncError}</Text> : null}
      </View>

      <View style={{ marginBottom: 20, flexDirection: 'row', justifyContent: 'center', gap: 20 }}>
        <Pressable accessibilityRole="link" onPress={() => router.push('/privacy')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 }}>
          <FileText color={colors.neutral[500]} size={13} />
          <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>Privacy</Text>
        </Pressable>
        <Pressable accessibilityRole="link" onPress={() => router.push('/terms')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 }}>
          <FileText color={colors.neutral[500]} size={13} />
          <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>Terms</Text>
        </Pressable>
      </View>

      <Modal visible={showProfile} transparent animationType="slide" onRequestClose={() => setShowProfile(false)}>
        <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.64)' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={{ padding: 22, paddingBottom: 34, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.ink[900], borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <View>
                <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9, fontWeight: '700', letterSpacing: 2 }}>YOUR DETAILS</Text>
                <Text style={{ marginTop: 4, color: colors.white, fontFamily: fonts.display, fontSize: 24 }}>Edit profile</Text>
              </View>
              <Pressable accessibilityLabel="Close edit profile" onPress={() => setShowProfile(false)} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.06)' }}>
                <X color={colors.neutral[300]} size={17} />
              </Pressable>
            </View>
            <TextInput value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={colors.neutral[600]} maxLength={60} style={{ ...surfaces.inset, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, color: colors.white, fontFamily: fonts.sans, fontSize: 14 }} />
            <TextInput value={school} onChangeText={setSchool} placeholder="School (optional)" placeholderTextColor={colors.neutral[600]} maxLength={80} style={{ ...surfaces.inset, marginTop: 10, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, color: colors.white, fontFamily: fonts.sans, fontSize: 14 }} />
            <Pressable onPress={saveProfile} style={{ marginTop: 16, alignItems: 'center', borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingVertical: 15 }}>
              <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 14, fontWeight: '700' }}>Save profile</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={showAuth} transparent animationType="slide" onRequestClose={() => setShowAuth(false)}>
        <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.64)' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
            <View style={{ padding: 22, paddingBottom: 34, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.ink[900], borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                <View>
                  <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9, fontWeight: '700', letterSpacing: 2 }}>YOUR FOCUS, IN SYNC</Text>
                  <Text style={{ marginTop: 4, color: colors.white, fontFamily: fonts.display, fontSize: 24 }}>{authMode === 'signin' ? 'Welcome back' : 'Create account'}</Text>
                </View>
                <Pressable accessibilityLabel="Close account form" onPress={() => setShowAuth(false)} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.06)' }}>
                  <X color={colors.neutral[300]} size={17} />
                </Pressable>
              </View>
              {!isConfigured ? (
                <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 12, lineHeight: 19 }}>
                  Accounts need Supabase configuration. You can keep using Cadence as a guest; your data remains saved on this device.
                </Text>
              ) : (
                <>
                  <View style={{ flexDirection: 'row', padding: 4, borderRadius: radii.pill, backgroundColor: 'rgba(255,255,255,0.05)' }}>
                    {(['signin', 'signup'] as const).map((mode) => (
                      <Pressable key={mode} accessibilityRole="button" accessibilityState={{ selected: authMode === mode }} onPress={() => { setAuthMode(mode); setAuthError(''); setAuthNotice(''); }} style={{ flex: 1, alignItems: 'center', borderRadius: radii.pill, backgroundColor: authMode === mode ? colors.ink[700] : 'transparent', paddingVertical: 10 }}>
                        <Text style={{ color: authMode === mode ? colors.white : colors.neutral[400], fontFamily: fonts.sans, fontSize: 12, fontWeight: '600' }}>{mode === 'signin' ? 'Sign in' : 'Sign up'}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {authMode === 'signup' && (
                    <TextInput value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={colors.neutral[600]} maxLength={60} autoComplete="name" style={{ ...surfaces.inset, marginTop: 14, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, color: colors.white, fontFamily: fonts.sans, fontSize: 14 }} />
                  )}
                  <TextInput value={email} onChangeText={setEmail} placeholder="Email address" placeholderTextColor={colors.neutral[600]} autoCapitalize="none" keyboardType="email-address" autoComplete="email" maxLength={254} style={{ ...surfaces.inset, marginTop: 14, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, color: colors.white, fontFamily: fonts.sans, fontSize: 14 }} />
                  <TextInput value={password} onChangeText={setPassword} placeholder="Password (at least 6 characters)" placeholderTextColor={colors.neutral[600]} secureTextEntry autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'} maxLength={72} style={{ ...surfaces.inset, marginTop: 10, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, color: colors.white, fontFamily: fonts.sans, fontSize: 14 }} />
                  {authError ? <Text accessibilityRole="alert" style={{ marginTop: 11, color: '#f87171', fontFamily: fonts.sans, fontSize: 11 }}>{authError}</Text> : null}
                  {authNotice ? <Text style={{ marginTop: 11, color: '#86efac', fontFamily: fonts.sans, fontSize: 11, lineHeight: 17 }}>{authNotice}</Text> : null}
                  <Pressable disabled={busy} onPress={() => void submitAuth()} style={{ marginTop: 16, alignItems: 'center', borderRadius: radii.pill, backgroundColor: busy ? colors.ember[600] : colors.ember[500], paddingVertical: 15, opacity: busy ? 0.7 : 1 }}>
                    <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 14, fontWeight: '700' }}>
                      {busy ? 'Please wait…' : authMode === 'signin' ? 'Sign in' : 'Create account'}
                    </Text>
                  </Pressable>
                </>
              )}
              <Pressable onPress={() => setShowAuth(false)} style={{ alignItems: 'center', marginTop: 13, padding: 8 }}>
                <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>Continue without an account</Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </Page>
  );
}
