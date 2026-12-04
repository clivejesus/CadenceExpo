import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Coffee from 'lucide-react-native/icons/coffee';
import LockKeyhole from 'lucide-react-native/icons/lock-keyhole';
import Pause from 'lucide-react-native/icons/pause';
import Play from 'lucide-react-native/icons/play';
import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
import Square from 'lucide-react-native/icons/square';
import { FocusSoundControl } from '../../src/components/FocusSoundControl';
import { Page } from '../../src/components/Page';
import { GlassCard } from '../../src/components/GlassCard';
import { useAppData } from '../../src/contexts/AppDataContext';
import { useSubscription } from '../../src/contexts/SubscriptionContext';
import { ambientSounds } from '../../src/data/ambientSounds';
import { isSoundActive, startSound, stopSound } from '../../src/lib/audio';
import { colors, fonts, radii } from '../../src/theme';

type Phase = 'setup' | 'focus' | 'break' | 'complete';
const RESUME_KEY = 'cadence:expo:resume-seconds';
const MIN_LOGGABLE_SECONDS = 60;

function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`;
}

export default function FocusScreen() {
  const router = useRouter();
  const { preferences, tasks, activeTaskId, logSession, setActiveTaskId } = useAppData();
  const { isPro } = useSubscription();
  const [phase, setPhase] = useState<Phase>('setup');
  const [durationMinutes, setDurationMinutes] = useState(preferences.defaultDuration);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [resumeSeconds, setResumeSeconds] = useState(0);
  const [paused, setPaused] = useState(false);
  const [completedMinutes, setCompletedMinutes] = useState(0);
  const [soundId, setSoundId] = useState(ambientSounds[0].id);
  const [soundPlaying, setSoundPlaying] = useState(false);
  const startedAt = useRef<number | null>(null);
  const pauseStartedAt = useRef<number | null>(null);
  const pausedTotal = useRef(0);
  const soundRequest = useRef(0);

  const targetSeconds = (phase === 'break' ? Math.max(60, preferences.breakLength * 60) : durationMinutes * 60);
  const activeTask = tasks.find((task) => task.id === activeTaskId);
  const stopFocusSound = () => {
    soundRequest.current += 1;
    stopSound();
    setSoundPlaying(false);
  };
  const elapsed = () => {
    if (startedAt.current === null) return elapsedSeconds;
    const now = Date.now();
    const pausedNow = pauseStartedAt.current === null ? 0 : now - pauseStartedAt.current;
    return Math.max(0, Math.round((now - startedAt.current - pausedTotal.current - pausedNow) / 1000));
  };

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(RESUME_KEY)
      .then((value) => {
        if (active && value) setResumeSeconds(Math.max(0, Number(value) || 0));
      })
      .catch((error) => console.error('[focus] resume state restore failed:', error));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (phase === 'setup') setDurationMinutes(preferences.defaultDuration);
  }, [preferences.defaultDuration, phase]);

  useEffect(() => () => {
    soundRequest.current += 1;
    stopSound();
  }, []);

  useEffect(() => {
    if (phase !== 'focus' && phase !== 'break' || paused) return;
    const tick = () => {
      const current = elapsed();
      setElapsedSeconds(current);
      if (phase === 'break' && current >= targetSeconds) {
        startedAt.current = null;
        setElapsedSeconds(0);
        setPhase('setup');
      }
    };
    tick();
    const timer = setInterval(tick, 500);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(timer);
      appState.remove();
    };
  }, [phase, paused, targetSeconds]);

  const persistResume = (seconds: number) => {
    setResumeSeconds(seconds);
    if (seconds > 0) {
      void AsyncStorage.setItem(RESUME_KEY, String(seconds)).catch((error) => {
        console.error('[focus] resume state save failed:', error);
      });
    } else {
      void AsyncStorage.removeItem(RESUME_KEY).catch((error) => {
        console.error('[focus] resume state cleanup failed:', error);
      });
    }
  };

  const playSound = async (id: string) => {
    const request = ++soundRequest.current;
    setSoundPlaying(true);
    try {
      await startSound(id);
      if (request === soundRequest.current) setSoundPlaying(isSoundActive(id));
    } catch (error) {
      if (request !== soundRequest.current) return;
      console.error('[focus] sound playback failed:', error);
      setSoundPlaying(false);
      Alert.alert(
        'Could not play focus sound',
        error instanceof Error ? error.message : 'Please try again.',
      );
    }
  };

  const changeSound = (id: string) => {
    setSoundId(id);
    if (phase === 'focus') void playSound(id);
  };

  const toggleSound = () => {
    if (soundPlaying) {
      stopFocusSound();
    } else {
      void playSound(soundId);
    }
  };

  const startFocus = () => {
    const resume = Math.min(resumeSeconds, durationMinutes * 60 - 1);
    startedAt.current = Date.now() - resume * 1000;
    pauseStartedAt.current = null;
    pausedTotal.current = 0;
    setElapsedSeconds(resume);
    setPaused(false);
    setPhase('focus');
    persistResume(0);
    void playSound(soundId);
  };

  const startBreak = () => {
    stopFocusSound();
    startedAt.current = Date.now();
    pauseStartedAt.current = null;
    pausedTotal.current = 0;
    setElapsedSeconds(0);
    setPaused(false);
    setPhase('break');
  };

  const togglePause = () => {
    if (paused) {
      pausedTotal.current += Date.now() - (pauseStartedAt.current ?? Date.now());
      pauseStartedAt.current = null;
      setElapsedSeconds(elapsed());
    } else {
      setElapsedSeconds(elapsed());
      pauseStartedAt.current = Date.now();
    }
    setPaused((value) => !value);
  };

  const endFocus = () => {
    stopFocusSound();
    const focusedSeconds = elapsed();
    startedAt.current = null;
    pauseStartedAt.current = null;
    pausedTotal.current = 0;

    if (focusedSeconds >= durationMinutes * 60) {
      logSession(focusedSeconds, activeTaskId ?? undefined);
      setCompletedMinutes(Math.max(1, Math.round(focusedSeconds / 60)));
      persistResume(0);
      setElapsedSeconds(0);
      if (preferences.autoStartBreaks) startBreak();
      else setPhase('complete');
      return;
    }

    if (focusedSeconds >= MIN_LOGGABLE_SECONDS) persistResume(focusedSeconds);
    else persistResume(0);
    setElapsedSeconds(0);
    setPaused(false);
    setPhase('setup');
  };

  const endBreak = () => {
    stopFocusSound();
    startedAt.current = null;
    setElapsedSeconds(0);
    setPhase('setup');
  };

  const remaining = Math.max(0, targetSeconds - elapsedSeconds);
  const progress = targetSeconds > 0 ? Math.min(1, elapsedSeconds / targetSeconds) : 0;
  const endLocked = preferences.strictMode && phase === 'focus' && elapsedSeconds < targetSeconds;
  const clockValue = phase === 'focus' && elapsedSeconds >= targetSeconds
    ? `+${formatClock(elapsedSeconds - targetSeconds)}`
    : formatClock(remaining);

  return (
    <Page contentStyle={{ justifyContent: 'center', paddingTop: 32 }}>
      <View style={{ marginBottom: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10, letterSpacing: 2 }}>YOUR RHYTHM</Text>
          <Text style={{ marginTop: 3, color: colors.white, fontFamily: fonts.display, fontSize: 32 }}>Focus</Text>
        </View>
        {activeTask && (
          <Pressable onPress={() => setActiveTaskId(null)} style={{ maxWidth: 160, borderRadius: radii.pill, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: 'rgba(255,255,255,0.06)' }}>
            <Text numberOfLines={1} style={{ color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 11 }}>{activeTask.title}  ×</Text>
          </Pressable>
        )}
      </View>

      <GlassCard padding={26} style={{ alignItems: 'center', borderRadius: radii.card }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          {phase === 'break' && <Coffee color={colors.ember[300]} size={14} />}
          <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10, letterSpacing: 2 }}>
            {phase === 'break' ? 'REST AND RESET' : 'DEEP WORK'}
          </Text>
        </View>

        {phase === 'setup' ? (
          <View style={{ marginTop: 24, flexDirection: 'row', gap: 8 }}>
            {[15, 25, 50, 90].map((minutes) => (
              <Pressable
                key={minutes}
                accessibilityRole="button"
                accessibilityState={{ selected: durationMinutes === minutes }}
                onPress={() => {
                  setDurationMinutes(minutes);
                  if (resumeSeconds >= minutes * 60) persistResume(0);
                }}
                style={{
                  borderRadius: radii.pill,
                  borderWidth: 1,
                  borderColor: durationMinutes === minutes ? colors.ember[400] : 'rgba(255,255,255,0.08)',
                  backgroundColor: durationMinutes === minutes ? 'rgba(245,158,11,0.18)' : 'rgba(255,255,255,0.025)',
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                }}
              >
                <Text style={{ color: durationMinutes === minutes ? colors.ember[300] : colors.neutral[400], fontFamily: fonts.numeric, fontSize: 12 }}>
                  {minutes}m
                </Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={{ marginTop: 18, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 12 }}>
            {paused ? 'Paused' : phase === 'break' ? 'Take a moment for yourself' : 'Stay with your task'}
          </Text>
        )}

        <View style={{
          width: 252,
          height: 252,
          marginTop: 24,
          borderRadius: 126,
          borderWidth: 8,
          borderColor: 'rgba(255,255,255,0.08)',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(255,255,255,0.015)',
        }}>
          <View style={{
            position: 'absolute',
            inset: -8,
            borderRadius: 134,
            borderWidth: 8,
            borderColor: phase === 'break' ? colors.ember[300] : colors.ember[400],
            opacity: phase === 'setup' ? 0.3 : Math.max(0.35, progress),
            transform: [{ rotate: `${Math.round(progress * 360)}deg` }],
          }} />
          <Text style={{ color: colors.white, fontFamily: fonts.numeric, fontSize: 48, fontWeight: '500', fontVariant: ['tabular-nums'] }}>
            {phase === 'setup' ? formatClock(resumeSeconds > 0 ? resumeSeconds : durationMinutes * 60) : clockValue}
          </Text>
          {phase === 'focus' && elapsedSeconds >= targetSeconds && (
            <Text style={{ marginTop: 4, color: colors.ember[300], fontFamily: fonts.sans, fontSize: 10, letterSpacing: 1.5 }}>OVERTIME</Text>
          )}
        </View>

        <View style={{ width: '100%', marginTop: 28, flexDirection: 'row', justifyContent: 'center', gap: 10 }}>
          {phase === 'setup' && (
            <Pressable onPress={startFocus} style={{ minWidth: 184, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingVertical: 15, paddingHorizontal: 24 }}>
              <Play color={colors.ink[950]} size={16} fill={colors.ink[950]} />
              <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 14, fontWeight: '700' }}>
                {resumeSeconds > 0 ? 'Resume focus' : 'Start focus'}
              </Text>
            </Pressable>
          )}
          {phase === 'focus' && (
            <>
              <Pressable onPress={togglePause} style={{ minWidth: 146, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingVertical: 15, paddingHorizontal: 20 }}>
                {paused ? <Play color={colors.ink[950]} size={16} fill={colors.ink[950]} /> : <Pause color={colors.ink[950]} size={16} fill={colors.ink[950]} />}
                <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 14, fontWeight: '700' }}>{paused ? 'Resume' : 'Pause'}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: endLocked }}
                accessibilityLabel={endLocked ? 'End session locked until the timer finishes' : 'End focus session'}
                disabled={endLocked}
                onPress={endFocus}
                style={{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(255,255,255,0.04)', opacity: endLocked ? 0.48 : 1 }}
              >
                {endLocked ? <LockKeyhole color={colors.neutral[500]} size={16} /> : <Square color={colors.neutral[300]} size={16} />}
              </Pressable>
            </>
          )}
          {phase === 'break' && (
            <Pressable onPress={endBreak} style={{ minWidth: 184, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingVertical: 15, paddingHorizontal: 24 }}>
              <Square color={colors.ink[950]} size={15} />
              <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 14, fontWeight: '700' }}>End break</Text>
            </Pressable>
          )}
          {phase === 'complete' && (
            <Pressable onPress={() => setPhase('setup')} style={{ minWidth: 184, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingVertical: 15, paddingHorizontal: 24 }}>
              <RotateCcw color={colors.ink[950]} size={15} />
              <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 14, fontWeight: '700' }}>Done · {completedMinutes} min</Text>
            </Pressable>
          )}
        </View>

        {phase === 'setup' && resumeSeconds > 0 && (
          <Pressable onPress={() => persistResume(0)} style={{ marginTop: 16, padding: 8 }}>
            <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>Discard saved progress</Text>
          </Pressable>
        )}
        {phase === 'focus' && elapsedSeconds < targetSeconds && (
          <Text style={{ marginTop: 15, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>
            {preferences.strictMode ? 'Stay with your focus until the timer finishes.' : 'End early to save progress and resume later.'}
          </Text>
        )}
        {phase === 'setup' && (
          <View style={{ width: '100%', marginTop: 18 }}>
            <FocusSoundControl
              mode="setup"
              soundId={soundId}
              soundPlaying={soundPlaying}
              pro={isPro}
              onChangeSound={changeSound}
              onToggleSound={toggleSound}
              onUpgrade={() => router.push('/paywall')}
            />
          </View>
        )}
        {phase === 'focus' && (
          <View style={{ width: '100%', marginTop: 18 }}>
            <FocusSoundControl
              mode="active"
              soundId={soundId}
              soundPlaying={soundPlaying}
              pro={isPro}
              onChangeSound={changeSound}
              onToggleSound={toggleSound}
              onUpgrade={() => router.push('/paywall')}
            />
          </View>
        )}
      </GlassCard>
    </Page>
  );
}
