import { createContext, useContext, useMemo, useState, ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { addTask, updateTask, clearCompletedTasks, toggleTask, logSession } from '../db/repo';
import { scheduleSync } from '../db/sync';
import { useAuth } from './AuthContext';
import { useSettings } from './SettingsContext';
import { Task, TaskEditInput } from '../types/task';
import { FocusSession } from '../types/session';
import { calculateCurrentStreak, todayFocusMinutes, weeklyFocusMinutes } from '../utils/streak';
import { buildStats, GamificationStats, LevelInfo, BadgeStatus, todayGoalMinutes, goalMet } from '../utils/gamification';
import { trackAnalyticsEvent } from '../lib/analytics';

interface AppDataContextValue {
  tasks: Task[];
  addTask: (task: Omit<Task, 'id' | 'completedPomodoros' | 'completed'>) => void;
  updateTask: (id: string, task: TaskEditInput) => void;
  clearCompletedTasks: () => Promise<number>;
  toggleTask: (id: string) => void;
  sessions: FocusSession[];
  logSession: (durationSeconds: number, taskId?: string) => void;
  activeTaskId: string | null;
  setActiveTaskId: (id: string | null) => void;
  currentStreak: number;
  todayMinutes: number;
  weeklyData: {day: string;minutes: number;}[];
  totalSessionsCompleted: number;
  gamification: GamificationStats;
  level: LevelInfo;
  badges: BadgeStatus[];
  dailyGoalMinutes: number;
  todayGoalMinutes: number;
  goalMetToday: boolean;
}

const AppDataContext = createContext<AppDataContextValue | undefined>(undefined);

export function AppDataProvider({ children }: {children: ReactNode;}) {
  const { user } = useAuth();
  const { preferences } = useSettings();
  const uid = user?.id ?? null;

  const tasks = useLiveQuery(
    () =>
      uid === null
        ? db.tasks.filter((r) => r.userId === null && !r.deleted).toArray()
        : db.tasks.where('userId').equals(uid).and((r) => !r.deleted).toArray(),
    [uid],
    []
  );

  const sessions = useLiveQuery(
    () =>
      uid === null
        ? db.focusSessions.filter((r) => r.userId === null && !r.deleted).toArray()
        : db.focusSessions.where('userId').equals(uid).and((r) => !r.deleted).toArray(),
    [uid],
    []
  );

  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);

  const handleAddTask = (task: Omit<Task, 'id' | 'completedPomodoros' | 'completed'>) => {
    void addTask(task).then((createdTask) => {
      scheduleSync();
      trackAnalyticsEvent('task_created', { estimated_sessions: createdTask.estimatedPomodoros });
    });
  };

  const handleUpdateTask = (id: string, task: TaskEditInput) => {
    void updateTask(id, task).then(() => scheduleSync());
  };

  const handleClearCompletedTasks = async () => {
    const clearedCount = await clearCompletedTasks();
    if (clearedCount > 0) scheduleSync();
    return clearedCount;
  };

  const handleToggleTask = (id: string) => {
    void toggleTask(id).then(() => scheduleSync());
  };

  const handleLogSession = (durationSeconds: number, taskId?: string) => {
    void logSession(durationSeconds, taskId).then(() => scheduleSync());
  };

  const currentStreak = useMemo(() => calculateCurrentStreak(sessions), [sessions]);
  const todayMinutes = useMemo(() => todayFocusMinutes(sessions), [sessions]);
  const weeklyData = useMemo(() => weeklyFocusMinutes(sessions), [sessions]);
  const totalSessionsCompleted = useMemo(
    () => sessions.filter((s) => s.type === 'focus' && s.completed).length,
    [sessions]
  );

  const dailyGoalMinutes = preferences.dailyGoalMinutes ?? 60;
  const gamification = useMemo(
    () => buildStats(sessions, currentStreak, dailyGoalMinutes),
    [sessions, currentStreak, dailyGoalMinutes]
  );
  const todayGoalMin = useMemo(() => todayGoalMinutes(sessions), [sessions]);
  const goalMetToday = useMemo(
    () => goalMet(sessions, dailyGoalMinutes),
    [sessions, dailyGoalMinutes]
  );

  const value: AppDataContextValue = {
    tasks,
    addTask: handleAddTask,
    updateTask: handleUpdateTask,
    clearCompletedTasks: handleClearCompletedTasks,
    toggleTask: handleToggleTask,
    sessions,
    logSession: handleLogSession,
    activeTaskId,
    setActiveTaskId,
    currentStreak,
    todayMinutes,
    weeklyData,
    totalSessionsCompleted,
    gamification,
    level: gamification.level,
    badges: gamification.badges,
    dailyGoalMinutes,
    todayGoalMinutes: todayGoalMin,
    goalMetToday
  };

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used within AppDataProvider');
  return ctx;
}