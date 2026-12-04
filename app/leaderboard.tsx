import { useCallback, useRef, useState } from 'react';
import { AppState, Pressable, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import Crown from 'lucide-react-native/icons/crown';
import RefreshCw from 'lucide-react-native/icons/refresh-cw';
import Trophy from 'lucide-react-native/icons/trophy';
import { Avatar } from '../src/components/Avatar';
import { GlassCard } from '../src/components/GlassCard';
import { Page } from '../src/components/Page';
import { useAuth } from '../src/contexts/AuthContext';
import { getLeaderboardProfile, getWeeklyLeaderboard, LeaderboardEntry, saveLeaderboardProfile, validateLeaderboardAlias } from '../src/lib/leaderboard';
import { colors, fonts, radii, surfaces } from '../src/theme';

const leagues = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'];
const leagueColors = ['#fdba74', '#cbd5e1', '#fcd34d', '#67e8f9', '#c4b5fd'];

function formatFocusTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining > 0 ? `${hours}h ${remaining}m` : `${hours}h`;
}

function leaderboardError(error: unknown): string {
  if (!(error instanceof Error)) return 'Could not load the leaderboard. Check your connection and try again.';
  if (error.message.toLowerCase().includes('duplicate key')) return 'That alias is already in use. Try another one.';
  return error.message;
}

export default function LeaderboardScreen() {
  const router = useRouter();
  const { user, loading: authLoading, isGuest, isConfigured } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [alias, setAlias] = useState('');
  const [optedIn, setOptedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const busy = useRef(false);
  const currentUserId = user?.id;

  const refresh = useCallback(async (showLoading = false) => {
    if (!currentUserId || isGuest || !isConfigured) {
      setLoading(false);
      return;
    }
    if (busy.current) return;
    busy.current = true;
    if (showLoading) {
      setLoading(true);
      setError('');
    }
    try {
      const [profile, board] = await Promise.all([getLeaderboardProfile(), getWeeklyLeaderboard()]);
      setAlias(profile?.alias ?? '');
      setOptedIn(profile?.optedIn ?? false);
      setEntries(board);
      setError('');
    } catch (loadError) {
      setError(leaderboardError(loadError));
    } finally {
      busy.current = false;
      if (showLoading) setLoading(false);
    }
  }, [currentUserId, isGuest, isConfigured]);

  useFocusEffect(useCallback(() => {
    if (authLoading) return undefined;
    if (!currentUserId || isGuest || !isConfigured) {
      setLoading(false);
      return undefined;
    }
    void refresh(true);
    const appStateListener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      appStateListener.remove();
    };
  }, [authLoading, currentUserId, isGuest, isConfigured, refresh]));

  const save = async () => {
    if (!user || saving) return;
    setError('');
    setSaved(false);
    setSaving(true);
    try {
      const safeAlias = validateLeaderboardAlias(alias);
      await saveLeaderboardProfile(user.id, safeAlias, true);
      setAlias(safeAlias);
      setOptedIn(true);
      setSaved(true);
      await refresh(true);
    } catch (saveError) {
      setError(leaderboardError(saveError));
    } finally {
      setSaving(false);
    }
  };

  const leave = async () => {
    if (!user || !alias || saving) return;
    setError('');
    setSaved(false);
    setSaving(true);
    try {
      await saveLeaderboardProfile(user.id, alias, false);
      setOptedIn(false);
      await refresh(true);
    } catch (leaveError) {
      setError(leaderboardError(leaveError));
    } finally {
      setSaving(false);
    }
  };

  const currentEntry = entries.find((entry) => entry.isCurrentUser);
  const promotionCutoff = currentEntry
    ? currentEntry.leagueSize < 3
      ? currentEntry.leagueSize
      : Math.max(1, Math.ceil(currentEntry.leagueSize * 0.2))
    : 0;
  const leagueMessage = !currentEntry
    ? 'Join a league to compete for weekly promotion.'
    : currentEntry.promoted
      ? `Promoted to ${leagues[currentEntry.leagueTier - 1]} this week. Keep it up!`
      : currentEntry.leagueSize < 3 && currentEntry.leagueTier < leagues.length
        ? 'Small league this week — everyone advances on Monday.'
        : currentEntry.leagueTier === leagues.length
          ? 'You’ve reached the top league. Keep your Diamond spot shining.'
          : currentEntry.leagueSize < 5
            ? `${5 - currentEntry.leagueSize} more ${currentEntry.leagueSize === 4 ? 'member' : 'members'} needed to unlock promotions.`
            : currentEntry.leagueRank <= promotionCutoff
              ? `You’re in a promotion spot — the top ${promotionCutoff} advance on Monday.`
              : `Top ${promotionCutoff} advance and bottom ${promotionCutoff} move down on Monday.`;
  const leagueProgress = currentEntry
    ? Math.max(0, Math.min(100, ((currentEntry.leagueSize - currentEntry.leagueRank + 1) / Math.max(1, currentEntry.leagueSize)) * 100))
    : 0;

  return (
    <Page>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.06)' }}>
          <ArrowLeft color={colors.neutral[300]} size={18} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.white, fontFamily: fonts.display, fontSize: 28 }}>Weekly leagues</Text>
          <Text style={{ marginTop: 2, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>Focus minutes move you up.</Text>
        </View>
        {user && !isGuest && isConfigured && (
          <Pressable onPress={() => void refresh(true)} accessibilityRole="button" accessibilityLabel="Refresh leaderboard" style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.06)' }}>
            <RefreshCw color={colors.neutral[300]} size={16} />
          </Pressable>
        )}
      </View>

      <GlassCard padding={17} style={{ marginTop: 19 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)' }}>
            <Trophy color={colors.ember[300]} size={17} />
          </View>
          <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 13, fontWeight: '600' }}>The weekly climb</Text>
        </View>
        <Text style={{ marginTop: 12, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11, lineHeight: 18 }}>
          Rise with the top 20% each Monday; small leagues advance together. Five leagues bring a fresh challenge every week.
        </Text>
        <View style={{ marginTop: 15, flexDirection: 'row', gap: 5 }}>
          {leagues.map((league, index) => (
            <View key={league} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
              <View style={{ width: '100%', height: 3, borderRadius: 2, backgroundColor: `${leagueColors[index]}99` }} />
              <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 8 }}>{league}</Text>
            </View>
          ))}
        </View>
      </GlassCard>

      {authLoading ? (
        <GlassCard padding={18} style={{ marginTop: 14 }}>
          <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 12 }}>Restoring your account…</Text>
        </GlassCard>
      ) : !isConfigured ? (
        <GlassCard padding={18} style={{ marginTop: 14 }}>
          <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 12, lineHeight: 19 }}>
            The global leaderboard is unavailable because cloud accounts are not configured.
          </Text>
        </GlassCard>
      ) : isGuest || !user ? (
        <GlassCard padding={18} style={{ marginTop: 14, alignItems: 'center' }}>
          <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 13, fontWeight: '600' }}>Sign in to see the global board</Text>
          <Text style={{ marginTop: 5, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11, textAlign: 'center' }}>
            Your focus sessions stay on this device until you choose to sync an account.
          </Text>
          <Pressable onPress={() => router.push('/(tabs)/profile')} style={{ marginTop: 13, borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingHorizontal: 17, paddingVertical: 10 }}>
            <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 11, fontWeight: '700' }}>Open account settings</Text>
          </Pressable>
        </GlassCard>
      ) : (
        <>
          <GlassCard padding={17} style={{ marginTop: 14 }}>
            <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 13, fontWeight: '600' }}>
              {optedIn ? 'You’re on the board' : 'Join the global board'}
            </Text>
            <Text style={{ marginTop: 5, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11, lineHeight: 18 }}>
              Your chosen alias, profile avatar, and weekly focus total are shown. Your name, email, and individual sessions stay private. You can leave whenever you like.
            </Text>
            <Text style={{ marginTop: 14, marginBottom: 6, color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 10, fontWeight: '600' }}>Leaderboard alias</Text>
            <TextInput value={alias} onChangeText={(value) => { setAlias(value); setSaved(false); }} maxLength={24} autoComplete="nickname" placeholder="e.g. FocusFox" placeholderTextColor={colors.neutral[600]} style={{ ...surfaces.inset, borderRadius: 13, paddingHorizontal: 13, paddingVertical: 12, color: colors.white, fontFamily: fonts.sans, fontSize: 13 }} />
            <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 9 }}>
              <Pressable disabled={saving} onPress={() => void save()} style={{ borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingHorizontal: 17, paddingVertical: 10, opacity: saving ? 0.65 : 1 }}>
                <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 11, fontWeight: '700' }}>{saving ? 'Saving…' : optedIn ? 'Update alias' : 'Opt in'}</Text>
              </Pressable>
              {optedIn && (
                <Pressable disabled={saving} onPress={() => void leave()} style={{ borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', borderRadius: radii.pill, paddingHorizontal: 15, paddingVertical: 9, opacity: saving ? 0.65 : 1 }}>
                  <Text style={{ color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 11 }}>Leave leaderboard</Text>
                </Pressable>
              )}
              {saved && <Text accessibilityRole="text" style={{ color: '#86efac', fontFamily: fonts.sans, fontSize: 10 }}>You’re opted in.</Text>}
            </View>
          </GlassCard>

          {error ? (
            <GlassCard padding={13} style={{ marginTop: 11, borderColor: 'rgba(248,113,113,0.25)' }}>
              <Text accessibilityRole="alert" style={{ color: '#fca5a5', fontFamily: fonts.sans, fontSize: 11, lineHeight: 17 }}>{error}</Text>
            </GlassCard>
          ) : null}

          {loading ? (
            <GlassCard padding={18} style={{ marginTop: 14 }}>
              <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11 }}>Loading leaderboard…</Text>
            </GlassCard>
          ) : optedIn && currentEntry ? (
            <GlassCard padding={17} style={{ marginTop: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 9, fontWeight: '700', letterSpacing: 1.5 }}>WEEKLY LEAGUE</Text>
                {currentEntry.promoted && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><ChevronUp color="#86efac" size={13} /><Text style={{ color: '#86efac', fontFamily: fonts.sans, fontSize: 9 }}>Promoted</Text></View>}
              </View>
              <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 17, borderWidth: 1, borderColor: `${leagueColors[currentEntry.leagueTier - 1] ?? leagueColors[0]}55`, backgroundColor: `${leagueColors[currentEntry.leagueTier - 1] ?? leagueColors[0]}12` }}>
                  <Crown color={leagueColors[currentEntry.leagueTier - 1] ?? leagueColors[0]} size={25} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: leagueColors[currentEntry.leagueTier - 1] ?? leagueColors[0], fontFamily: fonts.display, fontSize: 25 }}>{leagues[currentEntry.leagueTier - 1] ?? 'Bronze'}</Text>
                  <Text style={{ marginTop: 2, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>Division {String(currentEntry.leagueTier).padStart(2, '0')} / 05</Text>
                </View>
                <Text style={{ color: colors.white, fontFamily: fonts.numeric, fontSize: 16 }}>#{currentEntry.leagueRank}<Text style={{ color: colors.neutral[500], fontSize: 10 }}> / {currentEntry.leagueSize}</Text></Text>
              </View>
              <View style={{ marginTop: 13, height: 4, overflow: 'hidden', borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.07)' }}>
                <View style={{ width: `${Math.round(leagueProgress)}%`, height: '100%', backgroundColor: colors.ember[400] }} />
              </View>
              <Text style={{ marginTop: 9, color: currentEntry.promoted ? '#a7f3d0' : colors.neutral[300], fontFamily: fonts.sans, fontSize: 10, lineHeight: 16 }}>{leagueMessage}</Text>
            </GlassCard>
          ) : null}

          <View style={{ marginTop: 22 }}>
            <View style={{ marginBottom: 9, flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9, fontWeight: '700', letterSpacing: 1.5 }}>THIS WEEK</Text>
              <Text style={{ color: colors.neutral[600], fontFamily: fonts.sans, fontSize: 9 }}>Focus time · UTC</Text>
            </View>
            {loading ? null : entries.length === 0 ? (
              <GlassCard padding={17}>
                <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11 }}>No leaderboard entries yet. Opt in to get started.</Text>
              </GlassCard>
            ) : (
              <View style={{ gap: 7 }}>
                {entries.map((entry) => (
                  <GlassCard key={`${entry.rank}-${entry.alias}`} padding={12} style={{ borderColor: entry.isCurrentUser ? 'rgba(251,146,60,0.45)' : 'rgba(255,255,255,0.09)' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Text style={{ width: 23, color: entry.rank <= 3 ? colors.ember[300] : colors.neutral[500], fontFamily: fonts.numeric, fontSize: 11, textAlign: 'center' }}>{entry.rank}</Text>
                      <Avatar value={entry.avatarUrl} size={34} borderRadius={12} alt={`${entry.alias} avatar`} />
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ color: entry.isCurrentUser ? colors.ember[300] : colors.white, fontFamily: fonts.sans, fontSize: 11, fontWeight: '600' }}>
                          {entry.alias}{entry.isCurrentUser ? ' · You' : ''}
                        </Text>
                        <Text style={{ marginTop: 2, color: colors.neutral[600], fontFamily: fonts.sans, fontSize: 9 }}>{leagues[entry.leagueTier - 1] ?? 'Bronze'} · #{entry.leagueRank}</Text>
                      </View>
                      <Text style={{ color: colors.neutral[300], fontFamily: fonts.numeric, fontSize: 10 }}>{formatFocusTime(entry.focusSeconds)}</Text>
                    </View>
                  </GlassCard>
                ))}
              </View>
            )}
          </View>
          <Text style={{ marginTop: 13, color: colors.neutral[600], fontFamily: fonts.sans, fontSize: 9, textAlign: 'center' }}>
            Minutes refresh after each focus session · New standings every Monday
          </Text>
        </>
      )}
    </Page>
  );
}
