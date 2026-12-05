import * as Notifications from 'expo-notifications';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { FocusSession, Preferences, Task } from '../types/domain';

const REMINDER_CHANNEL = 'cadence-reminders';
const REMINDER_MARKER = 'cadenceReminder';
const USES_CUSTOM_ANDROID_CHANNEL =
  Platform.OS === 'android' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

export type ReminderPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

interface ReminderNotification {
  kind: 'session' | 'tasks' | 'summary';
  title: string;
  body: string;
  hour: number;
}

let reconciliationQueue: Promise<void> = Promise.resolve();

export function configureReminderNotifications(): void {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureAndroidChannel(): Promise<void> {
  if (!USES_CUSTOM_ANDROID_CHANNEL) return;
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
    name: 'Cadence reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: 'default',
    vibrationPattern: [0, 250, 200, 250],
    lightColor: '#fb923c',
  });
}

export async function getReminderPermission(): Promise<ReminderPermission> {
  if (Platform.OS === 'web') return 'unsupported';
  const permissions = await Notifications.getPermissionsAsync();
  if (permissions.granted) return 'granted';
  return permissions.status === 'undetermined' ? 'undetermined' : 'denied';
}

export async function requestReminderPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await ensureAndroidChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function reminderTime(hour: number, now: Date): Date | null {
  const scheduledFor = new Date(now);
  scheduledFor.setHours(hour, 0, 0, 0);
  return scheduledFor.getTime() > now.getTime() ? scheduledFor : null;
}

function buildReminders(
  preferences: Preferences,
  tasks: Task[],
  sessions: FocusSession[],
  now: Date,
): ReminderNotification[] {
  const today = localDateKey(now);
  const focusSessionsToday = sessions.filter((session) =>
    session.date === today && session.type === 'focus' && session.completed,
  );
  const reminders: ReminderNotification[] = [];

  if (preferences.sessionReminders && focusSessionsToday.length === 0) {
    reminders.push({
      kind: 'session',
      title: 'Ready to focus?',
      body: "You haven't logged a session today. A few minutes still count.",
      hour: 16,
    });
  }

  if (preferences.taskReminders) {
    const outstanding = tasks.filter((task) =>
      !task.completed && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate) && task.dueDate <= today,
    );
    const overdueCount = outstanding.filter((task) => task.dueDate < today).length;
    const todayCount = outstanding.length - overdueCount;
    if (outstanding.length > 0) {
      const parts: string[] = [];
      if (overdueCount > 0) parts.push(`${overdueCount} overdue`);
      if (todayCount > 0) parts.push(`${todayCount} due today`);
      reminders.push({
        kind: 'tasks',
        title: 'Tasks to do today',
        body: parts.join(' · '),
        hour: 16,
      });
    }
  }

  if (preferences.dailySummary && focusSessionsToday.length > 0) {
    const totalMinutes = focusSessionsToday.reduce((sum, session) => sum + session.durationMinutes, 0);
    const sessionLabel = focusSessionsToday.length === 1 ? 'session' : 'sessions';
    reminders.push({
      kind: 'summary',
      title: 'Today at a glance',
      body: `You focused ${totalMinutes} minutes across ${focusSessionsToday.length} ${sessionLabel}.`,
      hour: 18,
    });
  }

  return reminders.filter((reminder) => reminderTime(reminder.hour, now) !== null);
}

async function reconcileReminderScheduleNow(
  preferences: Preferences,
  tasks: Task[],
  sessions: FocusSession[],
): Promise<void> {
  if (Platform.OS === 'web') return;

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const cadenceNotifications = scheduled.filter((notification) =>
    notification.content.data?.[REMINDER_MARKER] === true,
  );
  await Promise.all(cadenceNotifications.map((notification) =>
    Notifications.cancelScheduledNotificationAsync(notification.identifier),
  ));

  if ((await getReminderPermission()) !== 'granted') return;
  await ensureAndroidChannel();

  const now = new Date();
  for (const reminder of buildReminders(preferences, tasks, sessions, now)) {
    const date = reminderTime(reminder.hour, now);
    if (!date) continue;
    const trigger: Notifications.DateTriggerInput = {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date,
      ...(USES_CUSTOM_ANDROID_CHANNEL ? { channelId: REMINDER_CHANNEL } : {}),
    };
    await Notifications.scheduleNotificationAsync({
      content: {
        title: reminder.title,
        body: reminder.body,
        sound: 'default',
        data: { [REMINDER_MARKER]: true, kind: reminder.kind },
      },
      trigger,
    });
  }
}

export function reconcileReminderSchedule(
  preferences: Preferences,
  tasks: Task[],
  sessions: FocusSession[],
): Promise<void> {
  const operation = reconciliationQueue.then(
    () => reconcileReminderScheduleNow(preferences, tasks, sessions),
    () => reconcileReminderScheduleNow(preferences, tasks, sessions),
  );
  reconciliationQueue = operation;
  return operation;
}
