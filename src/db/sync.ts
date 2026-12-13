import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { db, SyncTableName, SyncStateRow } from './db';
import { getSyncUserId } from './repo';
import { TaskRow, SessionRow, PreferencesRow, ProfileRow } from './db';
import { sanitizeText, sanitizeName, sanitizeEmail, sanitizeAvatarUrl, sanitizeBlockingRules } from '../utils/sanitize';
import { roundWhole } from '../utils/time';

type RemoteTable = 'tasks' | 'focus_sessions' | 'preferences' | 'profile';

const PULL_PAGE_SIZE = 1000;

function remoteTableName(table: SyncTableName): RemoteTable {
  return table === 'focusSessions' ? 'focus_sessions' : (table as RemoteTable);
}

function taskToRemote(row: TaskRow, uid: string): Record<string, unknown> {
  return {
    id: row.id,
    user_id: uid,
    title: sanitizeText(row.title, 140) || 'Untitled task',
    subject: sanitizeText(row.subject, 60) || 'General',
    estimated_pomodoros: row.estimatedPomodoros,
    completed_pomodoros: row.completedPomodoros,
    due_date: sanitizeText(row.dueDate, 10),
    completed: row.completed,
    deleted: row.deleted,
    created_at: row.createdAt,
    updated_at: row.updatedAt
  };
}

function sessionToRemote(row: SessionRow, uid: string): Record<string, unknown> {
  const durationSeconds = roundWhole(row.durationSeconds ?? row.durationMinutes * 60);
  const durationMinutes = roundWhole(durationSeconds / 60);
  return {
    id: row.id,
    user_id: uid,
    date: row.date,
    duration_minutes: durationMinutes,
    duration_seconds: durationSeconds,
    type: row.type,
    completed: row.completed,
    task_id: row.taskId ?? null,
    deleted: row.deleted,
    created_at: row.createdAt,
    updated_at: row.updatedAt
  };
}

function preferencesToRemote(row: PreferencesRow, uid: string): Record<string, unknown> {
  return {
    user_id: uid,
    default_duration: row.value.defaultDuration,
    break_length: row.value.breakLength,
    auto_start_breaks: row.value.autoStartBreaks,
    session_reminders: row.value.sessionReminders,
    task_reminders: row.value.taskReminders,
    daily_summary: row.value.dailySummary,
    block_during_focus: row.value.blockDuringFocus,
    strict_mode: row.value.strictMode,
    daily_goal_minutes: row.value.dailyGoalMinutes ?? 60,
    blocking_rules: sanitizeBlockingRules(row.value.blockingRules),
    updated_at: row.updatedAt
  };
}

function profileToRemote(row: ProfileRow, uid: string): Record<string, unknown> {
  return {
    user_id: uid,
    name: sanitizeName(row.value.name, 60),
    email: sanitizeEmail(row.value.email),
    school: sanitizeText(row.value.school, 80),
    avatar_url: sanitizeAvatarUrl(row.value.avatarUrl) || 'preset:adventurer-ember',
    timezone: sanitizeText(row.value.timezone, 64),
    updated_at: row.updatedAt
  };
}

function toRemotePayload(table: SyncTableName, payload: unknown, uid: string): Record<string, unknown> {
  switch (table) {
    case 'tasks': return taskToRemote(payload as TaskRow, uid);
    case 'focusSessions': return sessionToRemote(payload as SessionRow, uid);
    case 'preferences': return preferencesToRemote(payload as PreferencesRow, uid);
    case 'profile': return profileToRemote(payload as ProfileRow, uid);
  }
}

async function pushOutbox(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const uid = getSyncUserId();
  if (!uid) return;

  const entries = await db.syncQueue.orderBy('updatedAt').toArray();
  for (const entry of entries) {
    if (entry.userId !== uid) continue;
    try {
      const table = remoteTableName(entry.table);
      if (entry.op === 'delete') {
        const keyCol = entry.table === 'preferences' || entry.table === 'profile' ? 'user_id' : 'id';
        const { error } = await supabase.from(table).delete().eq(keyCol, entry.entityId);
        if (error) throw error;
      } else {
        const payload = toRemotePayload(entry.table, entry.payload, uid);
        const onConflict = entry.table === 'preferences' || entry.table === 'profile' ? 'user_id' : 'id';
        const { error } = await supabase.from(table).upsert(payload, { onConflict });
        if (error) throw error;
      }
      await db.syncQueue.delete(entry.id!);
    } catch (err) {
      console.error('[sync] push failed, will retry:', err);
      break;
    }
  }
}

// LWW apply: a local row always wins ties, so we only replace when the remote copy is strictly newer.
async function applyRemote(remote: Record<string, unknown>): Promise<void> {
  const id = String(remote.id);
  if ('title' in remote) {
    const existing = await db.tasks.get(id);
    const updatedAt = Number(remote.updated_at);
    if (existing && existing.updatedAt >= updatedAt) return;
    if (remote.deleted) {
      await db.tasks.delete(id);
      return;
    }
    await db.tasks.put({
      id,
      userId: String(remote.user_id),
      title: sanitizeText(remote.title, 140) || 'Untitled task',
      subject: sanitizeText(remote.subject, 60) || 'General',
      estimatedPomodoros: Number(remote.estimated_pomodoros),
      completedPomodoros: Number(remote.completed_pomodoros),
      dueDate: sanitizeText(remote.due_date, 10),
      completed: Boolean(remote.completed),
      deleted: Boolean(remote.deleted),
      createdAt: Number(remote.created_at),
      updatedAt
    });
  } else if ('duration_minutes' in remote) {
    const existing = await db.focusSessions.get(id);
    const updatedAt = Number(remote.updated_at);
    if (existing && existing.updatedAt >= updatedAt) return;
    if (remote.deleted) {
      await db.focusSessions.delete(id);
      return;
    }
    const durationSeconds = roundWhole(
      remote.duration_seconds == null
        ? Number(remote.duration_minutes) * 60
        : Number(remote.duration_seconds)
    );
    await db.focusSessions.put({
      id,
      userId: String(remote.user_id),
      date: String(remote.date),
      durationMinutes: roundWhole(durationSeconds / 60),
      durationSeconds,
      type: remote.type === 'break' ? 'break' : 'focus',
      completed: Boolean(remote.completed),
      taskId: remote.task_id ? String(remote.task_id) : undefined,
      deleted: Boolean(remote.deleted),
      createdAt: Number(remote.created_at),
      updatedAt
    });
  } else if ('default_duration' in remote) {
    const uid = String(remote.user_id);
    const updatedAt = Number(remote.updated_at);
    const existing = await db.preferences.get(uid);
    if (existing && existing.updatedAt >= updatedAt) return;
    await db.preferences.put({
      key: uid,
      value: {
        defaultDuration: Number(remote.default_duration),
        breakLength: Number(remote.break_length),
        autoStartBreaks: Boolean(remote.auto_start_breaks),
        sessionReminders: Boolean(remote.session_reminders),
        taskReminders: Boolean(remote.task_reminders),
        dailySummary: Boolean(remote.daily_summary),
        blockDuringFocus: Boolean(remote.block_during_focus),
        strictMode: Boolean(remote.strict_mode),
        dailyGoalMinutes: Number(remote.daily_goal_minutes ?? 60),
        blockingRules: sanitizeBlockingRules(remote.blocking_rules)
      },
      updatedAt,
      deleted: false
    });
  } else {
    const uid = String(remote.user_id);
    const updatedAt = Number(remote.updated_at);
    const existing = await db.profile.get(uid);
    // Billing state is server-authoritative — always take it from the remote,
    // even when the local copy is otherwise newer.
    const remotePlan = (remote.plan as 'free' | 'pro') ?? 'free';
    const remoteMemberSince = String(remote.member_since ?? '');
    if (existing && existing.updatedAt >= updatedAt) {
      if (existing.value.plan !== remotePlan || existing.value.memberSince !== remoteMemberSince) {
        await db.profile.put({
          ...existing,
          value: { ...existing.value, plan: remotePlan, memberSince: remoteMemberSince }
        });
      }
      return;
    }
    await db.profile.put({
      key: uid,
      value: {
        id: uid,
        name: sanitizeName(remote.name, 60),
        email: sanitizeEmail(remote.email),
        school: sanitizeText(remote.school, 80),
        avatarUrl: sanitizeAvatarUrl(remote.avatar_url) || defaultAvatar(),
        plan: remotePlan,
        memberSince: remoteMemberSince,
        timezone: sanitizeText(remote.timezone, 64)
      },
      updatedAt,
      deleted: false
    });
  }
}

function defaultAvatar(): string {
  return 'preset:adventurer-ember';
}

async function pullTable(table: SyncTableName): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const uid = getSyncUserId();
  if (!uid) return;

  const watermarkKey = `${uid}|${table}`;
  const state = await db.syncState.get(watermarkKey);
  let watermark = state?.lastWatermark ?? 0;
  const remote = remoteTableName(table);

  for (;;) {
    const { data, error } = await supabase
      .from(remote)
      .select('*')
      .eq('user_id', uid)
      .gt('updated_at', watermark)
      .order('updated_at', { ascending: true })
      .limit(PULL_PAGE_SIZE);

    if (error) {
      console.error(`[sync] pull ${table} failed:`, error);
      return;
    }

    const rows = (data ?? []) as Record<string, unknown>[];
    let pageMax = watermark;
    for (const row of rows) {
      await applyRemote(row);
      const ts = Number(row.updated_at);
      if (ts > pageMax) pageMax = ts;
    }
    if (pageMax > watermark) {
      watermark = pageMax;
      const nextRow: SyncStateRow = { key: watermarkKey, lastWatermark: watermark };
      await db.syncState.put(nextRow);
    }
    if (rows.length < PULL_PAGE_SIZE) break;
  }
}

async function pullChanges(): Promise<void> {
  const tables: SyncTableName[] = ['tasks', 'focusSessions', 'preferences', 'profile'];
  for (const table of tables) {
    await pullTable(table);
  }
}

export async function runSync(): Promise<void> {
  if (!isSupabaseConfigured) return;
  const uid = getSyncUserId();
  if (!uid) return;
  try {
    await pushOutbox();
    await pullChanges();
    window.dispatchEvent(new Event('cadence:sync-complete'));
  } catch (err) {
    console.error('[sync] run failed:', err);
  }
}

let syncTimer: ReturnType<typeof setTimeout> | undefined;

export function scheduleSync(delayMs = 800): void {
  if (syncTimer !== undefined) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    void runSync();
  }, delayMs);
}

export function initSync(): () => void {
  const onOnline = () => void runSync();
  window.addEventListener('online', onOnline);
  void runSync();
  return () => window.removeEventListener('online', onOnline);
}