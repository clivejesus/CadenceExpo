import { Text, View } from 'react-native';
import BellOff from 'lucide-react-native/icons/bell-off';
import Check from 'lucide-react-native/icons/check';
import Lock from 'lucide-react-native/icons/lock';
import Svg, { Circle, Line } from 'react-native-svg';
import { colors, fonts, radii } from '../theme';

const TIMER_SIZE = 220;
const TIMER_PROGRESS = 0.62;
const TIMER_STROKE = 12;

export function TimerOnboardingVisual() {
  const center = TIMER_SIZE / 2;
  const radius = (TIMER_SIZE - TIMER_STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const tickRadius = radius - TIMER_STROKE / 2 - 8;
  const knobAngle = (TIMER_PROGRESS * 360 - 90) * Math.PI / 180;
  const knobX = center + radius * Math.cos(knobAngle);
  const knobY = center + radius * Math.sin(knobAngle);

  return (
    <View style={{ width: TIMER_SIZE, height: TIMER_SIZE, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}>
      <View style={{ position: 'absolute', width: TIMER_SIZE, height: TIMER_SIZE, borderRadius: center, borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)', backgroundColor: 'rgba(255,255,255,0.025)' }} />
      <Svg width={TIMER_SIZE} height={TIMER_SIZE} style={{ position: 'absolute' }}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={TIMER_STROKE}
        />
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={colors.ember[400]}
          strokeWidth={TIMER_STROKE}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - TIMER_PROGRESS)}
          strokeLinecap="round"
          rotation={-90}
          origin={`${center}, ${center}`}
        />
        {Array.from({ length: 30 }, (_, index) => {
          const angle = index / 30 * 360;
          const passed = angle <= TIMER_PROGRESS * 360;
          const radians = (angle - 90) * Math.PI / 180;
          const major = index % 5 === 0;
          const innerRadius = tickRadius - (major ? 8 : 5);
          return (
            <Line
              key={index}
              x1={center + innerRadius * Math.cos(radians)}
              y1={center + innerRadius * Math.sin(radians)}
              x2={center + tickRadius * Math.cos(radians)}
              y2={center + tickRadius * Math.sin(radians)}
              stroke={passed ? 'rgba(251,146,60,0.6)' : 'rgba(255,255,255,0.12)'}
              strokeWidth={major ? 2 : 1.25}
              strokeLinecap="round"
            />
          );
        })}
      </Svg>
      <View style={{ alignItems: 'center' }}>
        <Text style={{ color: colors.white, fontFamily: fonts.numeric, fontSize: 36, fontWeight: '600', fontVariant: ['tabular-nums'] }}>18:24</Text>
        <Text style={{ marginTop: 4, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase' }}>Focus Session</Text>
      </View>
      <View style={{
        position: 'absolute',
        left: knobX - 9,
        top: knobY - 9,
        width: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: colors.white,
        shadowColor: colors.ink[950],
        shadowOpacity: 0.9,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 0 },
      }} />
    </View>
  );
}

export function BlockOnboardingVisual() {
  return (
    <View style={{ width: '100%', maxWidth: 260, alignSelf: 'center', borderRadius: radii.card, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(24,28,34,0.9)', padding: 20 }}>
      <View style={{ marginBottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.neutral[500], fontFamily: fonts.numeric, fontSize: 11 }}>9:41</Text>
        <Lock color={colors.neutral[500]} size={14} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.045)', padding: 12 }}>
        <View style={{ width: 36, height: 36, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#E1306C' }}>
          <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 13, fontWeight: '700' }}>IG</Text>
        </View>
        <View style={{ minWidth: 0, flex: 1 }}>
          <Text numberOfLines={1} style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 12, fontWeight: '600' }}>Instagram · On your list</Text>
          <Text style={{ marginTop: 3, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 10, lineHeight: 15 }}>A reminder to keep this app closed during focus.</Text>
        </View>
        <BellOff color={colors.neutral[500]} size={15} style={{ marginTop: 2, flexShrink: 0 }} />
      </View>
    </View>
  );
}

const insightBars = [30, 55, 40, 80, 65, 90, 50];

export function InsightsOnboardingVisual() {
  return (
    <View style={{ width: '100%', maxWidth: 260, alignSelf: 'center', borderRadius: radii.card, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(24,28,34,0.9)', padding: 20 }}>
      <Text style={{ color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 12 }}>This week</Text>
      <Text style={{ marginTop: 4, color: colors.white, fontFamily: fonts.display, fontSize: 24 }}>6h 40m focused</Text>
      <View style={{ height: 96, marginTop: 20, flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        {insightBars.map((height, index) => (
          <View
            key={index}
            style={{ height: `${height}%`, flex: 1, borderRadius: 99, backgroundColor: 'rgba(251,146,60,0.8)' }}
          />
        ))}
      </View>
    </View>
  );
}

const plannerRows = [
  { title: 'Problem Set 4', done: true },
  { title: 'Read Chapter 7', done: false },
  { title: 'Outline Essay', done: false },
];

export function PlannerOnboardingVisual() {
  return (
    <View style={{ width: '100%', maxWidth: 260, alignSelf: 'center', gap: 10, borderRadius: radii.card, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(24,28,34,0.9)', padding: 20 }}>
      {plannerRows.map((row) => (
        <View key={row.title} style={{ minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.045)', paddingHorizontal: 12, paddingVertical: 9 }}>
          <View style={{
            width: 20,
            height: 20,
            flexShrink: 0,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 10,
            borderWidth: 1,
            borderColor: row.done ? colors.ember[500] : colors.neutral[500],
            backgroundColor: row.done ? colors.ember[500] : 'transparent',
          }}>
            {row.done && <Check color={colors.ink[950]} size={12} strokeWidth={3} />}
          </View>
          <Text numberOfLines={1} style={{
            flex: 1,
            color: row.done ? colors.neutral[500] : colors.white,
            fontFamily: fonts.sans,
            fontSize: 12,
            textDecorationLine: row.done ? 'line-through' : 'none',
          }}>
            {row.title}
          </Text>
        </View>
      ))}
    </View>
  );
}
