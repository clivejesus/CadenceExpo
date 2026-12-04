import { addDays, format, startOfWeek, subDays } from 'date-fns';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Page } from '../../src/components/Page';
import { GlassCard } from '../../src/components/GlassCard';
import { useAppData } from '../../src/contexts/AppDataContext';
import { colors, fonts, radii } from '../../src/theme';

type RangeDays = 7 | 30 | 90;

export default function InsightsScreen() {
  const { sessions, tasks, currentStreak, todayMinutes, preferences, weeklyData } = useAppData();
  const [rangeDays, setRangeDays] = useState<RangeDays>(7);

  const chartDays = useMemo(() => Array.from({ length: rangeDays }, (_, index) => {
    const date = subDays(new Date(), rangeDays - index - 1);
    const key = format(date, 'yyyy-MM-dd');
    const minutes = sessions
      .filter((session) => session.date === key && session.type === 'focus' && session.completed)
      .reduce((sum, session) => sum + session.durationMinutes, 0);
    return { date, label: format(date, rangeDays === 7 ? 'EEE' : 'd'), minutes };
  }), [rangeDays, sessions]);
  const totalMinutes = chartDays.reduce((sum, day) => sum + day.minutes, 0);
  const maxMinutes = Math.max(30, ...chartDays.map((day) => day.minutes));
  const focusedSessions = sessions.filter((session) => session.type === 'focus' && session.completed);
  const averageSession = focusedSessions.length
    ? Math.round(focusedSessions.reduce((sum, session) => sum + session.durationMinutes, 0) / focusedSessions.length)
    : 0;
  const taskSubjects = new Map(tasks.map((task) => [task.id, task.subject]));
  const subjectTotals = new Map<string, number>();
  for (const session of focusedSessions) {
    const subject = session.taskId ? taskSubjects.get(session.taskId) ?? 'Other' : 'Unassigned';
    subjectTotals.set(subject, (subjectTotals.get(subject) ?? 0) + session.durationMinutes);
  }
  const subjects = [...subjectTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const totalFocusedMinutes = focusedSessions.reduce((sum, session) => sum + session.durationMinutes, 0);
  const bestDay = chartDays.reduce<(typeof chartDays)[number] | null>(
    (best, day) => !best || day.minutes > best.minutes ? day : best,
    null,
  );
  const goalProgress = Math.min(100, Math.round((todayMinutes / preferences.dailyGoalMinutes) * 100));
  const weeklyMinutes = weeklyData.reduce((sum, day) => sum + day.minutes, 0);
  const longestStreak = useMemo(() => {
    const days = [...new Set(focusedSessions.map((session) => session.date))].sort();
    let best = 0;
    let run = 0;
    let previous: number | null = null;
    for (const day of days) {
      const [year, month, date] = day.split('-').map(Number);
      const current = Date.UTC(year, month - 1, date);
      run = previous !== null && current - previous === 86400000 ? run + 1 : 1;
      best = Math.max(best, run);
      previous = current;
    }
    return best;
  }, [focusedSessions]);
  const monthlyData = useMemo(() => Array.from({ length: 6 }, (_, index) => {
    const date = new Date(new Date().getFullYear(), new Date().getMonth() - 5 + index, 1);
    const prefix = format(date, 'yyyy-MM');
    const minutes = focusedSessions
      .filter((session) => session.date.startsWith(prefix))
      .reduce((sum, session) => sum + session.durationMinutes, 0);
    return { label: format(date, 'MMM'), minutes };
  }), [focusedSessions]);
  const heatmap = useMemo(() => {
    const now = new Date();
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const start = subDays(weekStart, 77);
    const minutesByDate = new Map<string, number>();
    focusedSessions.forEach((session) => {
      minutesByDate.set(session.date, (minutesByDate.get(session.date) ?? 0) + session.durationMinutes);
    });
    const days = Array.from({ length: 84 }, (_, index) => addDays(start, index));
    const max = Math.max(1, ...minutesByDate.values());
    return Array.from({ length: 12 }, (_, weekIndex) =>
      days.slice(weekIndex * 7, weekIndex * 7 + 7).map((date) => {
        const key = format(date, 'yyyy-MM-dd');
        const minutes = minutesByDate.get(key) ?? 0;
        const intensity = minutes === 0 ? 0 : Math.min(1, minutes / max);
        const future = key > format(now, 'yyyy-MM-dd');
        return {
          key,
          minutes,
          backgroundColor: future
            ? 'rgba(255,255,255,0.015)'
            : intensity === 0
              ? 'rgba(255,255,255,0.04)'
              : `rgba(251,146,60,${0.18 + intensity * 0.82})`,
        };
      }),
    );
  }, [focusedSessions]);

  return (
    <Page>
      <Text style={{ color: colors.white, fontFamily: fonts.display, fontSize: 32 }}>Insights</Text>
      <Text style={{ marginTop: 5, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 13 }}>
        Your focus patterns, at a glance.
      </Text>

      <View style={{ marginTop: 23, flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
        {[
          { label: 'This week', value: `${Math.floor(weeklyMinutes / 60)}h ${weeklyMinutes % 60}m` },
          { label: 'Current streak', value: `${currentStreak} ${currentStreak === 1 ? 'day' : 'days'}` },
          { label: 'Sessions', value: String(focusedSessions.length) },
          { label: 'Avg session', value: `${averageSession} min` },
        ].map((stat) => (
          <GlassCard key={stat.label} padding={14} style={{ width: '48%', flexGrow: 1 }}>
            <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>{stat.label}</Text>
            <Text numberOfLines={1} style={{ marginTop: 7, color: colors.white, fontFamily: fonts.display, fontSize: 20 }}>{stat.value}</Text>
          </GlassCard>
        ))}
      </View>

      <GlassCard padding={17} style={{ marginTop: 13 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 14, fontWeight: '600' }}>Daily focus time</Text>
            <Text style={{ marginTop: 4, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>
              {bestDay && bestDay.minutes > 0 ? `Your best: ${format(bestDay.date, 'EEEE')} · ${bestDay.minutes} min` : 'Complete a focus session to start your chart.'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', padding: 3, borderRadius: radii.pill, backgroundColor: 'rgba(255,255,255,0.05)' }}>
            {([7, 30, 90] as const).map((days) => (
              <Pressable
                key={days}
                accessibilityRole="button"
                accessibilityState={{ selected: rangeDays === days }}
                onPress={() => setRangeDays(days)}
                style={{ paddingHorizontal: 9, paddingVertical: 6, borderRadius: radii.pill, backgroundColor: rangeDays === days ? colors.ink[700] : 'transparent' }}
              >
                <Text style={{ color: rangeDays === days ? colors.white : colors.neutral[500], fontFamily: fonts.sans, fontSize: 9 }}>
                  {days}d
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ height: 156, marginTop: 18, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: rangeDays === 7 ? 8 : 3 }}>
          {chartDays.map((day, index) => (
            <View key={format(day.date, 'yyyy-MM-dd')} style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' }}>
              <Text style={{ marginBottom: 5, color: colors.neutral[600], fontFamily: fonts.numeric, fontSize: 8 }}>
                {rangeDays === 7 && day.minutes > 0 ? day.minutes : ''}
              </Text>
              <View style={{ width: '100%', height: 112, justifyContent: 'flex-end', overflow: 'hidden', borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.035)' }}>
                <View
                  style={{
                    width: '100%',
                    height: `${day.minutes > 0 ? Math.max(7, Math.round((day.minutes / maxMinutes) * 100)) : 3}%`,
                    borderTopLeftRadius: 8,
                    borderTopRightRadius: 8,
                    backgroundColor: day.minutes > 0 ? (index === chartDays.length - 1 ? colors.ember[400] : 'rgba(251,146,60,0.58)') : 'rgba(255,255,255,0.08)',
                  }}
                />
              </View>
              <Text style={{ marginTop: 6, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 8 }}>
                {rangeDays === 7 || index % (rangeDays === 30 ? 7 : 14) === 0 || index === chartDays.length - 1 ? day.label : ''}
              </Text>
            </View>
          ))}
        </View>
      </GlassCard>

      <View style={{ marginTop: 13, flexDirection: 'row', gap: 10 }}>
        <GlassCard padding={15} style={{ flex: 1 }}>
          <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>Today’s goal</Text>
          <Text style={{ marginTop: 8, color: colors.white, fontFamily: fonts.display, fontSize: 21 }}>{goalProgress}%</Text>
          <Text style={{ marginTop: 4, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9 }}>
            {todayMinutes} / {preferences.dailyGoalMinutes} min
          </Text>
          <View style={{ height: 3, marginTop: 10, overflow: 'hidden', borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.08)' }}>
            <View style={{ height: '100%', width: `${goalProgress}%`, backgroundColor: colors.ember[400] }} />
          </View>
        </GlassCard>
        <GlassCard padding={15} style={{ flex: 1 }}>
          <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>Average session</Text>
          <Text style={{ marginTop: 8, color: colors.white, fontFamily: fonts.display, fontSize: 21 }}>{averageSession} min</Text>
          <Text style={{ marginTop: 4, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9 }}>
            {focusedSessions.length} completed {focusedSessions.length === 1 ? 'session' : 'sessions'}
          </Text>
        </GlassCard>
      </View>

      <View style={{ marginTop: 13 }}>
        <Text style={{ marginBottom: 10, color: colors.white, fontFamily: fonts.sans, fontSize: 14, fontWeight: '600' }}>Consistency</Text>
        <GlassCard padding={14}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4 }}>
            {heatmap.map((week, index) => (
              <View key={index} style={{ flex: 1, gap: 3 }}>
                {week.map((day) => (
                  <View key={day.key} accessibilityLabel={`${day.key}: ${day.minutes} focused minutes`} style={{ width: '100%', aspectRatio: 1, borderRadius: 3, borderWidth: 1, borderColor: 'rgba(255,255,255,0.04)', backgroundColor: day.backgroundColor }} />
                ))}
              </View>
            ))}
          </View>
          <View style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>Longest streak · {longestStreak} days</Text>
            <Text style={{ color: colors.neutral[600], fontFamily: fonts.sans, fontSize: 9 }}>Last 12 weeks</Text>
          </View>
        </GlassCard>
      </View>

      <View style={{ marginTop: 13 }}>
        <Text style={{ marginBottom: 10, color: colors.white, fontFamily: fonts.sans, fontSize: 14, fontWeight: '600' }}>Monthly trend</Text>
        <GlassCard padding={16}>
          <View style={{ height: 128, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 9 }}>
            {monthlyData.map((month) => (
              <View key={month.label} style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' }}>
                <View style={{ width: '100%', height: 100, justifyContent: 'flex-end', overflow: 'hidden', borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.035)' }}>
                  <View style={{ width: '100%', height: `${month.minutes > 0 ? Math.max(5, Math.round((month.minutes / Math.max(1, ...monthlyData.map((entry) => entry.minutes))) * 100)) : 3}%`, borderTopLeftRadius: 7, borderTopRightRadius: 7, backgroundColor: colors.ember[400] }} />
                </View>
                <Text style={{ marginTop: 6, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9 }}>{month.label}</Text>
              </View>
            ))}
          </View>
        </GlassCard>
      </View>

      {subjects.length > 0 && (
        <GlassCard padding={17} style={{ marginTop: 13 }}>
          <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 14, fontWeight: '600' }}>Focus by subject</Text>
          <View style={{ marginTop: 14, gap: 13 }}>
            {subjects.map(([subject, minutes]) => {
              const share = Math.round((minutes / Math.max(1, totalFocusedMinutes)) * 100);
              return (
                <View key={subject}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={{ color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 11 }}>{subject}</Text>
                    <Text style={{ color: colors.neutral[500], fontFamily: fonts.numeric, fontSize: 10 }}>{minutes} min · {share}%</Text>
                  </View>
                  <View style={{ height: 3, overflow: 'hidden', borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.08)' }}>
                    <View style={{ height: '100%', width: `${share}%`, backgroundColor: colors.ember[400] }} />
                  </View>
                </View>
              );
            })}
          </View>
        </GlassCard>
      )}

      <GlassCard padding={0} style={{ marginTop: 13, overflow: 'hidden' }}>
        <Text style={{ paddingHorizontal: 16, paddingTop: 15, paddingBottom: 5, color: colors.white, fontFamily: fonts.sans, fontSize: 14, fontWeight: '600' }}>Focus summary</Text>
        {[
          ['Total focus time', `${Math.floor(totalFocusedMinutes / 60)}h ${totalFocusedMinutes % 60}m`],
          ['Total sessions', String(focusedSessions.length)],
          ['Longest streak', `${longestStreak} days`],
        ].map(([label, value], index) => (
          <View key={label} style={{ minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: index === 0 ? 0 : 1, borderTopColor: 'rgba(255,255,255,0.05)', paddingHorizontal: 16 }}>
            <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 11 }}>{label}</Text>
            <Text style={{ color: colors.neutral[400], fontFamily: fonts.numeric, fontSize: 10 }}>{value}</Text>
          </View>
        ))}
      </GlassCard>
    </Page>
  );
}
