import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Flame from 'lucide-react-native/icons/flame';
import Lightbulb from 'lucide-react-native/icons/lightbulb';
import Play from 'lucide-react-native/icons/play';
import Trophy from 'lucide-react-native/icons/trophy';
import { Page } from '../../src/components/Page';
import { GlassCard } from '../../src/components/GlassCard';
import { GlassSurface } from '../../src/components/GlassSurface';
import { Avatar } from '../../src/components/Avatar';
import { useAppData } from '../../src/contexts/AppDataContext';
import { useAuth } from '../../src/contexts/AuthContext';
import { colors, fonts, radii } from '../../src/theme';
import { getWeeklyLeaderboard, LeaderboardEntry } from '../../src/lib/leaderboard';
import { getFocusLevel } from '../../src/lib/gamification';

const focusTips = [
  'Try working in focused blocks with short breaks between them.',
  'Write down the one thing you want to finish before you start the timer.',
  'Break a large task into a small next step you can finish in one session.',
  'Keep a note nearby for unrelated thoughts so you can return to your task.',
  'After a session, jot down what you finished and where to pick up next time.',
];

function formatFocusTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
}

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
  const { profile, preferences, currentStreak, todayMinutes, weeklyData, tasks, sessions, setActiveTaskId } = useAppData();
  const { user, isGuest, isConfigured } = useAuth();
  const [leaderboardEntries, setLeaderboardEntries] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState(false);
  const [tipIndex, setTipIndex] = useState(() => Math.floor(Date.now() / 86400000) % focusTips.length);
  const salutation = useMemo(() => greeting(), []);
  const firstName = profile.name.trim().split(' ')[0] || 'there';
  const level = useMemo(() => getFocusLevel(sessions), [sessions]);
  const todaysTasks = tasks
    .filter((task) => !task.completed)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 3);
  const totalWeekMinutes = weeklyData.reduce((sum, day) => sum + day.minutes, 0);
  const weekMax = Math.max(1, ...weeklyData.map((day) => day.minutes));
  const goalProgress = Math.min(1, todayMinutes / Math.max(1, preferences.dailyGoalMinutes));

  useEffect(() => {
    let active = true;
    if (!user || isGuest || !isConfigured) {
      setLeaderboardEntries([]);
      setLeaderboardLoading(false);
      setLeaderboardError(false);
      return;
    }
    setLeaderboardLoading(true);
    setLeaderboardError(false);
    void getWeeklyLeaderboard()
      .then((entries) => {
        if (active) setLeaderboardEntries(entries.slice(0, 3));
      })
      .catch((error: unknown) => {
        console.error('[leaderboard] home preview failed:', error);
        if (active) setLeaderboardError(true);
      })
      .finally(() => {
        if (active) setLeaderboardLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, isGuest, isConfigured]);

  const startFocusOnTask = (taskId?: string) => {
    setActiveTaskId(taskId ?? null);
    router.push('/focus');
  };
  const activeTip = focusTips[tipIndex];

  return (
    <Page contentStyle={{ paddingTop: desktop ? 40 : 24, paddingBottom: 48 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open profile and settings"
            onPress={() => router.push('/profile')}
            style={{ width: 68, height: 68, flexShrink: 0, borderRadius: 22 }}
          >
            <Avatar value={profile.avatarUrl} size={68} borderRadius={22} alt="Your profile avatar" />
          </Pressable>
          <View style={{ minWidth: 0, flex: 1 }}>
            <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 12 }}>{salutation}</Text>
            <Text numberOfLines={1} style={{ marginTop: 1, color: colors.white, fontFamily: fonts.script, fontSize: 42, lineHeight: 46 }}>
              {firstName}
            </Text>
            <Text numberOfLines={1} style={{ marginTop: 1, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>
              Level {level.level} <Text style={{ color: colors.neutral[600] }}>·</Text> {level.title}
            </Text>
          </View>
        </View>
        <View style={{ borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.08)', paddingLeft: 14, alignItems: 'flex-end' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Flame color={colors.ember[400]} size={16} />
            <Text style={{ color: colors.white, fontFamily: fonts.numeric, fontSize: 21 }}>{currentStreak}</Text>
          </View>
          <Text style={{ marginTop: 3, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9, letterSpacing: 1.4 }}>
            DAY STREAK
          </Text>
        </View>
      </View>

      <Pressable accessibilityRole="button" accessibilityLabel={`Start a ${preferences.defaultDuration}-minute focus session`} onPress={() => startFocusOnTask()}>
        <GlassCard padding={20} style={{ borderRadius: radii.card, marginBottom: 24 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, flex: 1 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.03)' }}>
                <Play color={colors.white} size={16} fill={colors.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10, fontWeight: '700', letterSpacing: 2 }}>FOCUS SESSION</Text>
                <Text numberOfLines={1} style={{ marginTop: 5, color: colors.white, fontFamily: fonts.sans, fontSize: 16, fontWeight: '600' }}>
                  Deep work, {preferences.defaultDuration} min
                </Text>
              </View>
            </View>
            <View style={{ paddingHorizontal: 11, paddingVertical: 7, borderRadius: radii.pill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }}>
              <Text style={{ color: colors.neutral[300], fontFamily: fonts.numeric, fontSize: 10 }}>{preferences.defaultDuration} MIN</Text>
            </View>
          </View>
          <View style={{ marginTop: 22, flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 12 }}>Today’s goal</Text>
              <View style={{ height: 6, marginTop: 9, overflow: 'hidden', borderRadius: radii.pill, backgroundColor: 'rgba(255,255,255,0.07)' }}>
                <View style={{ width: `${Math.round(goalProgress * 100)}%`, height: '100%', borderRadius: radii.pill, backgroundColor: 'rgba(255,255,255,0.84)' }} />
              </View>
            </View>
            <Text style={{ color: colors.neutral[400], fontFamily: fonts.numeric, fontSize: 10 }}>{todayMinutes} / {preferences.dailyGoalMinutes} min</Text>
          </View>
        </GlassCard>
      </Pressable>

      <View style={{ flexDirection: desktop ? 'row' : 'column', gap: 24 }}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 15, fontWeight: '700' }}>This week</Text>
            <Pressable onPress={() => router.push('/insights')} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 12 }}>Details</Text>
              <ArrowRight color={colors.neutral[500]} size={13} />
            </Pressable>
          </View>
          <GlassCard padding={16}>
            <Text style={{ color: colors.white, fontFamily: fonts.display, fontSize: 19, fontWeight: '600' }}>
              {Math.floor(totalWeekMinutes / 60)}<Text style={{ color: colors.neutral[500], fontSize: 13 }}>h</Text> {totalWeekMinutes % 60}<Text style={{ color: colors.neutral[500], fontSize: 13 }}>m</Text>
              <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11, fontWeight: '400' }}> focused this week</Text>
            </Text>
            <View style={{ height: 84, marginTop: 14, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 7 }}>
              {weeklyData.map((item, index) => {
                const isCurrentDay = index === weeklyData.length - 1;
                return (
                  <View key={item.day} style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', gap: 7 }}>
                    <View style={{ width: '100%', height: `${Math.max(4, Math.round((item.minutes / weekMax) * 100))}%`, borderRadius: radii.pill, backgroundColor: item.minutes > 0 || isCurrentDay ? colors.ember[400] : 'rgba(255,255,255,0.1)' }} />
                    <Text style={{ color: isCurrentDay ? colors.ember[400] : colors.neutral[500], fontFamily: fonts.sans, fontSize: 9, fontWeight: isCurrentDay ? '700' : '400' }}>{item.day.slice(0, 1)}</Text>
                  </View>
                );
              })}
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
          {todaysTasks.length > 0 ? (
            <View style={{ gap: 8 }}>
              {todaysTasks.map((task) => (
                <Pressable key={task.id} onPress={() => startFocusOnTask(task.id)} style={{ position: 'relative', overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: radii.panel, paddingHorizontal: 13, paddingVertical: 12 }}>
                  <GlassSurface pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: radii.panel, elevation: 0, shadowOpacity: 0 }} />
                  <View style={{ width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: colors.neutral[500] }} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 12 }}>{task.title}</Text>
                    <Text style={{ marginTop: 3, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>{task.subject} · {task.completedPomodoros}/{task.estimatedPomodoros} sessions</Text>
                  </View>
                  <Play color={colors.neutral[500]} size={14} />
                </Pressable>
              ))}
            </View>
          ) : (
            <Pressable onPress={() => router.push('/planner')}>
              <GlassCard padding={18}>
                <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 13 }}>Nothing on your plan yet.</Text>
                <Text style={{ marginTop: 6, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>Add your first task</Text>
              </GlassCard>
            </Pressable>
          )}
        </View>
      </View>

      <View style={{ marginTop: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 15, fontWeight: '700' }}>Top ranks</Text>
          <Pressable onPress={() => router.push('/leaderboard')} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 12 }}>View leagues</Text>
            <ChevronRight color={colors.neutral[500]} size={14} />
          </Pressable>
        </View>
        <GlassCard padding={14}>
          {leaderboardLoading ? (
            <View style={{ minHeight: 78, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 }}>
              <ActivityIndicator size="small" color={colors.ember[400]} />
              <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 12 }}>Loading…</Text>
            </View>
          ) : !user || isGuest || !isConfigured || leaderboardEntries.length === 0 ? (
            <View style={{ paddingVertical: 12, alignItems: 'center' }}>
              <Trophy color={colors.ember[300]} size={18} />
              <Text style={{ marginTop: 9, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 12, textAlign: 'center' }}>
                {leaderboardError ? 'Couldn’t refresh the leaderboard. Try again shortly.' : 'Sign in and opt in to see this week’s top focus ranks.'}
              </Text>
              <Pressable onPress={() => router.push('/leaderboard')} style={{ marginTop: 11, borderRadius: radii.pill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(255,255,255,0.04)', paddingHorizontal: 14, paddingVertical: 8 }}>
                <Text style={{ color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 10, fontWeight: '600' }}>Explore weekly leagues</Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: 7 }}>
              {leaderboardEntries.map((entry) => (
                <View key={`${entry.rank}-${entry.alias}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.04)', paddingHorizontal: 10, paddingVertical: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
                    <View style={{ width: 26, height: 26, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: entry.rank === 1 ? 'rgba(252,211,77,0.14)' : 'rgba(245,158,11,0.12)' }}>
                      <Text style={{ color: entry.rank === 1 ? '#fcd34d' : colors.ember[300], fontFamily: fonts.numeric, fontSize: 10, fontWeight: '700' }}>{entry.rank}</Text>
                    </View>
                    <Avatar value={entry.avatarUrl} size={30} borderRadius={15} alt={entry.alias} />
                    <Text numberOfLines={1} style={{ flex: 1, color: colors.white, fontFamily: fonts.sans, fontSize: 12 }}>{entry.alias}{entry.isCurrentUser ? ' (you)' : ''}</Text>
                  </View>
                  <Text style={{ color: colors.neutral[300], fontFamily: fonts.numeric, fontSize: 11 }}>{formatFocusTime(entry.focusSeconds)}</Text>
                </View>
              ))}
            </View>
          )}
        </GlassCard>
      </View>

      <GlassCard padding={15} style={{ marginTop: 24, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: 'rgba(251,146,60,0.12)' }}>
            <Lightbulb color={colors.ember[400]} size={16} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 11, fontWeight: '700', letterSpacing: 0.8 }}>INSIGHT TIP</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={{ color: colors.neutral[500], fontFamily: fonts.numeric, fontSize: 9 }}>{String(tipIndex + 1).padStart(2, '0')} / {String(focusTips.length).padStart(2, '0')}</Text>
                <Pressable accessibilityLabel="Previous tip" onPress={() => setTipIndex((index) => (index + focusTips.length - 1) % focusTips.length)} hitSlop={8}>
                  <ChevronLeft color={colors.neutral[400]} size={16} />
                </Pressable>
                <Pressable accessibilityLabel="Next tip" onPress={() => setTipIndex((index) => (index + 1) % focusTips.length)} hitSlop={8}>
                  <ChevronRight color={colors.neutral[400]} size={16} />
                </Pressable>
              </View>
            </View>
            <Text style={{ marginTop: 9, color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 12, lineHeight: 19 }}>{activeTip}</Text>
            <View style={{ marginTop: 12, flexDirection: 'row', gap: 5 }}>
              {focusTips.map((tip, index) => (
                <Pressable key={tip} accessibilityLabel={`Show tip ${index + 1}`} onPress={() => setTipIndex(index)} style={{ width: index === tipIndex ? 18 : 6, height: 4, borderRadius: 2, backgroundColor: index === tipIndex ? colors.ember[400] : 'rgba(255,255,255,0.2)' }} />
              ))}
            </View>
          </View>
        </View>
      </GlassCard>
    </Page>
  );
}
