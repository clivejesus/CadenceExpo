import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeftIcon,
  CheckIcon,
  CheckCircle2Icon,
  CircleIcon,
  ClipboardCheckIcon,
  Link2Icon,
  LockKeyholeIcon,
  PlusIcon,
  UsersRoundIcon
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { useAppData } from '../contexts/AppDataContext';
import { Avatar } from '../components/profile/Avatar';
import { CircularTimer } from '../components/CircularTimer';
import { TickRing } from '../components/focus/TickRing';
import { PageSkeleton } from '../components/ui/LoadingSkeleton';
import {
  addSharedFocusTask,
  controlSharedFocusSession,
  createSharedFocusSession,
  getSharedFocusWeeklyCount,
  heartbeatSharedFocusSession,
  joinSharedFocusSession,
  leaveSharedFocusSession,
  loadSharedFocusRoom,
  recordSharedFocusCompletion,
  subscribeToSharedFocusSession,
  updateSharedFocusTask
} from '../data/sharedFocus';
import { SharedFocusParticipant, SharedFocusSession, SharedFocusTask } from '../types/sharedFocus';
import { formatCountdown } from '../utils/time';

const durationOptions = [15, 25, 50, 90, 180];

export function SharedFocus() {
  const { inviteCode } = useParams<{ inviteCode?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { profile, preferences } = useSettings();
  const { logSession } = useAppData();
  const [session, setSession] = useState<SharedFocusSession | null>(null);
  const [participants, setParticipants] = useState<SharedFocusParticipant[]>([]);
  const [tasks, setTasks] = useState<SharedFocusTask[]>([]);
  const [title, setTitle] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(
    durationOptions.includes(preferences.defaultDuration) ? preferences.defaultDuration : 25
  );
  const [planText, setPlanText] = useState('');
  const [newTask, setNewTask] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [weeklyCount, setWeeklyCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(Boolean(inviteCode));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const completionPendingRef = useRef(false);
  const completionRecordedRef = useRef(false);
  const displayName = profile.name || user?.name || 'Focus buddy';
  const sessionId = session?.id ?? null;

  const reloadRoom = useCallback(async (roomId: string) => {
    try {
      const room = await loadSharedFocusRoom(roomId);
      setSession(room.session);
      setParticipants(room.participants);
      setTasks(room.tasks);
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load this focus room.');
    }
  }, []);

  useEffect(() => {
    if (!inviteCode || !user) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    void joinSharedFocusSession({
      inviteCode,
      displayName,
      avatarUrl: profile.avatarUrl
    }).then((roomId) => {
      if (!active) return;
      return reloadRoom(roomId);
    }).catch((joinError: unknown) => {
      if (active) setError(joinError instanceof Error ? joinError.message : 'Could not join this focus room.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [inviteCode, user, displayName, profile.avatarUrl, reloadRoom]);

  useEffect(() => {
    if (!sessionId) return;
    const unsubscribe = subscribeToSharedFocusSession(
      sessionId,
      () => void reloadRoom(sessionId),
      setError
    );
    const heartbeat = () => {
      void heartbeatSharedFocusSession(sessionId).catch((heartbeatError: unknown) => {
        setError(heartbeatError instanceof Error ? heartbeatError.message : 'Could not refresh room presence.');
      });
    };
    heartbeat();
    const heartbeatTimer = window.setInterval(heartbeat, 20000);
    const refreshTimer = window.setInterval(() => void reloadRoom(sessionId), 30000);
    const onFocus = () => heartbeat();
    window.addEventListener('focus', onFocus);
    return () => {
      unsubscribe();
      window.clearInterval(heartbeatTimer);
      window.clearInterval(refreshTimer);
      window.removeEventListener('focus', onFocus);
    };
  }, [sessionId, reloadRoom]);

  useEffect(() => {
    if (!session) return;
    const updateElapsed = () => {
      const startedAt = session.started_at ? Date.parse(session.started_at) : null;
      const liveSeconds = session.status === 'running' && startedAt !== null
        ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
        : 0;
      setElapsedSeconds(session.elapsed_seconds + liveSeconds);
    };
    updateElapsed();
    if (session.status !== 'running') return;
    const timer = window.setInterval(updateElapsed, 500);
    return () => window.clearInterval(timer);
  }, [session]);

  useEffect(() => {
    completionRecordedRef.current = false;
  }, [session?.id]);

  useEffect(() => {
    if (session?.status !== 'completed' || completionRecordedRef.current) return;
    completionRecordedRef.current = true;
    void recordSharedFocusCompletion(session.id).then((durationSeconds) => {
      if (durationSeconds !== null) logSession(durationSeconds);
      return getSharedFocusWeeklyCount();
    }).then(setWeeklyCount).catch((recordError: unknown) => {
      completionRecordedRef.current = false;
      setError(recordError instanceof Error ? recordError.message : 'Could not save your shared focus session.');
    });
  }, [session, logSession]);

  const isHost = Boolean(user && session && session.host_id === user.id);
  const activeParticipants = useMemo(() => {
    const cutoff = Date.now() - 90000;
    return participants.filter((participant) => Date.parse(participant.last_seen_at) >= cutoff);
  }, [participants]);
  const remaining = Math.max(0, session ? session.target_seconds - elapsedSeconds : 0);
  const progress = session ? Math.min(1, elapsedSeconds / session.target_seconds) : 0;
  const timerLabel = session?.status === 'planned'
    ? 'READY WHEN YOU ARE'
    : session?.status === 'paused'
      ? 'SESSION PAUSED'
      : session?.status === 'completed'
        ? 'SESSION COMPLETE'
        : session?.status === 'ended'
          ? 'SESSION ENDED'
          : 'FOCUS REMAINING';

  useEffect(() => {
    if (session?.status !== 'running') {
      completionPendingRef.current = false;
      return;
    }
    if (!isHost || elapsedSeconds < session.target_seconds + 2 || completionPendingRef.current) return;
    completionPendingRef.current = true;
    void controlSharedFocusSession(session.id, 'complete').catch((completeError: unknown) => {
      completionPendingRef.current = false;
      setError(completeError instanceof Error ? completeError.message : 'Could not complete the shared timer.');
    });
  }, [elapsedSeconds, isHost, session]);

  const runAction = async (action: 'start' | 'pause' | 'resume' | 'end') => {
    if (!session) return;
    setBusy(true);
    setError('');
    try {
      await controlSharedFocusSession(session.id, action);
      await reloadRoom(session.id);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Could not update the shared timer.');
    } finally {
      setBusy(false);
    }
  };

  const createRoom = async (event: FormEvent) => {
    event.preventDefault();
    if (!user) return;
    const plan = planText.split('\n').map((item) => item.trim()).filter(Boolean);
    if (plan.length > 10) {
      setError('Add no more than 10 session plan items.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const room = await createSharedFocusSession({
        title,
        durationSeconds: durationMinutes * 60,
        displayName,
        avatarUrl: profile.avatarUrl,
        tasks: plan
      });
      navigate(`/app/shared/${room.inviteCode}`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Could not create the focus room.');
    } finally {
      setBusy(false);
    }
  };

  const copyInvite = async () => {
    if (!session) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/app/shared/${session.invite_code}`);
      toast.success('Invite link copied');
    } catch {
      setError('Could not copy the invite link. You can copy it from the address bar.');
    }
  };

  const addTask = async (event: FormEvent) => {
    event.preventDefault();
    if (!session || !user || !newTask.trim()) return;
    setBusy(true);
    setError('');
    try {
      await addSharedFocusTask(session.id, user.id, newTask.trim(), tasks.length);
      setNewTask('');
      await reloadRoom(session.id);
    } catch (taskError) {
      setError(taskError instanceof Error ? taskError.message : 'Could not add that plan item.');
    } finally {
      setBusy(false);
    }
  };

  const toggleTask = async (task: SharedFocusTask) => {
    setError('');
    try {
      await updateSharedFocusTask(task.id, !task.completed);
    } catch (taskError) {
      setError(taskError instanceof Error ? taskError.message : 'Could not update that plan item.');
    }
  };

  const leaveRoom = async () => {
    if (!session) {
      navigate('/app/focus');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await leaveSharedFocusSession(session.id);
      navigate('/app/focus');
    } catch (leaveError) {
      setError(leaveError instanceof Error ? leaveError.message : 'Could not leave this focus room.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="min-h-[60dvh]"><PageSkeleton variant="shared" /></div>;
  }

  if (!session) {
    return (
      <section className="mx-auto w-full max-w-2xl px-5 pb-10 pt-8 lg:px-8">
        <button
          type="button"
          onClick={() => navigate('/app/focus')}
          className="mb-6 inline-flex items-center gap-2 text-sm text-neutral-400 transition-colors hover:text-white">
          <ArrowLeftIcon className="h-4 w-4" /> Back to focus
        </button>
        <h1 className="page-title text-white">Shared focus</h1>
        <p className="mt-1 text-sm text-neutral-400">Create a private room and focus together, without another meeting.</p>

        {error && <p role="alert" className="mt-5 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">{error}</p>}

        <form data-tour="shared-room-create" onSubmit={createRoom} className="glass-strong mt-7 space-y-6 rounded-3xl p-5 sm:p-7">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-neutral-200">Session name</span>
            <input
              required
              maxLength={80}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Product launch lock-in"
              className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-ember-400/60" />
          </label>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-neutral-200">Focus length</legend>
            <div className="flex flex-wrap gap-2">
              {durationOptions.map((minutes) => (
                <button
                  type="button"
                  key={minutes}
                  onClick={() => setDurationMinutes(minutes)}
                  aria-pressed={durationMinutes === minutes}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors active:scale-[0.97] ${
                    durationMinutes === minutes ? 'bg-ember-400 text-ink-950' : 'glass-inset text-neutral-300'
                  }`}>
                  {minutes}m
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-neutral-200">Session plan <span className="font-normal text-neutral-500">· optional, up to 10 items</span></span>
            <textarea
              value={planText}
              onChange={(event) => setPlanText(event.target.value)}
              rows={3}
              placeholder={'Finalize the narrative\nReview the handoff'}
              className="w-full resize-y rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-ember-400/60" />
            <span className="mt-1 block text-xs text-neutral-500">One task per line. You can add more after creating the room.</span>
          </label>

          <div className="flex items-start gap-3 rounded-2xl bg-white/[0.04] p-4">
            <LockKeyholeIcon className="mt-0.5 h-4 w-4 flex-shrink-0 text-ember-400" />
            <p className="text-xs leading-relaxed text-neutral-400">Private invite-only room. Up to 8 people. The host controls the shared timer.</p>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-ember-400 to-ember-600 py-3.5 text-sm font-semibold text-ink-950 transition-transform active:scale-[0.98] disabled:opacity-60">
            <UsersRoundIcon className="h-4 w-4" />
            {busy ? 'Creating room…' : 'Create shared room'}
          </button>
        </form>
      </section>
    );
  }

  const completedTasks = tasks.filter((task) => task.completed).length;
  return (
    <section className="mx-auto w-full max-w-6xl px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pt-10">
      <header className="glass-strong flex items-center justify-between gap-4 rounded-t-3xl border-b border-white/[0.06] px-5 py-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${session.status === 'running' ? 'bg-ember-400' : 'bg-neutral-500'}`} />
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-white sm:text-base">{session.title}</h1>
            <p className="mt-0.5 text-[11px] text-neutral-500">Private focus room</p>
          </div>
        </div>
        <span className="flex flex-shrink-0 items-center gap-1.5 text-xs text-neutral-400">
          <LockKeyholeIcon className="h-3.5 w-3.5" /> Private
        </span>
      </header>

      {error && <p role="alert" className="mt-4 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">{error}</p>}

      <div className="grid gap-4 rounded-b-3xl border border-t-0 border-white/[0.06] bg-black/20 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.9fr)] lg:gap-5 lg:p-6">
        <div className="glass-inset flex min-h-[420px] flex-col rounded-3xl p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-neutral-500">Shared focus session</p>
              <p className="mt-1 text-lg font-semibold text-white">{session.title}</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
              session.status === 'running' ? 'bg-ember-500/15 text-ember-300' : 'bg-white/[0.06] text-neutral-400'
            }`}>
              {session.status === 'running' ? 'Live' : session.status === 'planned' ? 'Waiting' : session.status}
            </span>
          </div>

          <div className="flex flex-1 flex-col items-center justify-center py-8">
            <div className="relative h-[248px] w-[248px] flex-shrink-0">
              <div className="absolute inset-6 rounded-full bg-ember-500/10 blur-2xl" />
              <TickRing size={248} radius={98} progress={progress} tickCount={40} />
              <CircularTimer size={248} strokeWidth={12} progress={progress}>
                <div className="text-center">
                  <p className="font-numeric text-5xl font-semibold tabular-nums text-white sm:text-6xl">
                    {formatCountdown(remaining)}
                  </p>
                  <p className="mt-2 text-[10px] font-semibold tracking-[0.18em] text-neutral-500">{timerLabel}</p>
                </div>
              </CircularTimer>
            </div>
            {session.status === 'planned' && (
              <p className="mt-5 text-xs text-neutral-500">{isHost ? 'Start when your group is ready.' : 'Waiting for the host to start.'}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.07] pt-4">
            <div className="flex items-center">
              {activeParticipants.slice(0, 6).map((participant, index) => (
                <span
                  key={participant.user_id}
                  title={participant.display_name}
                  className={`relative rounded-full border-2 border-[#101214] ${index ? '-ml-2' : ''}`}>
                  <Avatar value={participant.avatar_url} alt={participant.display_name} className="h-9 w-9 rounded-full" />
                </span>
              ))}
              {activeParticipants.length > 6 && (
                <span className="-ml-2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#101214] bg-neutral-800 text-[10px] font-semibold text-white">
                  +{activeParticipants.length - 6}
                </span>
              )}
            </div>
            <span className="flex items-center gap-1.5 text-xs text-neutral-400">
              <UsersRoundIcon className="h-4 w-4" /> {activeParticipants.length} focused
            </span>
          </div>

          {isHost && session.status !== 'completed' && session.status !== 'ended' && (
            <div className="mt-5 flex gap-2">
              {session.status === 'planned' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction('start')}
                  className="flex-1 rounded-full bg-ember-400 py-3 text-sm font-semibold text-ink-950 transition-transform active:scale-[0.98] disabled:opacity-60">
                  Start shared focus
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(session.status === 'paused' ? 'resume' : 'pause')}
                  className="flex-1 rounded-full bg-ember-400 py-3 text-sm font-semibold text-ink-950 transition-transform active:scale-[0.98] disabled:opacity-60">
                  {session.status === 'paused' ? 'Resume focus' : 'Pause focus'}
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction('end')}
                className="glass-inset rounded-full px-5 py-3 text-sm font-medium text-neutral-300 transition-colors hover:text-white disabled:opacity-60">
                End
              </button>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <div className="glass-strong rounded-3xl p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-white">Session plan</h2>
              <span className="text-xs text-neutral-500">{completedTasks}/{tasks.length}</span>
            </div>
            {tasks.length ? (
              <ul className="space-y-3">
                {tasks.map((task) => (
                  <li key={task.id}>
                    <button
                      type="button"
                      onClick={() => void toggleTask(task)}
                      aria-pressed={task.completed}
                      className="flex w-full items-center gap-3 text-left text-sm text-neutral-300 transition-colors hover:text-white">
                      {task.completed
                        ? <CheckCircle2Icon className="h-4 w-4 flex-shrink-0 text-ember-400" />
                        : <CircleIcon className="h-4 w-4 flex-shrink-0 text-neutral-600" />}
                      <span className={task.completed ? 'text-neutral-500 line-through' : ''}>{task.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-neutral-500">No plan yet. Add the first step below.</p>
            )}
            <form onSubmit={addTask} className="mt-4 flex gap-2 border-t border-white/[0.06] pt-4">
              <input
                value={newTask}
                onChange={(event) => setNewTask(event.target.value)}
                maxLength={120}
                placeholder="Add a plan item"
                aria-label="New session plan item"
                className="min-w-0 flex-1 rounded-xl border border-white/[0.08] bg-black/20 px-3 py-2.5 text-xs text-white outline-none placeholder:text-neutral-600 focus:border-ember-400/50" />
              <button
                type="submit"
                disabled={busy || !newTask.trim() || tasks.length >= 10}
                aria-label="Add plan item"
                className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-neutral-300 transition-colors hover:text-white disabled:opacity-40">
                <PlusIcon className="h-4 w-4" />
              </button>
            </form>
          </div>

          <button
            type="button"
            onClick={() => void copyInvite()}
            className="glass-strong flex items-center justify-center gap-2 rounded-2xl px-4 py-4 text-sm font-semibold text-white transition-colors hover:bg-white/[0.08] active:scale-[0.99]">
            <Link2Icon className="h-4 w-4 text-ember-400" /> Copy invite link
          </button>

          <div className="rounded-3xl border border-ember-400/15 bg-ember-500/[0.08] p-5">
            <p className="text-xs font-semibold text-ember-300">{isHost ? 'You’re hosting' : 'Shared focus'}</p>
            <p className="mt-1 text-sm font-semibold text-white">
            {weeklyCount === null ? 'A little focus, together.' : `${weeklyCount} lock-ins this week`}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-neutral-400">
            {weeklyCount === null
              ? `Share the private link with up to ${Math.max(0, 8 - participants.length)} more ${participants.length === 7 ? 'person' : 'people'}.`
              : 'Shared focus, without another meeting.'}
            </p>
          </div>

          {session.status === 'completed' && (
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.07] p-4 text-sm text-emerald-200">
              <CheckIcon className="h-4 w-4" /> Nice work — the group focus is complete.
            </div>
          )}
          {session.status === 'ended' && (
            <div className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-4 text-sm text-neutral-400">
              <ClipboardCheckIcon className="h-4 w-4" /> This shared focus session has ended.
            </div>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void leaveRoom()}
            className="mt-auto rounded-full py-3 text-xs font-medium text-neutral-500 transition-colors hover:text-white disabled:opacity-50">
            Leave room
          </button>
        </aside>
      </div>
    </section>
  );
}
