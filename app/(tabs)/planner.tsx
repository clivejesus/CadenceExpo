import { format, isPast, isToday, isTomorrow, isValid, parseISO } from 'date-fns';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import Check from 'lucide-react-native/icons/check';
import Play from 'lucide-react-native/icons/play';
import Plus from 'lucide-react-native/icons/plus';
import Trash2 from 'lucide-react-native/icons/trash-2';
import X from 'lucide-react-native/icons/x';
import { Page } from '../../src/components/Page';
import { GlassCard } from '../../src/components/GlassCard';
import { useAppData } from '../../src/contexts/AppDataContext';
import { colors, fonts, radii, surfaces } from '../../src/theme';
import { Task } from '../../src/types/domain';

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
  const { tasks, preferences, addTask, toggleTask, clearCompletedTasks, setActiveTaskId } = useAppData();
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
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
    addTask({
      title: safeTitle,
      subject: subject.trim() || 'General',
      estimatedPomodoros: 1,
      dueDate,
    });
    setTitle('');
    setSubject('');
    setDueDate(format(new Date(), 'yyyy-MM-dd'));
    setShowAdd(false);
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
          onPress={() => setShowAdd(true)}
          style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ember[500] }}
        >
          <Plus color={colors.ink[950]} size={21} />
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

      <View style={{ marginTop: 25, gap: 22 }}>
        {groups.length === 0 ? (
          <GlassCard padding={20}>
            <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 15, fontWeight: '600' }}>Nothing scheduled for today.</Text>
            <Text style={{ marginTop: 5, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 12 }}>Add a task to plan your next focus session.</Text>
          </GlassCard>
        ) : groups.map((group) => (
          <View key={group.label}>
            <Text style={{ marginBottom: 9, color: group.label === 'Overdue' ? colors.ember[300] : colors.neutral[500], fontFamily: fonts.sans, fontSize: 10, fontWeight: '700', letterSpacing: 1.8 }}>
              {group.label.toUpperCase()}  ·  {group.tasks.length}
            </Text>
            <View style={{ gap: 8 }}>
              {group.tasks.map((task) => (
                <GlassCard key={task.id} padding={13}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: task.completed }}
                      accessibilityLabel={`Complete ${task.title}`}
                      onPress={() => toggleTask(task.id)}
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 8,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.18)',
                        backgroundColor: task.completed ? colors.ember[400] : 'transparent',
                      }}
                    >
                      {task.completed && <Check color={colors.ink[950]} size={14} />}
                    </Pressable>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={{ color: task.completed ? colors.neutral[500] : colors.white, fontFamily: fonts.sans, fontSize: 13, fontWeight: '600', textDecorationLine: task.completed ? 'line-through' : 'none' }}>
                        {task.title}
                      </Text>
                      <Text style={{ marginTop: 4, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>
                        {task.subject} · {task.completedPomodoros}/{task.estimatedPomodoros} sessions
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Focus on ${task.title}`}
                      onPress={() => {
                        setActiveTaskId(task.id);
                        router.navigate('/(tabs)/focus');
                      }}
                      style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.06)' }}
                    >
                      <Play color={colors.ember[300]} size={14} fill={colors.ember[300]} />
                    </Pressable>
                  </View>
                </GlassCard>
              ))}
            </View>
          </View>
        ))}
      </View>

      {completedTasks.length > 0 && (
        <View style={{ marginTop: 28 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10, fontWeight: '700', letterSpacing: 1.8 }}>
              COMPLETED  ·  {completedTasks.length}
            </Text>
            <Pressable accessibilityRole="button" onPress={askClearCompleted} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6 }}>
              <Trash2 color={colors.neutral[500]} size={13} />
              <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>Clear</Text>
            </Pressable>
          </View>
          <View style={{ marginTop: 8, gap: 8 }}>
            {completedTasks.map((task) => (
              <Pressable key={task.id} onPress={() => toggleTask(task.id)}>
                <GlassCard padding={13}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                    <View style={{ width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ember[400] }}>
                      <Check color={colors.ink[950]} size={14} />
                    </View>
                    <Text numberOfLines={1} style={{ flex: 1, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 13, textDecorationLine: 'line-through' }}>{task.title}</Text>
                  </View>
                </GlassCard>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      <Modal visible={showAdd} transparent animationType="slide" onRequestClose={() => setShowAdd(false)}>
        <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.64)' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={{ padding: 22, paddingBottom: 34, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.ink[900], borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <View>
                <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9, fontWeight: '700', letterSpacing: 2 }}>PLANNER</Text>
                <Text style={{ marginTop: 4, color: colors.white, fontFamily: fonts.display, fontSize: 24 }}>Add a task</Text>
              </View>
              <Pressable accessibilityLabel="Close add task" onPress={() => setShowAdd(false)} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.06)' }}>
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
            <TextInput
              accessibilityLabel="Due date in YYYY-MM-DD format"
              value={dueDate}
              onChangeText={setDueDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.neutral[600]}
              style={{ ...surfaces.inset, marginTop: 10, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, color: colors.white, fontFamily: fonts.numeric, fontSize: 13 }}
            />
            <Pressable onPress={saveTask} style={{ marginTop: 16, alignItems: 'center', borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingVertical: 15 }}>
              <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 14, fontWeight: '700' }}>Save task</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Page>
  );
}
