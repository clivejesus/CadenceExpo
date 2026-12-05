import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Coffee from 'lucide-react-native/icons/coffee';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import LockKeyhole from 'lucide-react-native/icons/lock-keyhole';
import Pause from 'lucide-react-native/icons/pause';
import Play from 'lucide-react-native/icons/play';
import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
import Square from 'lucide-react-native/icons/square';
import Svg, { Circle } from 'react-native-svg';
import { FocusSoundControl } from '../../src/components/FocusSoundControl';
import { DurationDial } from '../../src/components/DurationDial';
import { Page } from '../../src/components/Page';
import { GlassCard } from '../../src/components/GlassCard';
import { GlassSurface } from '../../src/components/GlassSurface';
import { useAppData } from '../../src/contexts/AppDataContext';
import { useSubscription } from '../../src/contexts/SubscriptionContext';
import { ambientSounds } from '../../src/data/ambientSounds';
import { isAudioAvailable, isSoundActive, startSound, stopSound } from '../../src/lib/audio';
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
  const { preferences, tasks, activeTaskId, logSession, setActiveTaskId, updatePreferences } = useAppData();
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
    if (!isAudioAvailable()) {
      setSoundPlaying(false);
      Alert.alert(
        'Focus sounds unavailable',
        'Expo Go does not include Cadence’s audio module. Use a development build to play focus sounds.',
      );
      return;
    }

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
    <Page contentStyle={{ alignItems: 'center', paddingTop: 32 }}>
      <View style={{ width: '100%', maxWidth: 520 }}>
        {phase === 'setup' ? (
          <>
            <Text style={{ color: colors.white, fontFamily: fonts.display, fontSize: 30 }}>Focus Session</Text>
            <Text style={{ marginTop: 4, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 13 }}>
              Set up your session, then dive in.
            </Text>

            {activeTask && (
              <GlassSurface style={{ marginTop: 20, flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: radii.panel, paddingHorizontal: 15, paddingVertical: 12 }}>
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.ember[400] }} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 13 }}>{activeTask.title}</Text>
                  <Text style={{ marginTop: 2, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>{activeTask.subject}</Text>
                </View>
                <Pressable accessibilityLabel="Clear selected task" onPress={() => setActiveTaskId(null)} hitSlop={10}>
                  <Text style={{ color: colors.neutral[500], fontSize: 18 }}>×</Text>
                </Pressable>
              </GlassSurface>
            )}

            {resumeSeconds > 0 && (
              <GlassCard padding={14} style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                <RotateCcw color={colors.ember[400]} size={17} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 12, fontWeight: '600' }}>Resume where you left off</Text>
                  <Text style={{ marginTop: 3, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>{formatClock(resumeSeconds)} focused so far</Text>
                </View>
                <Pressable accessibilityLabel="Discard session progress" onPress={() => persistResume(0)} hitSlop={10}>
                  <Text style={{ color: colors.neutral[500], fontSize: 18 }}>×</Text>
                </Pressable>
              </GlassCard>
            )}

            <View style={{ marginTop: 29, alignItems: 'center' }}>
              <DurationDial value={durationMinutes} onChange={(minutes) => {
                setDurationMinutes(minutes);
                if (resumeSeconds >= minutes * 60) persistResume(0);
              }} />
              <Text style={{ marginTop: 11, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>
                Drag the ring to set your time
              </Text>
              <View style={{ marginTop: 15, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
                {[15, 25, 50, 90, 180].map((minutes) => {
                  const selected = durationMinutes === minutes;
                  return (
                    <Pressable
                      key={minutes}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        setDurationMinutes(minutes);
                        if (resumeSeconds >= minutes * 60) persistResume(0);
                      }}
                      style={{ position: 'relative', overflow: 'hidden', borderRadius: radii.pill, borderWidth: 1, borderColor: selected ? colors.ember[400] : 'transparent', backgroundColor: selected ? colors.ember[500] : 'transparent', paddingHorizontal: 15, paddingVertical: 9 }}
                    >
                      {!selected && (
                        <GlassSurface
                          pointerEvents="none"
                          variant="inset"
                          style={{ position: 'absolute', top: -1, right: -1, bottom: -1, left: -1, borderRadius: radii.pill, borderWidth: 0, elevation: 0, shadowOpacity: 0 }}
                        />
                      )}
                      <Text style={{ color: selected ? colors.ink[950] : colors.neutral[300], fontFamily: fonts.numeric, fontSize: 11, fontWeight: selected ? '700' : '400' }}>{minutes}m</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Pressable onPress={startFocus} style={{ marginTop: 27, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 9, borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingVertical: 15 }}>
              <Play color={colors.ink[950]} size={16} fill={colors.ink[950]} />
              <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 14, fontWeight: '700' }}>{resumeSeconds > 0 ? 'Resume Session' : 'Start Focusing'}</Text>
            </Pressable>

            <View style={{ marginTop: 18 }}>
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

            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: preferences.blockDuringFocus }}
              onPress={() => updatePreferences({ blockDuringFocus: !preferences.blockDuringFocus })}
              style={{ position: 'relative', overflow: 'hidden', marginTop: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: radii.panel, paddingHorizontal: 15, paddingVertical: 13 }}
            >
              <GlassSurface pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: radii.panel, elevation: 0, shadowOpacity: 0 }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                <ShieldCheck color={preferences.blockDuringFocus ? colors.ember[400] : colors.neutral[500]} size={18} />
                <View>
                  <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 12, fontWeight: '600' }}>Stay off distractions</Text>
                  <Text style={{ marginTop: 3, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>
                    {preferences.blockDuringFocus ? 'Nudges you if you leave during focus' : 'No reminders if you switch away'}
                  </Text>
                </View>
              </View>
              <View style={{ width: 40, height: 23, justifyContent: 'center', borderRadius: 12, paddingHorizontal: 3, backgroundColor: preferences.blockDuringFocus ? colors.ember[500] : 'rgba(255,255,255,0.14)' }}>
                <View style={{ width: 17, height: 17, alignSelf: preferences.blockDuringFocus ? 'flex-end' : 'flex-start', borderRadius: 9, backgroundColor: colors.white }} />
              </View>
            </Pressable>
          </>
        ) : phase === 'complete' ? (
          <View style={{ alignItems: 'center', paddingTop: 75 }}>
            <Text style={{ color: colors.ember[300], fontFamily: fonts.sans, fontSize: 11, letterSpacing: 2 }}>SESSION COMPLETE</Text>
            <Text style={{ marginTop: 12, color: colors.white, fontFamily: fonts.display, fontSize: 32 }}>Beautifully done.</Text>
            <Text style={{ marginTop: 7, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 13 }}>{completedMinutes} minutes of focused work</Text>
            <Pressable onPress={() => setPhase('setup')} style={{ marginTop: 28, width: '100%', alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8, borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingVertical: 15 }}>
              <RotateCcw color={colors.ink[950]} size={15} />
              <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 14, fontWeight: '700' }}>Done</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ alignItems: 'center', paddingTop: 24 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              {phase === 'break' && <Coffee color={colors.ember[300]} size={14} />}
              <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11, letterSpacing: 2 }}>
                {phase === 'break' ? 'REST AND RESET' : 'FOCUSING'}
              </Text>
            </View>
            {activeTask && phase === 'focus' && (
              <Text numberOfLines={1} style={{ marginTop: 7, color: colors.white, fontFamily: fonts.sans, fontSize: 13 }}>{activeTask.title}</Text>
            )}
            <View style={{ width: 252, height: 252, marginTop: 27, alignItems: 'center', justifyContent: 'center' }}>
              <Svg width={252} height={252} style={{ position: 'absolute' }}>
                <Circle cx={126} cy={126} r={111} stroke="rgba(255,255,255,0.08)" strokeWidth={12} fill="none" />
                <Circle
                  cx={126}
                  cy={126}
                  r={111}
                  stroke={phase === 'break' ? colors.ember[300] : colors.ember[400]}
                  strokeWidth={12}
                  strokeDasharray={`${2 * Math.PI * 111} ${2 * Math.PI * 111}`}
                  strokeDashoffset={2 * Math.PI * 111 * (1 - progress)}
                  strokeLinecap="round"
                  fill="none"
                  rotation={-90}
                  origin="126, 126"
                />
              </Svg>
              <Text style={{ color: colors.white, fontFamily: fonts.numeric, fontSize: 44, fontWeight: '500', fontVariant: ['tabular-nums'] }}>{clockValue}</Text>
              {phase === 'focus' && elapsedSeconds >= targetSeconds && (
                <Text style={{ marginTop: 4, color: colors.ember[300], fontFamily: fonts.sans, fontSize: 10, letterSpacing: 1.5 }}>OVERTIME</Text>
              )}
              {paused && <Text style={{ marginTop: 4, color: colors.ember[300], fontFamily: fonts.sans, fontSize: 11 }}>Paused</Text>}
            </View>
            <View style={{ width: '100%', marginTop: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
              {phase === 'focus' && (
                <>
                  <Pressable
                    accessibilityLabel={endLocked ? 'End session locked until the timer finishes' : 'End focus session'}
                    disabled={endLocked}
                    onPress={endFocus}
                    style={{ position: 'relative', overflow: 'hidden', width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24, opacity: endLocked ? 0.45 : 1 }}
                  >
                    <GlassSurface pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 24, elevation: 0, shadowOpacity: 0 }} />
                    {endLocked ? <LockKeyhole color={colors.neutral[500]} size={16} /> : <Square color={colors.neutral[300]} size={16} />}
                  </Pressable>
                  <Pressable onPress={togglePause} style={{ width: 62, height: 62, alignItems: 'center', justifyContent: 'center', borderRadius: 31, backgroundColor: colors.ember[500] }}>
                    {paused ? <Play color={colors.ink[950]} size={22} fill={colors.ink[950]} /> : <Pause color={colors.ink[950]} size={22} fill={colors.ink[950]} />}
                  </Pressable>
                  <View style={{ width: 48 }} />
                </>
              )}
              {phase === 'break' && (
                <Pressable onPress={endBreak} style={{ minWidth: 184, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingVertical: 15, paddingHorizontal: 24 }}>
                  <Square color={colors.ink[950]} size={15} />
                  <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 14, fontWeight: '700' }}>End break</Text>
                </Pressable>
              )}
            </View>
            {endLocked && (
              <Text style={{ marginTop: 13, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11, textAlign: 'center' }}>
                Strict mode is on — this session runs until it&apos;s done.
              </Text>
            )}
            {phase === 'focus' && (
              <View style={{ width: '100%', marginTop: 26 }}>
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
          </View>
        )}
      </View>
    </Page>
  );
}
