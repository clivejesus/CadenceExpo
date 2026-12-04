import { format, isPast, isToday, isTomorrow, isValid, parseISO } from 'date-fns';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import Minus from 'lucide-react-native/icons/minus';
import Pencil from 'lucide-react-native/icons/pencil';
import Play from 'lucide-react-native/icons/play';
import Plus from 'lucide-react-native/icons/plus';
import Trash2 from 'lucide-react-native/icons/trash-2';
import X from 'lucide-react-native/icons/x';
import { Page } from '../../src/components/Page';
import { useAppData } from '../../src/contexts/AppDataContext';
import { colors, fonts, radii, surfaces } from '../../src/theme';
import { Task } from '../../src/types/domain';

function TaskRow({ task, onToggle, onStart, onEdit }: {
  task: Task;
  onToggle: () => void;
  onStart: () => void;
  onEdit: () => void;
}) {
  return (
    <View style={{ minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 11, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)', paddingVertical: 9 }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.completed }}
        accessibilityLabel={task.completed ? 'Mark incomplete' : `Mark ${task.title} complete`}
        onPress={onToggle}
        style={{ width: 21, height: 21, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 11, borderWidth: 1, borderColor: task.completed ? colors.ember[400] : 'rgba(255,255,255,0.25)', backgroundColor: task.completed ? colors.ember[400] : 'transparent' }}
      >
        {task.completed && <Check color={colors.ink[950]} size={13} />}
      </Pressable>
      <View style={{ minWidth: 0, flex: 1 }}>
        <Text numberOfLines={1} style={{ color: task.completed ? colors.neutral[500] : colors.white, fontFamily: fonts.sans, fontSize: 13, fontWeight: '500', textDecorationLine: task.completed ? 'line-through' : 'none' }}>
          {task.title}
        </Text>
        <Text numberOfLines={1} style={{ marginTop: 4, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>
          {task.subject} · {task.completedPomodoros}/{task.estimatedPomodoros} sessions
        </Text>
      </View>
      {!task.completed && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Start focus session for ${task.title}`} onPress={onStart} hitSlop={7} style={{ width: 32, height: 34, alignItems: 'center', justifyContent: 'center' }}>
          <Play color={colors.neutral[500]} size={14} />
        </Pressable>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${task.title}`} onPress={onEdit} hitSlop={7} style={{ width: 30, height: 34, alignItems: 'center', justifyContent: 'center' }}>
        <Pencil color={colors.neutral[500]} size={13} />
      </Pressable>
    </View>
  );
}

function taskGroup(task: Task): 'Overdue' | 'Today' | 'Tomorrow' | 'Later' {
  if (!task.dueDate) return 'Later';
  const date = parseISO(task.dueDate);
  if (!isValid(date)) return 'Later';
  if (isPast(date) && !isToday(date)) return 'Overdue';
  if (isToday(date)) return 'Today';
  if (isTomorrow(date)) return 'Tomorrow';
  return 'Later';
}

export default function PlannerScreen() {
  const router = useRouter();
  const { tasks, preferences, addTask, updateTask, toggleTask, clearCompletedTasks, setActiveTaskId } = useAppData();
  const [showAdd, setShowAdd] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [estimatedPomodoros, setEstimatedPomodoros] = useState(2);
  const [dueDate, setDueDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  const groups = useMemo(() => {
    const active = tasks.filter((task) => !task.completed);
    return (['Overdue', 'Today', 'Tomorrow', 'Later'] as const)
      .map((label) => ({
        label,
        tasks: active
          .filter((task) => taskGroup(task) === label)
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
      }))
      .filter((group) => group.tasks.length > 0);
  }, [tasks]);
  const completedTasks = tasks.filter((task) => task.completed);
  const todayTasks = tasks.filter((task) => taskGroup(task) === 'Today');
  const completedToday = todayTasks.filter((task) => task.completed).length;
  const plannedToday = todayTasks.length;
  const remainingMinutes = tasks
    .filter((task) => !task.completed && taskGroup(task) === 'Today')
    .reduce((sum, task) => sum + Math.max(0, task.estimatedPomodoros - task.completedPomodoros) * preferences.defaultDuration, 0);

  const saveTask = () => {
    const safeTitle = title.trim();
    if (!safeTitle) {
      Alert.alert('Add a task title', 'Enter a short name for the task before saving.');
      return;
    }
    const parsedDueDate = parseISO(dueDate);
    if (!isValid(parsedDueDate) || format(parsedDueDate, 'yyyy-MM-dd') !== dueDate) {
      Alert.alert('Check the due date', 'Enter a valid date in YYYY-MM-DD format.');
      return;
    }
    const values = {
      title: safeTitle,
      subject: subject.trim() || 'General',
      estimatedPomodoros,
      dueDate,
    };
    if (editingTask) updateTask(editingTask.id, values);
    else addTask(values);
    setEditingTask(null);
    setTitle('');
    setSubject('');
    setEstimatedPomodoros(2);
    setDueDate(format(new Date(), 'yyyy-MM-dd'));
    setShowAdd(false);
  };

  const openAddTask = () => {
    setEditingTask(null);
    setTitle('');
    setSubject('');
    setEstimatedPomodoros(2);
    setDueDate(format(new Date(), 'yyyy-MM-dd'));
    setShowAdd(true);
  };

  const openEditTask = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setSubject(task.subject);
    setEstimatedPomodoros(task.estimatedPomodoros);
    setDueDate(task.dueDate);
    setShowAdd(true);
  };

  const closeTaskEditor = () => {
    setShowAdd(false);
    setEditingTask(null);
  };

  const askClearCompleted = () => {
    Alert.alert(
      'Clear completed tasks?',
      `This will remove ${completedTasks.length} completed task${completedTasks.length === 1 ? '' : 's'} from your planner.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: () => { clearCompletedTasks(); } },
      ],
    );
  };

  return (
    <Page>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11, letterSpacing: 1 }}>
            {format(new Date(), 'EEEE · MMM d').toUpperCase()}
          </Text>
          <Text style={{ marginTop: 3, color: colors.white, fontFamily: fonts.display, fontSize: 32 }}>Planner</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add task"
          onPress={openAddTask}
          style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(255,255,255,0.04)' }}
        >
          <Plus color={colors.white} size={21} />
        </Pressable>
      </View>

      <View style={{ marginTop: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.white, fontFamily: fonts.display, fontSize: 21 }}>Today</Text>
            <Text style={{ marginTop: 4, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 12 }}>
              {remainingMinutes > 0 ? `About ${remainingMinutes} minutes of focus left` : plannedToday > 0 ? 'Today’s plan is complete.' : 'A little focus goes a long way.'}
            </Text>
          </View>
          <Text style={{ paddingTop: 4, color: colors.neutral[500], fontFamily: fonts.numeric, fontSize: 11 }}>
            {completedToday} / {plannedToday}
          </Text>
        </View>
        <View style={{ height: 4, marginTop: 14, overflow: 'hidden', borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.08)' }}>
          <View style={{ width: `${plannedToday > 0 ? Math.round((completedToday / plannedToday) * 100) : 0}%`, height: '100%', backgroundColor: colors.ember[400] }} />
        </View>
      </View>

      <View style={{ marginTop: 25 }}>
        {groups.length === 0 ? (
          <Text style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.1)', borderRadius: 16, paddingHorizontal: 15, paddingVertical: 18, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 12 }}>
            {plannedToday > 0 ? 'You’ve completed today’s planned tasks.' : 'Nothing scheduled for today.'}
          </Text>
        ) : groups.map((group) => (
          <View key={group.label} style={{ marginTop: group.label === 'Today' ? 0 : 20 }}>
            {group.label !== 'Today' && (
              <Text style={{ marginBottom: 3, color: group.label === 'Overdue' ? colors.ember[300] : colors.neutral[500], fontFamily: fonts.sans, fontSize: 10, fontWeight: '700', letterSpacing: 1.7 }}>
                {group.label.toUpperCase()} <Text style={{ color: colors.neutral[600], fontWeight: '400' }}>{group.tasks.length}</Text>
              </Text>
            )}
            {group.tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                onToggle={() => toggleTask(task.id)}
                onStart={() => {
                  setActiveTaskId(task.id);
                  router.navigate('/(tabs)/focus');
                }}
                onEdit={() => openEditTask(task)}
              />
            ))}
          </View>
        ))}
      </View>

      {completedTasks.length > 0 && (
        <View style={{ marginTop: 24, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)', paddingTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: showCompleted }} onPress={() => setShowCompleted((shown) => !shown)} style={{ minHeight: 40, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10, fontWeight: '700', letterSpacing: 1.7 }}>
                COMPLETED <Text style={{ color: colors.neutral[600], fontWeight: '400' }}>{completedTasks.length}</Text>
              </Text>
              <ChevronDown color={colors.neutral[500]} size={15} style={{ transform: [{ rotate: showCompleted ? '180deg' : '0deg' }] }} />
            </Pressable>
            <Pressable accessibilityRole="button" onPress={askClearCompleted} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 8, paddingHorizontal: 5 }}>
              <Trash2 color={colors.neutral[500]} size={13} />
              <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>Clear</Text>
            </Pressable>
          </View>
          {showCompleted && completedTasks.map((task) => (
            <TaskRow key={task.id} task={task} onToggle={() => toggleTask(task.id)} onStart={() => undefined} onEdit={() => openEditTask(task)} />
          ))}
        </View>
      )}

      <Modal visible={showAdd} transparent animationType="slide" onRequestClose={closeTaskEditor}>
        <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.64)' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={{ padding: 22, paddingBottom: 34, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.ink[900], borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <View>
                <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9, fontWeight: '700', letterSpacing: 2 }}>PLANNER</Text>
                <Text style={{ marginTop: 4, color: colors.white, fontFamily: fonts.display, fontSize: 24 }}>{editingTask ? 'Edit task' : 'New task'}</Text>
              </View>
              <Pressable accessibilityLabel="Close task editor" onPress={closeTaskEditor} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.06)' }}>
                <X color={colors.neutral[300]} size={17} />
              </Pressable>
            </View>
            <TextInput
              autoFocus
              placeholder="What do you need to do?"
              placeholderTextColor={colors.neutral[600]}
              value={title}
              onChangeText={setTitle}
              returnKeyType="next"
              style={{ ...surfaces.inset, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, color: colors.white, fontFamily: fonts.sans, fontSize: 14 }}
            />
            <TextInput
              placeholder="Subject (optional)"
              placeholderTextColor={colors.neutral[600]}
              value={subject}
              onChangeText={setSubject}
              style={{ ...surfaces.inset, marginTop: 10, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, color: colors.white, fontFamily: fonts.sans, fontSize: 14 }}
            />
            <View style={{ marginTop: 14 }}>
              <Text style={{ marginBottom: 8, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>Estimated sessions</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Pressable
                  accessibilityLabel="Decrease estimated sessions"
                  disabled={estimatedPomodoros <= Math.max(1, editingTask?.completedPomodoros ?? 1)}
                  onPress={() => setEstimatedPomodoros((count) => Math.max(Math.max(1, editingTask?.completedPomodoros ?? 1), count - 1))}
                  style={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 13, ...surfaces.inset, opacity: estimatedPomodoros <= Math.max(1, editingTask?.completedPomodoros ?? 1) ? 0.45 : 1 }}
                >
                  <Minus color={colors.neutral[300]} size={15} />
                </Pressable>
                <Text style={{ flex: 1, color: colors.white, fontFamily: fonts.numeric, fontSize: 16, textAlign: 'center' }}>{estimatedPomodoros}</Text>
                <Pressable
                  accessibilityLabel="Increase estimated sessions"
                  disabled={estimatedPomodoros >= 20}
                  onPress={() => setEstimatedPomodoros((count) => Math.min(20, count + 1))}
                  style={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 13, ...surfaces.inset, opacity: estimatedPomodoros >= 20 ? 0.45 : 1 }}
                >
                  <Plus color={colors.neutral[300]} size={15} />
                </Pressable>
              </View>
            </View>
            <TextInput
              accessibilityLabel="Due date in YYYY-MM-DD format"
              value={dueDate}
              onChangeText={setDueDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.neutral[600]}
              style={{ ...surfaces.inset, marginTop: 10, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, color: colors.white, fontFamily: fonts.numeric, fontSize: 13 }}
            />
            <Pressable onPress={saveTask} style={{ marginTop: 16, alignItems: 'center', borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingVertical: 15 }}>
              <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 14, fontWeight: '700' }}>{editingTask ? 'Save changes' : 'Add Task'}</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Page>
  );
}
