import { useMemo, useRef } from 'react';
import { PanResponder, Text, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { GlassSurface } from './GlassSurface';
import { colors, fonts } from '../theme';

const MINUTES_PER_TURN = 120;
const DEGREES_PER_MINUTE = 360 / MINUTES_PER_TURN;

export function DurationDial({ value, onChange, min = 5, max = 1440, step = 5 }: {
  value: number;
  onChange: (minutes: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  const { width } = useWindowDimensions();
  const size = Math.min(270, Math.max(220, width - 72));
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const lapCount = Math.max(1, Math.ceil(value / MINUTES_PER_TURN));
  const fraction = (value - (lapCount - 1) * MINUTES_PER_TURN) / MINUTES_PER_TURN;
  const offset = circumference * (1 - fraction);
  const knobAngle = (fraction * 360 - 90) * Math.PI / 180;
  const knobX = center + radius * Math.cos(knobAngle);
  const knobY = center + radius * Math.sin(knobAngle);
  const drag = useRef({ lastAngle: 0, accumulated: value, centerX: 0, centerY: 0 });
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (event, gesture) => {
      const { pageX, pageY, locationX, locationY } = event.nativeEvent;
      drag.current.centerX = pageX - locationX + size / 2;
      drag.current.centerY = pageY - locationY + size / 2;
      drag.current.lastAngle = Math.atan2(pageX - drag.current.centerX, -(pageY - drag.current.centerY)) * 180 / Math.PI;
      if (drag.current.lastAngle < 0) drag.current.lastAngle += 360;
      drag.current.accumulated = latest.current.value;
    },
    onPanResponderMove: (_event, gesture) => {
      let angle = Math.atan2(gesture.moveX - drag.current.centerX, -(gesture.moveY - drag.current.centerY)) * 180 / Math.PI;
      if (angle < 0) angle += 360;
      let delta = angle - drag.current.lastAngle;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      drag.current.lastAngle = angle;
      drag.current.accumulated += delta / DEGREES_PER_MINUTE;
      const clamped = Math.min(max, Math.max(min, drag.current.accumulated));
      latest.current.onChange(Math.round(clamped / step) * step);
    },
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: () => undefined,
  }), [max, min, size, step]);

  const ticks = Array.from({ length: 60 }, (_, index) => {
    const angle = (index / 60) * Math.PI * 2 - Math.PI / 2;
    const inner = radius - strokeWidth / 2 - (index % 5 === 0 ? 11 : 7);
    const outer = radius - strokeWidth / 2 - 3;
    return {
      x1: center + inner * Math.cos(angle),
      y1: center + inner * Math.sin(angle),
      x2: center + outer * Math.cos(angle),
      y2: center + outer * Math.sin(angle),
      active: index / 60 <= fraction,
    };
  });

  return (
    <GlassSurface
      variant="glass"
      accessibilityRole="adjustable"
      accessibilityLabel="Session duration"
      accessibilityValue={{ min, max, now: value, text: `${value} minutes` }}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}
      {...panResponder.panHandlers}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={center} cy={center} r={radius} stroke="rgba(255,255,255,0.08)" strokeWidth={strokeWidth} fill="none" />
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={colors.ember[400]}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          fill="none"
          rotation={-90}
          origin={`${center}, ${center}`}
        />
        {ticks.map((tick, index) => (
          <Line
            key={index}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke={tick.active ? 'rgba(251,146,60,0.68)' : 'rgba(255,255,255,0.16)'}
            strokeWidth={index % 5 === 0 ? 1.5 : 1}
            strokeLinecap="round"
          />
        ))}
        <Circle cx={knobX} cy={knobY} r={10} fill={colors.white} stroke={colors.ink[950]} strokeWidth={4} />
      </Svg>
      <Text style={{ color: colors.white, fontFamily: fonts.numeric, fontSize: 48, fontWeight: '600', fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
      <Text style={{ marginTop: 1, color: colors.neutral[400], fontFamily: fonts.sans, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase' }}>
        minutes
      </Text>
      {lapCount > 1 && (
        <Text style={{ marginTop: 3, color: colors.ember[300], fontFamily: fonts.sans, fontSize: 10 }}>
          Lap {lapCount} · {Math.floor(value / 60)}h {value % 60}m
        </Text>
      )}
    </GlassSurface>
  );
}
