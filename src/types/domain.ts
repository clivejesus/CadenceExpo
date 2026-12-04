import { BlockingRule } from './blocklist';

export interface Task {
  id: string;
  title: string;
  subject: string;
  estimatedPomodoros: number;
  completedPomodoros: number;
  dueDate: string;
  completed: boolean;
  createdAt: number;
  updatedAt: number;
  deleted: boolean;
}

export interface FocusSession {
  id: string;
  date: string;
  durationMinutes: number;
  durationSeconds: number;
  type: 'focus' | 'break';
  completed: boolean;
  taskId?: string;
  createdAt: number;
  updatedAt: number;
  deleted: boolean;
}

export interface Preferences {
  defaultDuration: number;
  breakLength: number;
  autoStartBreaks: boolean;
  sessionReminders: boolean;
  taskReminders: boolean;
  dailySummary: boolean;
  blockDuringFocus: boolean;
  strictMode: boolean;
  dailyGoalMinutes: number;
  blockingRules: BlockingRule[];
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  school: string;
  avatarUrl: string;
  plan: 'free' | 'pro';
  memberSince: string;
  timezone: string;
}

export interface CadenceSnapshot {
  tasks: Task[];
  sessions: FocusSession[];
  preferences: Preferences;
  preferencesUpdatedAt: number;
  profile: UserProfile;
  profileUpdatedAt: number;
}
