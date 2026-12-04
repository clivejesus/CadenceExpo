import { PropsWithChildren } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { colors, radii, surfaces } from '../theme';

interface GlassCardProps extends PropsWithChildren {
  style?: StyleProp<ViewStyle>;
  padding?: number;
}

export function GlassCard({ children, style, padding = 18 }: GlassCardProps) {
  return (
    <View
      style={[
        {
          padding,
          borderRadius: radii.panel,
          ...surfaces.card,
          shadowColor: '#000',
          shadowOpacity: 0.28,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 10 },
          elevation: 4,
        },
        style,
      ]}
    >
      {children}
    </View>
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
