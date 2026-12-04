import { SupabaseClient } from '@supabase/supabase-js';
import { defaultPreferences, defaultProfile } from '../data/defaults';
import { sanitizeAvatarUrl, sanitizeBlockingRules, sanitizeEmail, sanitizeText } from '../data/sanitize';
import { CadenceSnapshot, FocusSession, Preferences, Task, UserProfile } from '../types/domain';

type RemoteRow = Record<string, unknown>;

function timestamp(row: RemoteRow): number {
  const value = Number(row.updated_at);
  return Number.isFinite(value) ? value : 0;
}

function taskFromRemote(row: RemoteRow): Task {
  const now = timestamp(row);
  return {
    id: String(row.id),
    title: sanitizeText(row.title, 140) || 'Untitled task',
    subject: sanitizeText(row.subject, 60) || 'General',
    estimatedPomodoros: Number(row.estimated_pomodoros) || 1,
    completedPomodoros: Number(row.completed_pomodoros) || 0,
    dueDate: sanitizeText(row.due_date, 10),
    completed: Boolean(row.completed),
    createdAt: Number(row.created_at) || now,
    updatedAt: now,
    deleted: Boolean(row.deleted),
  };
}

function sessionFromRemote(row: RemoteRow): FocusSession {
  const now = timestamp(row);
  const durationSeconds = Number(row.duration_seconds) || Number(row.duration_minutes) * 60;
  return {
    id: String(row.id),
    date: String(row.date),
    durationMinutes: Math.round(durationSeconds / 60),
    durationSeconds,
    type: row.type === 'break' ? 'break' : 'focus',
    completed: Boolean(row.completed),
    taskId: row.task_id ? String(row.task_id) : undefined,
    createdAt: Number(row.created_at) || now,
    updatedAt: now,
    deleted: Boolean(row.deleted),
  };
}

function preferencesFromRemote(row: RemoteRow): Preferences {
  return {
    defaultDuration: Number(row.default_duration) || defaultPreferences.defaultDuration,
    breakLength: Number(row.break_length) || defaultPreferences.breakLength,
    autoStartBreaks: row.auto_start_breaks == null ? true : Boolean(row.auto_start_breaks),
    sessionReminders: row.session_reminders == null ? true : Boolean(row.session_reminders),
    taskReminders: row.task_reminders == null ? true : Boolean(row.task_reminders),
    dailySummary: Boolean(row.daily_summary),
    blockDuringFocus: row.block_during_focus == null ? true : Boolean(row.block_during_focus),
    strictMode: Boolean(row.strict_mode),
    dailyGoalMinutes: Number(row.daily_goal_minutes) || defaultPreferences.dailyGoalMinutes,
    blockingRules: sanitizeBlockingRules(row.blocking_rules),
  };
}

function profileFromRemote(row: RemoteRow, userId: string): UserProfile {
  return {
    id: userId,
    name: sanitizeText(row.name, 60),
    email: sanitizeEmail(row.email),
    school: sanitizeText(row.school, 80),
    avatarUrl: sanitizeAvatarUrl(row.avatar_url) || 'preset:adventurer-ember',
    plan: row.plan === 'pro' ? 'pro' : 'free',
    memberSince: sanitizeText(row.member_since, 40),
    timezone: sanitizeText(row.timezone, 64),
  };
}

function taskToRemote(task: Task, userId: string): RemoteRow {
  return {
    id: task.id,
    user_id: userId,
    title: task.title,
    subject: task.subject,
    estimated_pomodoros: task.estimatedPomodoros,
    completed_pomodoros: task.completedPomodoros,
    due_date: task.dueDate,
    completed: task.completed,
    created_at: task.createdAt,
    updated_at: task.updatedAt,
    deleted: task.deleted,
  };
}

function sessionToRemote(session: FocusSession, userId: string): RemoteRow {
  return {
    id: session.id,
    user_id: userId,
    date: session.date,
    duration_minutes: session.durationMinutes,
    duration_seconds: session.durationSeconds,
    type: session.type,
    completed: session.completed,
    task_id: session.taskId ?? null,
    created_at: session.createdAt,
    updated_at: session.updatedAt,
    deleted: session.deleted,
  };
}

function preferencesToRemote(preferences: Preferences, userId: string, updatedAt: number): RemoteRow {
  return {
    user_id: userId,
    default_duration: preferences.defaultDuration,
    break_length: preferences.breakLength,
    auto_start_breaks: preferences.autoStartBreaks,
    session_reminders: preferences.sessionReminders,
    task_reminders: preferences.taskReminders,
    daily_summary: preferences.dailySummary,
    block_during_focus: preferences.blockDuringFocus,
    strict_mode: preferences.strictMode,
    daily_goal_minutes: preferences.dailyGoalMinutes,
    blocking_rules: preferences.blockingRules,
    updated_at: updatedAt,
  };
}

function profileToRemote(profile: UserProfile, userId: string, updatedAt: number): RemoteRow {
  return {
    user_id: userId,
    name: profile.name,
    email: profile.email,
    school: profile.school,
    avatar_url: profile.avatarUrl,
    timezone: profile.timezone,
    updated_at: updatedAt,
  };
}

function mergeRows<T extends { id: string; updatedAt: number }>(
  localRows: T[],
  remoteRows: RemoteRow[],
  fromRemote: (row: RemoteRow) => T,
): { rows: T[]; localWinners: T[] } {
  const localById = new Map(localRows.map((row) => [row.id, row]));
  const merged = new Map<string, T>();
  const localWinners: T[] = [];

  for (const remote of remoteRows) {
    const remoteRow = fromRemote(remote);
    const local = localById.get(remoteRow.id);
    if (local && local.updatedAt >= remoteRow.updatedAt) {
      merged.set(local.id, local);
      localWinners.push(local);
    } else {
      merged.set(remoteRow.id, remoteRow);
    }
    localById.delete(remoteRow.id);
  }

  for (const local of localById.values()) {
    merged.set(local.id, local);
    localWinners.push(local);
  }

  return { rows: [...merged.values()], localWinners };
}

export async function syncSnapshot(
  client: SupabaseClient,
  userId: string,
  local: CadenceSnapshot,
): Promise<CadenceSnapshot> {
  const [taskResult, sessionResult, preferencesResult, profileResult] = await Promise.all([
    client.from('tasks').select('*').eq('user_id', userId),
    client.from('focus_sessions').select('*').eq('user_id', userId),
    client.from('preferences').select('*').eq('user_id', userId).maybeSingle(),
    client.from('profile').select('*').eq('user_id', userId).maybeSingle(),
  ]);
  for (const result of [taskResult, sessionResult, preferencesResult, profileResult]) {
    if (result.error) throw result.error;
  }

  const tasks = mergeRows(local.tasks, (taskResult.data ?? []) as RemoteRow[], taskFromRemote);
  const sessions = mergeRows(local.sessions, (sessionResult.data ?? []) as RemoteRow[], sessionFromRemote);
  const remotePreferences = preferencesResult.data as RemoteRow | null;
  const remoteProfile = profileResult.data as RemoteRow | null;
  const remotePreferencesUpdatedAt = remotePreferences ? timestamp(remotePreferences) : 0;
  const remoteProfileUpdatedAt = remoteProfile ? timestamp(remoteProfile) : 0;

  const useLocalPreferences = local.preferencesUpdatedAt >= remotePreferencesUpdatedAt;
  const preferences = useLocalPreferences || !remotePreferences
    ? local.preferences
    : preferencesFromRemote(remotePreferences);
  const preferencesUpdatedAt = useLocalPreferences || !remotePreferences
    ? local.preferencesUpdatedAt
    : remotePreferencesUpdatedAt;

  const remoteUserProfile = remoteProfile ? profileFromRemote(remoteProfile, userId) : null;
  const useLocalProfile = local.profileUpdatedAt >= remoteProfileUpdatedAt;
  const profile = useLocalProfile || !remoteUserProfile
    ? { ...local.profile, id: userId }
    : remoteUserProfile;
  if (remoteUserProfile) {
    profile.plan = remoteUserProfile.plan;
    profile.memberSince = remoteUserProfile.memberSince;
  }
  const profileUpdatedAt = useLocalProfile || !remoteProfile
    ? local.profileUpdatedAt
    : remoteProfileUpdatedAt;

  const writes: PromiseLike<{ error: { message: string } | null }>[] = [];
  if (tasks.localWinners.length > 0) {
    writes.push(client.from('tasks').upsert(tasks.localWinners.map((task) => taskToRemote(task, userId)), { onConflict: 'id' }));
  }
  if (sessions.localWinners.length > 0) {
    writes.push(client.from('focus_sessions').upsert(sessions.localWinners.map((session) => sessionToRemote(session, userId)), { onConflict: 'id' }));
  }
  if (!remotePreferences || useLocalPreferences && local.preferencesUpdatedAt > remotePreferencesUpdatedAt) {
    writes.push(client.from('preferences').upsert(
      preferencesToRemote(preferences, userId, preferencesUpdatedAt || Date.now()),
      { onConflict: 'user_id' },
    ));
  }
  if (!remoteProfile || useLocalProfile && local.profileUpdatedAt > remoteProfileUpdatedAt) {
    writes.push(client.from('profile').upsert(
      profileToRemote(profile, userId, profileUpdatedAt || Date.now()),
      { onConflict: 'user_id' },
    ));
  }

  const results = await Promise.all(writes);
  const failedWrite = results.find((result) => result.error);
  if (failedWrite?.error) throw new Error(`Cloud sync failed: ${failedWrite.error.message}`);

  return {
    tasks: tasks.rows,
    sessions: sessions.rows,
    preferences,
    preferencesUpdatedAt,
    profile,
    profileUpdatedAt,
  };
}
