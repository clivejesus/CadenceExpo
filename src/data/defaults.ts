import { CadenceSnapshot, Preferences, UserProfile } from '../types/domain';

export const defaultPreferences: Preferences = {
  defaultDuration: 25,
  breakLength: 5,
  autoStartBreaks: true,
  sessionReminders: true,
  taskReminders: true,
  dailySummary: false,
  blockDuringFocus: true,
  strictMode: false,
  dailyGoalMinutes: 60,
  blockingRules: [],
};

export function defaultProfile(id = 'local'): UserProfile {
  return {
    id,
    name: '',
    email: '',
    school: '',
    avatarUrl: 'preset:adventurer-ember',
    plan: 'free',
    memberSince: '',
    timezone: '',
  };
}

export function defaultSnapshot(id = 'local'): CadenceSnapshot {
  return {
    tasks: [],
    sessions: [],
    preferences: { ...defaultPreferences, blockingRules: [] },
    preferencesUpdatedAt: 0,
    profile: defaultProfile(id),
    profileUpdatedAt: 0,
  };
}
