import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import CalendarClock from 'lucide-react-native/icons/calendar-clock';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import Globe from 'lucide-react-native/icons/globe';
import Plus from 'lucide-react-native/icons/plus';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import Smartphone from 'lucide-react-native/icons/smartphone';
import X from 'lucide-react-native/icons/x';
import { GlassCard } from '../src/components/GlassCard';
import { Page } from '../src/components/Page';
import { blockedApps } from '../src/data/blockedApps';
import { sanitizeBlockingRules } from '../src/data/sanitize';
import { useAppData } from '../src/contexts/AppDataContext';
import { useSubscription } from '../src/contexts/SubscriptionContext';
import { FREE_LAUNCH } from '../src/lib/featureAccess';
import { BlockingRule, BlockingRuleKind } from '../src/types/blocklist';
import { colors, fonts, radii, surfaces } from '../src/theme';

const dayLabels = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const ruleKinds: { kind: BlockingRuleKind; label: string; icon: typeof Smartphone }[] = [
  { kind: 'app', label: 'Apps', icon: Smartphone },
  { kind: 'schedule', label: 'Schedule', icon: CalendarClock },
  { kind: 'website', label: 'Websites', icon: Globe },
];

function isValidTime(value: string): boolean {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  return Boolean(match && Number(match[1]) < 24 && Number(match[2]) < 60);
}

function ruleTitle(rule: BlockingRule): string {
  if (rule.kind === 'schedule') return 'Scheduled focus window';
  if (rule.kind === 'app') {
    const count = rule.appIds?.length ?? 0;
    if (count === 1) return `Avoid ${blockedApps.find((app) => app.id === rule.appIds?.[0])?.name ?? 'app'}`;
    return `Avoid ${count} apps`;
  }
  const websites = rule.websites ?? [];
  return websites.length === 1 ? `Avoid ${websites[0]}` : `Avoid ${websites.length} websites`;
}

function ruleSummary(rule: BlockingRule): string {
  if (rule.kind === 'app') return 'A reminder to keep these apps closed during focus';
  if (rule.kind === 'website') return 'A reminder to keep these sites closed';
  const days = (rule.days ?? []).map((day) => dayLabels[day]).join(', ') || 'Every day';
  return `${days} · ${rule.start ?? '09:00'}–${rule.end ?? '17:00'}`;
}

function makeRuleId(): string {
  return `r${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function BlockingScreen() {
  const router = useRouter();
  const { preferences, updatePreferences } = useAppData();
  const { isPro } = useSubscription();
  const [editorVisible, setEditorVisible] = useState(false);
  const [kind, setKind] = useState<BlockingRuleKind>('app');
  const [appIds, setAppIds] = useState<string[]>([]);
  const [days, setDays] = useState<number[]>([]);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('17:00');
  const [websitesText, setWebsitesText] = useState('');
  const rules = preferences.blockingRules;

  const resetEditor = () => {
    setKind('app');
    setAppIds([]);
    setDays([]);
    setStart('09:00');
    setEnd('17:00');
    setWebsitesText('');
  };

  const openEditor = () => {
    resetEditor();
    setEditorVisible(true);
  };

  const saveRule = () => {
    if (rules.length >= 100) {
      Alert.alert('Rule limit reached', 'You can save up to 100 distraction-plan rules.');
      return;
    }
    const websites = websitesText
      .split(',')
      .map((website) => website.trim().toLowerCase())
      .filter(Boolean);
    if (kind === 'app' && appIds.length === 0) {
      Alert.alert('Choose an app', 'Select at least one app for this reminder.');
      return;
    }
    if (kind === 'schedule' && days.length === 0) {
      Alert.alert('Choose a day', 'Select at least one day for this focus window.');
      return;
    }
    if (kind === 'schedule' && (!isValidTime(start) || !isValidTime(end) || start === end)) {
      Alert.alert('Check the time window', 'Enter valid start and end times that are not the same.');
      return;
    }
    if (kind === 'website' && websites.length === 0) {
      Alert.alert('Add a website', 'Enter one or more domains, separated by commas.');
      return;
    }

    const candidate: BlockingRule = {
      id: makeRuleId(),
      kind,
      title: '',
      enabled: true,
      appIds: kind === 'app' ? appIds : undefined,
      days: kind === 'schedule' ? days : undefined,
      start: kind === 'schedule' ? start : undefined,
      end: kind === 'schedule' ? end : undefined,
      websites: kind === 'website' ? websites : undefined,
      createdAt: Date.now(),
    };
    const [normalized] = sanitizeBlockingRules([{ ...candidate, title: ruleTitle(candidate) }]);
    if (kind === 'website' && (normalized.websites?.length ?? 0) !== websites.length) {
      Alert.alert('Check the websites', 'Use valid domains such as instagram.com, separated by commas.');
      return;
    }
    updatePreferences({ blockingRules: [...rules, normalized] });
    setEditorVisible(false);
  };

  const toggleRule = (rule: BlockingRule) => {
    updatePreferences({
      blockingRules: rules.map((current) => current.id === rule.id ? { ...current, enabled: !current.enabled } : current),
    });
  };

  const deleteRule = (rule: BlockingRule) => {
    Alert.alert('Delete this rule?', rule.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => updatePreferences({ blockingRules: rules.filter((current) => current.id !== rule.id) }),
      },
    ]);
  };

  if (!FREE_LAUNCH && !isPro) {
    return (
      <Page>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back to profile" style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.06)' }}>
          <ChevronLeft color={colors.neutral[300]} size={20} />
        </Pressable>
        <GlassCard padding={20} style={{ marginTop: 22 }}>
          <ShieldCheck color={colors.ember[400]} size={22} />
          <Text style={{ marginTop: 13, color: colors.white, fontFamily: fonts.display, fontSize: 23 }}>Advanced distraction plan</Text>
          <Text style={{ marginTop: 8, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 12, lineHeight: 19 }}>
            Plan reminders by schedule, app, or website with Cadence Pro.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/paywall')}
            style={{ marginTop: 17, alignItems: 'center', borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingVertical: 13 }}
          >
            <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 12, fontWeight: '700' }}>Explore Cadence Pro</Text>
          </Pressable>
        </GlassCard>
        <Text style={{ marginTop: 12, color: colors.neutral[600], fontFamily: fonts.sans, fontSize: 11, lineHeight: 17 }}>
          Cadence cannot close other apps or websites for you. These rules are reminders to help you stay intentional during focus.
        </Text>
      </Page>
    );
  }

  return (
    <Page>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back to profile" style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.06)' }}>
          <ChevronLeft color={colors.neutral[300]} size={20} />
        </Pressable>
        <Text style={{ color: colors.white, fontFamily: fonts.display, fontSize: 28 }}>Distraction plan</Text>
      </View>
      <Text style={{ marginTop: 10, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 12, lineHeight: 19 }}>
        Cadence can’t close other apps for you — but it can remind you what you chose to avoid, by app, schedule, or website.
      </Text>

      <View style={{ marginTop: 23, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 14, fontWeight: '600' }}>Rules · {rules.length}</Text>
        <Pressable onPress={openEditor} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingHorizontal: 13, paddingVertical: 9 }}>
          <Plus color={colors.ink[950]} size={15} />
          <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 11, fontWeight: '700' }}>Add rule</Text>
        </Pressable>
      </View>

      {rules.length === 0 ? (
        <GlassCard padding={22} style={{ marginTop: 14, alignItems: 'center' }}>
          <ShieldCheck color={colors.neutral[400]} size={23} />
          <Text style={{ marginTop: 11, color: colors.white, fontFamily: fonts.sans, fontSize: 13, fontWeight: '600' }}>No rules yet</Text>
          <Text style={{ marginTop: 5, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11, textAlign: 'center' }}>Add a schedule, app, or website to plan your focus.</Text>
        </GlassCard>
      ) : (
        <View style={{ marginTop: 13, gap: 9 }}>
          {rules.map((rule) => {
            const Icon = rule.kind === 'app' ? Smartphone : rule.kind === 'schedule' ? CalendarClock : Globe;
            return (
              <GlassCard key={rule.id} padding={14} style={{ opacity: rule.enabled ? 1 : 0.55 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                  <View style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.06)' }}>
                    <Icon color={colors.ember[400]} size={16} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 12, fontWeight: '600' }}>{rule.title || ruleTitle(rule)}</Text>
                    <Text numberOfLines={1} style={{ marginTop: 4, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>{ruleSummary(rule)}</Text>
                  </View>
                  <Pressable
                    accessibilityRole="switch"
                    accessibilityState={{ checked: rule.enabled }}
                    accessibilityLabel={`Toggle ${rule.title}`}
                    onPress={() => toggleRule(rule)}
                    style={{ width: 36, height: 21, justifyContent: 'center', borderRadius: 11, paddingHorizontal: 3, backgroundColor: rule.enabled ? colors.ember[500] : 'rgba(255,255,255,0.14)' }}
                  >
                    <View style={{ width: 15, height: 15, alignSelf: rule.enabled ? 'flex-end' : 'flex-start', borderRadius: 8, backgroundColor: rule.enabled ? colors.ink[950] : colors.neutral[300] }} />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${rule.title}`} onPress={() => deleteRule(rule)} hitSlop={8} style={{ padding: 5 }}>
                    <X color={colors.neutral[500]} size={15} />
                  </Pressable>
                </View>
              </GlassCard>
            );
          })}
        </View>
      )}

      <Modal visible={editorVisible} transparent animationType="slide" onRequestClose={() => setEditorVisible(false)}>
        <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.66)' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={{ maxHeight: '90%', paddingHorizontal: 20, paddingTop: 21, paddingBottom: 30, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.ink[900], borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9, fontWeight: '700', letterSpacing: 2 }}>BLOCKING RULE</Text>
                <Text style={{ marginTop: 4, color: colors.white, fontFamily: fonts.display, fontSize: 24 }}>New rule</Text>
              </View>
              <Pressable accessibilityLabel="Close rule editor" onPress={() => setEditorVisible(false)} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.06)' }}>
                <X color={colors.neutral[300]} size={17} />
              </Pressable>
            </View>

            <View style={{ marginTop: 18, flexDirection: 'row', gap: 8 }}>
              {ruleKinds.map(({ kind: option, label, icon: Icon }) => (
                <Pressable key={option} onPress={() => setKind(option)} accessibilityRole="button" accessibilityState={{ selected: kind === option }} style={{ flex: 1, alignItems: 'center', gap: 7, borderWidth: 1, borderColor: kind === option ? colors.ember[400] : 'rgba(255,255,255,0.08)', borderRadius: 15, backgroundColor: kind === option ? 'rgba(245,158,11,0.13)' : 'rgba(255,255,255,0.025)', paddingVertical: 12 }}>
                  <Icon color={kind === option ? colors.ember[300] : colors.neutral[400]} size={18} />
                  <Text style={{ color: kind === option ? colors.white : colors.neutral[400], fontFamily: fonts.sans, fontSize: 10, fontWeight: '600' }}>{label}</Text>
                </Pressable>
              ))}
            </View>

            {kind === 'app' && (
              <View style={{ marginTop: 17, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {blockedApps.map((app) => {
                  const selected = appIds.includes(app.id);
                  return (
                    <Pressable key={app.id} onPress={() => setAppIds((current) => selected ? current.filter((id) => id !== app.id) : [...current, app.id])} accessibilityRole="button" accessibilityState={{ selected }} style={{ width: '47%', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: selected ? colors.ember[400] : 'rgba(255,255,255,0.08)', borderRadius: 14, backgroundColor: selected ? 'rgba(245,158,11,0.12)' : 'rgba(255,255,255,0.03)', paddingHorizontal: 10 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: app.color }} />
                      <Text numberOfLines={1} style={{ flex: 1, color: selected ? colors.white : colors.neutral[300], fontFamily: fonts.sans, fontSize: 10 }}>{app.name}</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {kind === 'schedule' && (
              <View style={{ marginTop: 17 }}>
                <Text style={{ marginBottom: 9, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11 }}>Days of the week</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {dayLabels.map((label, index) => {
                    const selected = days.includes(index);
                    return (
                      <Pressable key={label} onPress={() => setDays((current) => selected ? current.filter((day) => day !== index) : [...current, index])} accessibilityRole="button" accessibilityState={{ selected }} style={{ flex: 1, alignItems: 'center', borderRadius: 12, backgroundColor: selected ? colors.ember[500] : 'rgba(255,255,255,0.06)', paddingVertical: 11 }}>
                        <Text style={{ color: selected ? colors.ink[950] : colors.neutral[300], fontFamily: fonts.sans, fontSize: 9, fontWeight: '700' }}>{label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <View style={{ marginTop: 13, flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ marginBottom: 6, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>Starts at</Text>
                    <TextInput value={start} onChangeText={setStart} placeholder="09:00" placeholderTextColor={colors.neutral[600]} style={{ ...surfaces.inset, borderRadius: 12, padding: 11, color: colors.white, fontFamily: fonts.numeric, fontSize: 13 }} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ marginBottom: 6, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>Ends at</Text>
                    <TextInput value={end} onChangeText={setEnd} placeholder="17:00" placeholderTextColor={colors.neutral[600]} style={{ ...surfaces.inset, borderRadius: 12, padding: 11, color: colors.white, fontFamily: fonts.numeric, fontSize: 13 }} />
                  </View>
                </View>
              </View>
            )}

            {kind === 'website' && (
              <View style={{ marginTop: 17 }}>
                <Text style={{ marginBottom: 7, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 11 }}>Domains (separate with commas)</Text>
                <TextInput value={websitesText} onChangeText={setWebsitesText} placeholder="instagram.com, reddit.com" placeholderTextColor={colors.neutral[600]} autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={500} style={{ ...surfaces.inset, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 12, color: colors.white, fontFamily: fonts.sans, fontSize: 13 }} />
              </View>
            )}

            <Text style={{ marginTop: 13, color: colors.neutral[600], fontFamily: fonts.sans, fontSize: 10, lineHeight: 16 }}>
              Rules are reminders only. Cadence does not block or close other apps and websites.
            </Text>
            <View style={{ marginTop: 17, flexDirection: 'row', gap: 9 }}>
              <Pressable onPress={() => setEditorVisible(false)} style={{ flex: 1, alignItems: 'center', borderRadius: radii.pill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', paddingVertical: 14 }}>
                <Text style={{ color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 12, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={saveRule} style={{ flex: 1.4, alignItems: 'center', borderRadius: radii.pill, backgroundColor: colors.ember[500], paddingVertical: 14 }}>
                <Text style={{ color: colors.ink[950], fontFamily: fonts.sans, fontSize: 12, fontWeight: '700' }}>Save rule</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Page>
  );
}
