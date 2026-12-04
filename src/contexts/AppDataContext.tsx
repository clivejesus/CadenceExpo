import { format, subDays } from 'date-fns';
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useAuth } from './AuthContext';
import { clampInt, sanitizeText } from '../data/sanitize';
import { defaultSnapshot } from '../data/defaults';
import { readSnapshot, writeSnapshot } from '../lib/storage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { syncSnapshot } from '../lib/sync';
import { CadenceSnapshot, FocusSession, Preferences, Task, UserProfile } from '../types/domain';

type NewTask = Pick<Task, 'title' | 'subject' | 'estimatedPomodoros' | 'dueDate'>;
type EditTask = Pick<Task, 'title' | 'subject' | 'estimatedPomodoros' | 'dueDate'>;

interface AppDataContextValue {
  tasks: Task[];
  sessions: FocusSession[];
  profile: UserProfile;
  preferences: Preferences;
  loading: boolean;
  syncError: string;
  currentStreak: number;
  todayMinutes: number;
  weeklyData: { day: string; minutes: number }[];
  activeTaskId: string | null;
  setActiveTaskId: (id: string | null) => void;
  addTask: (task: NewTask) => void;
  updateTask: (id: string, task: EditTask) => void;
  toggleTask: (id: string) => void;
  clearCompletedTasks: () => number;
  logSession: (durationSeconds: number, taskId?: string) => void;
  updatePreferences: (patch: Partial<Preferences>) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  syncNow: () => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function localDate(date = new Date()): string {
  return format(date, 'yyyy-MM-dd');
}

function hasLocalData(snapshot: CadenceSnapshot | null): snapshot is CadenceSnapshot {
  return Boolean(snapshot && (
    snapshot.tasks.length > 0 ||
    snapshot.sessions.length > 0 ||
    snapshot.preferencesUpdatedAt > 0 ||
    snapshot.profileUpdatedAt > 0
  ));
}

function adoptLocalSnapshot(local: CadenceSnapshot, account: CadenceSnapshot, userId: string): CadenceSnapshot {
  const now = Date.now();
  const tasks = new Map(account.tasks.map((task) => [task.id, task]));
  for (const task of local.tasks) tasks.set(task.id, { ...task, updatedAt: now });
  const sessions = new Map(account.sessions.map((session) => [session.id, session]));
  for (const session of local.sessions) sessions.set(session.id, { ...session, updatedAt: now });

  const profile = {
    ...account.profile,
    name: local.profile.name || account.profile.name,
    email: local.profile.email || account.profile.email,
    school: local.profile.school || account.profile.school,
    avatarUrl: local.profile.avatarUrl || account.profile.avatarUrl,
    id: userId,
  };

  return {
    tasks: [...tasks.values()],
    sessions: [...sessions.values()],
    preferences: local.preferencesUpdatedAt > 0 ? local.preferences : account.preferences,
    preferencesUpdatedAt: local.preferencesUpdatedAt > 0 ? now : account.preferencesUpdatedAt,
    profile,
    profileUpdatedAt: local.profileUpdatedAt > 0 ? now : account.profileUpdatedAt,
  };
}

export function AppDataProvider({ children }: PropsWithChildren) {
  const { user, isGuest } = useAuth();
  const ownerId = user && !isGuest ? user.id : 'local';
  const [snapshot, setSnapshot] = useState<CadenceSnapshot>(() => defaultSnapshot(ownerId));
  const snapshotRef = useRef(snapshot);
  const ownerRef = useRef(ownerId);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState('');
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSyncError('');
    ownerRef.current = ownerId;

    void (async () => {
      const [stored, local] = await Promise.all([
        readSnapshot(ownerId),
        ownerId === 'local' ? Promise.resolve(null) : readSnapshot('local'),
      ]);
      let next = stored ?? defaultSnapshot(ownerId);
      if (ownerId !== 'local' && hasLocalData(local)) {
        next = adoptLocalSnapshot(local, next, ownerId);
        await writeSnapshot(ownerId, next);
      }
      if (active) {
        snapshotRef.current = next;
        setSnapshot(next);
        setLoading(false);
      }
    })().catch((error: unknown) => {
      if (!active) return;
      console.error('[data] local data restore failed:', error);
      setSyncError(error instanceof Error ? error.message : 'Could not load local data.');
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [ownerId]);

  const runSync = useCallback(async (current: CadenceSnapshot) => {
    if (!supabase || !isSupabaseConfigured || !user || isGuest || ownerRef.current !== user.id) return;
    try {
      const remote = await syncSnapshot(supabase, user.id, current);
      if (ownerRef.current !== user.id) return;
      snapshotRef.current = remote;
      setSnapshot(remote);
      setSyncError('');
      await writeSnapshot(user.id, remote);
    } catch (error) {
      console.error('[sync] Expo sync failed:', error);
      setSyncError(error instanceof Error ? error.message : 'Cloud sync failed.');
    }
  }, [user, isGuest]);

  const syncNow = useCallback(async () => {
    await runSync(snapshotRef.current);
  }, [runSync]);

  useEffect(() => {
    if (loading || !user || isGuest || !isSupabaseConfigured) return;
    void runSync(snapshotRef.current);
    const onAppState = (state: AppStateStatus) => {
      if (state === 'active') void runSync(snapshotRef.current);
    };
    const appStateSubscription = AppState.addEventListener('change', onAppState);
    const onOnline = () => void runSync(snapshotRef.current);
    if (typeof window !== 'undefined') window.addEventListener('online', onOnline);
    return () => {
      appStateSubscription.remove();
      if (typeof window !== 'undefined') window.removeEventListener('online', onOnline);
    };
  }, [loading, user, isGuest, runSync]);

  const commit = useCallback((update: (current: CadenceSnapshot) => CadenceSnapshot) => {
    const next = update(snapshotRef.current);
    snapshotRef.current = next;
    setSnapshot(next);
    void writeSnapshot(ownerRef.current, next).catch((error) => {
      console.error('[data] local data save failed:', error);
      setSyncError(error instanceof Error ? error.message : 'Could not save local data.');
    });

    if (user && !isGuest && isSupabaseConfigured) {
      if (syncTimer.current) clearTimeout(syncTimer.current);
      syncTimer.current = setTimeout(() => void runSync(snapshotRef.current), 800);
    }
  }, [user, isGuest, runSync]);

  useEffect(() => () => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
  }, []);

  const addTask = useCallback((input: NewTask) => {
    const now = Date.now();
    const task: Task = {
      id: makeId('t'),
      title: sanitizeText(input.title, 140) || 'Untitled task',
      subject: sanitizeText(input.subject, 60) || 'General',
      estimatedPomodoros: clampInt(input.estimatedPomodoros, 1, 20),
      completedPomodoros: 0,
      dueDate: sanitizeText(input.dueDate, 10),
      completed: false,
      createdAt: now,
      updatedAt: now,
      deleted: false,
    };
    commit((current) => ({ ...current, tasks: [...current.tasks, task] }));
  }, [commit]);

  const updateTask = useCallback((id: string, input: EditTask) => {
    commit((current) => ({
      ...current,
      tasks: current.tasks.map((task) => {
        if (task.id !== id || task.deleted) return task;
        const estimatedPomodoros = Math.max(task.completedPomodoros, clampInt(input.estimatedPomodoros, 1, 20));
        return {
          ...task,
          title: sanitizeText(input.title, 140) || 'Untitled task',
          subject: sanitizeText(input.subject, 60) || 'General',
          estimatedPomodoros,
          dueDate: sanitizeText(input.dueDate, 10),
          completed: task.completed && estimatedPomodoros <= task.completedPomodoros,
          updatedAt: Date.now(),
        };
      }),
    }));
  }, [commit]);

  const toggleTask = useCallback((id: string) => {
    commit((current) => ({
      ...current,
      tasks: current.tasks.map((task) => task.id === id
        ? { ...task, completed: !task.completed, updatedAt: Date.now() }
        : task),
    }));
  }, [commit]);

  const clearCompletedTasks = useCallback(() => {
    const now = Date.now();
    const completed = snapshotRef.current.tasks.filter((task) => task.completed && !task.deleted);
    if (completed.length > 0) {
      const ids = new Set(completed.map((task) => task.id));
      commit((current) => ({
        ...current,
        tasks: current.tasks.map((task) => ids.has(task.id) ? { ...task, deleted: true, updatedAt: now } : task),
      }));
    }
    return completed.length;
  }, [commit]);

  const logSession = useCallback((durationSeconds: number, taskId?: string) => {
    const now = Date.now();
    const seconds = Math.max(0, Math.round(durationSeconds));
    const session: FocusSession = {
      id: makeId('s'),
      date: localDate(),
      durationMinutes: Math.round(seconds / 60),
      durationSeconds: seconds,
      type: 'focus',
      completed: true,
      taskId,
      createdAt: now,
      updatedAt: now,
      deleted: false,
    };
    commit((current) => ({
      ...current,
      sessions: [...current.sessions, session],
      tasks: taskId
        ? current.tasks.map((task) => task.id === taskId
          ? {
              ...task,
              completedPomodoros: task.completedPomodoros + 1,
              completed: task.completed || task.completedPomodoros + 1 >= task.estimatedPomodoros,
              updatedAt: now,
            }
          : task)
        : current.tasks,
    }));
  }, [commit]);

  const updatePreferences = useCallback((patch: Partial<Preferences>) => {
    commit((current) => {
      const preferences = { ...current.preferences, ...patch };
      if (patch.defaultDuration !== undefined) preferences.defaultDuration = clampInt(patch.defaultDuration, 1, 180);
      if (patch.breakLength !== undefined) preferences.breakLength = clampInt(patch.breakLength, 1, 60);
      if (patch.dailyGoalMinutes !== undefined) preferences.dailyGoalMinutes = clampInt(patch.dailyGoalMinutes, 5, 720);
      return { ...current, preferences, preferencesUpdatedAt: Date.now() };
    });
  }, [commit]);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    const { plan: _plan, memberSince: _memberSince, ...safePatch } = patch;
    void _plan;
    void _memberSince;
    commit((current) => ({
      ...current,
      profile: {
        ...current.profile,
        ...safePatch,
        id: ownerRef.current,
        name: safePatch.name === undefined ? current.profile.name : sanitizeText(safePatch.name, 60),
        email: safePatch.email === undefined ? current.profile.email : sanitizeText(safePatch.email, 254),
        school: safePatch.school === undefined ? current.profile.school : sanitizeText(safePatch.school, 80),
        avatarUrl: safePatch.avatarUrl === undefined ? current.profile.avatarUrl : sanitizeText(safePatch.avatarUrl, 2000),
        timezone: safePatch.timezone === undefined ? current.profile.timezone : sanitizeText(safePatch.timezone, 64),
      },
      profileUpdatedAt: Date.now(),
    }));
  }, [commit]);

  const tasks = useMemo(() => snapshot.tasks.filter((task) => !task.deleted), [snapshot.tasks]);
  const sessions = useMemo(() => snapshot.sessions.filter((session) => !session.deleted), [snapshot.sessions]);
  const currentStreak = useMemo(() => {
    const days = new Set(sessions.filter((session) => session.type === 'focus' && session.completed).map((session) => session.date));
    let cursor = new Date();
    let count = 0;
    while (days.has(localDate(cursor))) {
      count += 1;
      cursor = subDays(cursor, 1);
    }
    return count;
  }, [sessions]);
  const todayMinutes = useMemo(() => {
    const today = localDate();
    return sessions
      .filter((session) => session.date === today && session.type === 'focus' && session.completed)
      .reduce((sum, session) => sum + session.durationMinutes, 0);
  }, [sessions]);
  const weeklyData = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const day = subDays(new Date(), 6 - index);
    const key = localDate(day);
    return {
      day: format(day, 'EEE'),
      minutes: sessions
        .filter((session) => session.date === key && session.type === 'focus' && session.completed)
        .reduce((sum, session) => sum + session.durationMinutes, 0),
    };
  }), [sessions]);

  const value: AppDataContextValue = {
    tasks,
    sessions,
    profile: snapshot.profile,
    preferences: snapshot.preferences,
    loading,
    syncError,
    currentStreak,
    todayMinutes,
    weeklyData,
    activeTaskId,
    setActiveTaskId,
    addTask,
    updateTask,
    toggleTask,
    clearCompletedTasks,
    logSession,
    updatePreferences,
    updateProfile,
    syncNow,
  };

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const value = useContext(AppDataContext);
  if (!value) throw new Error('useAppData must be used within AppDataProvider');
  return value;
}
