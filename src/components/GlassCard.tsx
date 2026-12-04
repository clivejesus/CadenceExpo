import { PropsWithChildren } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { colors, radii } from '../theme';
import { GlassSurface } from './GlassSurface';

interface GlassCardProps extends PropsWithChildren {
  style?: StyleProp<ViewStyle>;
  padding?: number;
}

export function GlassCard({ children, style, padding = 18 }: GlassCardProps) {
  return (
    <GlassSurface style={[{ padding, borderRadius: radii.panel }, style]}>
      {children}
    </GlassSurface>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.07)' }} />;
}

export function Eyebrow({ children }: PropsWithChildren) {
  return (
    <View>
      <View
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          width: 0,
          backgroundColor: colors.ember[400],
        }}
      />
      {children}
    </View>
  );
}
