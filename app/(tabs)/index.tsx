import { useMemo } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right';
import Flame from 'lucide-react-native/icons/flame';
import Play from 'lucide-react-native/icons/play';
import Trophy from 'lucide-react-native/icons/trophy';
import { Page } from '../../src/components/Page';
import { GlassCard } from '../../src/components/GlassCard';
import { Avatar } from '../../src/components/Avatar';
import { colors, fonts, radii } from '../../src/theme';
import { useAppData } from '../../src/contexts/AppDataContext';
import { useSubscription } from '../../src/contexts/SubscriptionContext';
import { FREE_LAUNCH } from '../../src/lib/featureAccess';

function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const desktop = width >= 768;
  const salutation = useMemo(() => greeting(), []);
  const { profile, preferences, currentStreak, todayMinutes, weeklyData, tasks, setActiveTaskId } = useAppData();
  const { isPro } = useSubscription();
  const firstName = profile.name.trim().split(' ')[0] || 'there';
  const nextTask = tasks
    .filter((task) => !task.completed)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const goalProgress = Math.min(1, todayMinutes / Math.max(1, preferences.dailyGoalMinutes));
  const weekMax = Math.max(1, ...weeklyData.map((item) => item.minutes));
  const startTask = (taskId?: string) => {
    setActiveTaskId(taskId ?? null);
    router.push('/focus');
  };

  return (
    <Page contentStyle={{ paddingTop: desktop ? 40 : 24, paddingBottom: 48 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 26 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open profile and settings"
            onPress={() => router.push('/profile')}
            style={{
              width: 68,
              height: 68,
              borderRadius: 22,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.09)',
              backgroundColor: colors.ink[800],
            }}
          >
            <Avatar value={profile.avatarUrl} size={68} borderRadius={22} alt="Your profile avatar" />
          </Pressable>
          <View>
            <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 12 }}>{salutation}</Text>
            <Text style={{ marginTop: 1, color: colors.white, fontFamily: fonts.script, fontSize: 42, lineHeight: 46 }}>
              {firstName}
            </Text>
            <Text style={{ marginTop: 1, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>
              {!FREE_LAUNCH && isPro ? 'Pro member' : 'Your focus journey'}
            </Text>
          </View>
        </View>
        <View style={{ borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.08)', paddingLeft: 16, alignItems: 'flex-end' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Flame color={colors.ember[400]} size={17} />
            <Text style={{ color: colors.white, fontFamily: fonts.numeric, fontSize: 22 }}>{currentStreak}</Text>
          </View>
          <Text style={{ marginTop: 3, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9, letterSpacing: 1.4 }}>
            DAY STREAK
          </Text>
        </View>
      </View>

      <Pressable accessibilityRole="button" onPress={() => startTask()}>
        <GlassCard padding={20} style={{ borderRadius: radii.card, marginBottom: 24 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.03)' }}>
                <Play color={colors.white} size={17} fill={colors.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10, fontWeight: '700', letterSpacing: 2 }}>
                  FOCUS SESSION
                </Text>
                <Text style={{ marginTop: 5, color: colors.white, fontFamily: fonts.sans, fontSize: 16, fontWeight: '600' }}>
                  Deep work, {preferences.defaultDuration} min
                </Text>
              </View>
            </View>
            <View style={{ paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }}>
              <Text style={{ color: colors.neutral[300], fontFamily: fonts.numeric, fontSize: 11 }}>{preferences.defaultDuration} MIN</Text>
            </View>
          </View>
          <View style={{ marginTop: 24, flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 12 }}>Today’s goal</Text>
              <View style={{ height: 6, marginTop: 9, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.07)', overflow: 'hidden' }}>
                <View style={{ width: `${Math.round(goalProgress * 100)}%`, height: '100%', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.84)' }} />
              </View>
            </View>
            <Text style={{ color: colors.neutral[400], fontFamily: fonts.numeric, fontSize: 10 }}>
              {todayMinutes} / {preferences.dailyGoalMinutes} min
            </Text>
          </View>
        </GlassCard>
      </Pressable>

      <Pressable accessibilityRole="button" onPress={() => router.push('/leaderboard')} style={{ marginBottom: 24 }}>
        <GlassCard padding={15} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: 'rgba(245,158,11,0.12)' }}>
            <Trophy color={colors.ember[300]} size={17} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 12, fontWeight: '600' }}>Weekly leaderboard</Text>
            <Text style={{ marginTop: 3, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>See where your focus takes you</Text>
          </View>
          <ArrowUpRight color={colors.neutral[500]} size={15} />
        </GlassCard>
      </Pressable>

      <View style={{ flexDirection: desktop ? 'row' : 'column', gap: 24 }}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 15, fontWeight: '700' }}>This week</Text>
            <Pressable onPress={() => router.push('/insights')} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 12 }}>Details</Text>
              <ArrowUpRight color={colors.neutral[500]} size={14} />
            </Pressable>
          </View>
          <GlassCard padding={16}>
            <View style={{ height: 86, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 8 }}>
              {weeklyData.map((item) => (
                <View key={item.day} style={{ alignItems: 'center', gap: 8 }}>
                  <View style={{
                    width: 18,
                    height: Math.max(5, Math.round((item.minutes / weekMax) * 42)),
                    borderRadius: 8,
                    backgroundColor: item.minutes > 0 ? colors.ember[400] : 'rgba(255,255,255,0.08)',
                  }} />
                  <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>{item.day.slice(0, 1)}</Text>
                </View>
              ))}
            </View>
          </GlassCard>
        </View>

        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 15, fontWeight: '700' }}>Up next</Text>
            <Pressable onPress={() => router.push('/planner')}>
              <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 12 }}>All tasks  ›</Text>
            </Pressable>
          </View>
          <Pressable onPress={() => nextTask ? startTask(nextTask.id) : router.push('/planner')}>
            <GlassCard padding={18}>
              <Text style={{ color: nextTask ? colors.white : colors.neutral[400], fontFamily: fonts.sans, fontSize: 13, fontWeight: nextTask ? '600' : '400' }}>
                {nextTask?.title ?? 'Nothing on your plan yet.'}
              </Text>
              <Text style={{ marginTop: 6, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>
                {nextTask ? `${nextTask.subject} · ${nextTask.completedPomodoros}/${nextTask.estimatedPomodoros} sessions` : 'Add your first task'}
              </Text>
            </GlassCard>
          </Pressable>
        </View>
      </View>
    </Page>
  );
}
