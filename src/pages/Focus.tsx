import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppData } from '../contexts/AppDataContext';
import { useSettings } from '../contexts/SettingsContext';
import { SessionSetup } from '../components/focus/SessionSetup';
import { ActiveSession } from '../components/focus/ActiveSession';
import { SessionComplete } from '../components/focus/SessionComplete';
import { FocusShield } from '../components/focus/FocusShield';
import { UpgradeSheet } from '../components/premium/UpgradeSheet';
import { focusSounds } from '../data/focusSounds';
import { PlaybackLevel } from '../types/sound';
import { PlaybackStatus, setSoundLevel, startSound, stopSound } from '../utils/audio';
import { hasPremiumAccess, FeatureKey } from '../utils/premium';
import { setFocusSessionActive } from '../pwa';
import { trackAnalyticsEvent } from '../lib/analytics';
import {
  endNativeBlocking,
  pauseNativeBlocking,
  resumeNativeBlocking,
  startNativeBlocking
} from '../lib/nativeBlocking';
import {
  notifySessionStarted,
  notifySessionPaused,
  notifySessionResumed,
  notifyOvertime,
  notifyBreakStarted,
  notifyBreakEnded } from
  '../utils/notify';

type Phase = 'setup' | 'running' | 'complete';
type SessionKind = 'focus' | 'break';

const MIN_LOGGABLE_SECONDS = 60; // ending almost instantly shouldn't count as a session

export function Focus() {
  const navigate = useNavigate();
  const { logSession, activeTaskId, tasks } = useAppData();
  const { preferences, profile } = useSettings();
  const premiumAccess = hasPremiumAccess(profile);
  const [phase, setPhase] = useState<Phase>('setup');
  const [sessionType, setSessionType] = useState<SessionKind>('focus');
  const [durationMinutes, setDurationMinutes] = useState(preferences.defaultDuration);
  const [targetSeconds, setTargetSeconds] = useState(preferences.defaultDuration * 60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [soundId, setSoundId] = useState(focusSounds[0].id);
  const [playbackLevel, setPlaybackLevel] = useState<PlaybackLevel>('medium');
  const [soundPlaying, setSoundPlaying] = useState(false);
  const [soundStatusText, setSoundStatusText] = useState<string | null>(null);
  const [blockingEnabled, setBlockingEnabled] = useState(preferences.blockDuringFocus);
  const [isPaused, setIsPaused] = useState(false);
  const [completedMinutes, setCompletedMinutes] = useState(0);
  const [shielded, setShielded] = useState(false);
  const [resumeSeconds, setResumeSeconds] = useState(() => Number(localStorage.getItem('cadence.resumeSeconds') ?? 0));
  const [upgrade, setUpgrade] = useState<FeatureKey | null>(null);
  const overtimeNotifiedRef = useRef(false);

  const saveResume = useCallback((seconds: number) => {
    setResumeSeconds(seconds);
    if (seconds > 0) localStorage.setItem('cadence.resumeSeconds', String(seconds));
    else localStorage.removeItem('cadence.resumeSeconds');
  }, []);

  const updateSoundStatus = (status: PlaybackStatus) => {
    const statusText: Record<PlaybackStatus, string | null> = {
      generated: 'Generated audio · tap to change',
      error: 'Generated audio unavailable in this browser; you can continue silently.'
    };
    setSoundPlaying(status !== 'error');
    setSoundStatusText(statusText[status]);
  };

  const playSound = (id: string, level: PlaybackLevel) => {
    const started = startSound(id, level, updateSoundStatus);
    setSoundPlaying(started);
    if (!started) setSoundStatusText('This station is unavailable.');
  };

  // Wall-clock timing instead of tick counting: elapsed is derived from
  // Date.now() minus accumulated pause time, so background tabs and throttled
  // intervals stay accurate. The interval below only forces re-renders.
  const startedAtRef = useRef<number | null>(null);
  const pausedTotalRef = useRef(0);
  const pauseStartedAtRef = useRef<number | null>(null);
  const activeTaskIdRef = useRef(activeTaskId);
  const logSessionRef = useRef(logSession);

  useEffect(() => {
    activeTaskIdRef.current = activeTaskId;
  }, [activeTaskId]);

  useEffect(() => {
    logSessionRef.current = logSession;
  }, [logSession]);

  useEffect(() => () => stopSound(), []);

  const shieldActive = phase === 'running' && sessionType === 'focus' && blockingEnabled;

  useEffect(() => {
    setFocusSessionActive(phase === 'running');
    return () => setFocusSessionActive(false);
  }, [phase]);

  useEffect(() => {
    if (!shieldActive) {
      setShielded(false);
      return;
    }
    const onBlur = () => {
      // Only trigger when switching to another tab/app/window.
      // Don't trigger when the screen turns off (visibility becomes hidden
      // without a user-initiated focus change to another app in this context).
      if (document.visibilityState === 'visible') {
        setShielded(true);
      }
    };
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('blur', onBlur);
    };
  }, [shieldActive]);

  const computeElapsedMilliseconds = useCallback((): number => {
    if (startedAtRef.current == null) return 0;
    const now = Date.now();
    const pausedMs = pausedTotalRef.current + (pauseStartedAtRef.current != null ? now - pauseStartedAtRef.current : 0);
    return Math.max(0, now - startedAtRef.current - pausedMs);
  }, []);
  const computeElapsed = useCallback(
    () => Math.round(computeElapsedMilliseconds() / 1000),
    [computeElapsedMilliseconds]
  );

  // Re-render tick — only while actively running.
  useEffect(() => {
    if (phase !== 'running' || isPaused) return;
    const id = setInterval(() => {
      setElapsedSeconds(computeElapsed());
    }, 500);
    return () => clearInterval(id);
  }, [phase, isPaused, computeElapsed]);

  // Break auto-end and overtime nudge.
  useEffect(() => {
    if (phase !== 'running') return;

    if (sessionType === 'break') {
      if (computeElapsedMilliseconds() >= targetSeconds * 1000) {
        notifyBreakEnded();
        setElapsedSeconds(0);
        startedAtRef.current = null;
        setPhase('setup');
        setSessionType('focus');
      }
      return;
    }

    if (!overtimeNotifiedRef.current && computeElapsedMilliseconds() >= targetSeconds * 1000) {
      overtimeNotifiedRef.current = true;
      notifyOvertime();
    }

  }, [computeElapsedMilliseconds, elapsedSeconds, phase, sessionType, targetSeconds]);

  const startSession = (minutes: number) => {
    overtimeNotifiedRef.current = false;
    setDurationMinutes(minutes);
    setTargetSeconds(minutes * 60);
    const resume = resumeSeconds > 0 ? Math.floor(resumeSeconds) : 0;
    if (resume >= minutes * 60) overtimeNotifiedRef.current = true;
    setElapsedSeconds(resume);
    startedAtRef.current = Date.now() - resume * 1000;
    pausedTotalRef.current = 0;
    pauseStartedAtRef.current = null;
    saveResume(0);
    setSessionType('focus');
    setIsPaused(false);
    setPhase('running');
    trackAnalyticsEvent('focus_session_started', {
      planned_duration_minutes: minutes,
      blocking_enabled: blockingEnabled,
      resumed: resume > 0
    });
    playSound(soundId, playbackLevel);
    notifySessionStarted(minutes, blockingEnabled);
    if (blockingEnabled) void startNativeBlocking(preferences.blockingRules);
  };

  const startBreak = () => {
    void endNativeBlocking();
    stopSound();
    setSoundPlaying(false);
    setSoundStatusText(null);
    setTargetSeconds(Math.max(60, preferences.breakLength * 60));
    setElapsedSeconds(0);
    startedAtRef.current = Date.now();
    pausedTotalRef.current = 0;
    pauseStartedAtRef.current = null;
    setSessionType('break');
    setIsPaused(false);
    setPhase('running');
    notifyBreakStarted(preferences.breakLength);
  };

  const togglePause = () => {
    const now = Date.now();
    if (isPaused) {
      pausedTotalRef.current += now - (pauseStartedAtRef.current ?? now);
      pauseStartedAtRef.current = null;
      if (sessionType === 'focus') notifySessionResumed();
      if (sessionType === 'focus' && blockingEnabled) void resumeNativeBlocking(preferences.blockingRules);
    } else {
      pauseStartedAtRef.current = now;
      setElapsedSeconds(computeElapsed());
      if (sessionType === 'focus') notifySessionPaused();
      if (sessionType === 'focus' && blockingEnabled) void pauseNativeBlocking();
    }
    setIsPaused(!isPaused);
  };

  const changeSound = (id: string) => {
    setSoundId(id);
    if (phase === 'running' && sessionType === 'focus') {
      playSound(id, playbackLevel);
    }
  };

  const changePlaybackLevel = (level: PlaybackLevel) => {
    setPlaybackLevel(level);
    if (phase === 'running' && sessionType === 'focus' && soundPlaying) {
      setSoundLevel(level);
    }
  };

  const toggleSound = () => {
    if (soundPlaying) {
      stopSound();
      setSoundPlaying(false);
      setSoundStatusText(null);
    } else {
      playSound(soundId, playbackLevel);
    }
  };

  const endSession = () => {
    void endNativeBlocking();
    if (sessionType === 'break') {
      stopSound();
      setSoundPlaying(false);
      setElapsedSeconds(0);
      startedAtRef.current = null;
      setPhase('setup');
      setSessionType('focus');
      return;
    }

    stopSound();
    setSoundPlaying(false);
    const focusedSeconds = computeElapsed();
    if (focusedSeconds >= MIN_LOGGABLE_SECONDS) {
      if (focusedSeconds < targetSeconds) {
        // Stopped partway — keep the progress so the next session can resume here.
        saveResume(focusedSeconds);
        startedAtRef.current = null;
        pausedTotalRef.current = 0;
        pauseStartedAtRef.current = null;
        setElapsedSeconds(focusedSeconds);
        setPhase('setup');
        return;
      }
      const durationSeconds = focusedSeconds;
      const minutes = Math.max(1, Math.round(durationSeconds / 60));
      trackAnalyticsEvent('focus_session_completed', {
        duration_minutes: minutes,
        planned_duration_minutes: Math.round(targetSeconds / 60),
        linked_to_task: Boolean(activeTaskId)
      });
      logSession(durationSeconds, activeTaskId ?? undefined);
      setCompletedMinutes(minutes);
      startedAtRef.current = null;
      saveResume(0);
      if (preferences.autoStartBreaks) {
        startBreak();
        return;
      }
      setElapsedSeconds(0);
      setPhase('complete');
    } else {
      saveResume(0);
      setElapsedSeconds(0);
      startedAtRef.current = null;
      setPhase('setup');
    }
  };

  const activeTask = tasks.find((t) => t.id === activeTaskId);

  if (phase === 'setup') {
    return (
      <>
        <SessionSetup
          durationMinutes={durationMinutes}
          onChangeDuration={setDurationMinutes}
          soundId={soundId}
          onChangeSound={setSoundId}
          playbackLevel={playbackLevel}
          onChangePlaybackLevel={changePlaybackLevel}
          blockingEnabled={blockingEnabled}
          onToggleBlocking={setBlockingEnabled}
          activeTask={activeTask}
          resumeSeconds={resumeSeconds}
          onDiscardResume={() => saveResume(0)}
          onSharedFocus={() => navigate('/app/shared')}
          onStart={() => startSession(durationMinutes)}
          onUpgrade={setUpgrade} />
        <UpgradeSheet feature={upgrade} onClose={() => setUpgrade(null)} />
      </>
    );
  }

  if (phase === 'running') {
    return (
      <>
        <ActiveSession
          sessionType={sessionType}
          elapsedSeconds={elapsedSeconds}
          targetSeconds={targetSeconds}
          isPaused={isPaused}
          onTogglePause={togglePause}
          onEnd={endSession}
          strictMode={preferences.strictMode}
          soundId={soundId}
          playbackLevel={playbackLevel}
          soundStatusText={soundStatusText}
          soundPlaying={soundPlaying}
          onChangeSound={changeSound}
          onChangePlaybackLevel={changePlaybackLevel}
          onToggleSound={toggleSound}
          onUpgrade={setUpgrade}
          hasPremiumAccess={premiumAccess}
          blockingEnabled={blockingEnabled && sessionType === 'focus'}
          activeTask={activeTask} />
        <FocusShield
          visible={shielded}
          taskTitle={activeTask?.title}
          onContinue={() => setShielded(false)}
          onEndSession={endSession} />
        <UpgradeSheet feature={upgrade} onClose={() => setUpgrade(null)} />
      </>
    );
  }

  return <>
      <SessionComplete minutes={completedMinutes} breakMinutes={preferences.breakLength} onBreak={startBreak} onDone={endSession} />
      <UpgradeSheet feature={upgrade} onClose={() => setUpgrade(null)} />
    </>;
}