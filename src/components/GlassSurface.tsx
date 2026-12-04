import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';
import { radii } from '../theme';

type GlassVariant = 'glass' | 'strong' | 'pill' | 'inset';

interface GlassSurfaceProps extends Omit<ViewProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  variant?: GlassVariant;
  intensity?: number;
}

const materials: Record<GlassVariant, {
  intensity: number;
  backgroundColor: string;
  borderColor: string;
  gradient: readonly [string, string, ...string[]];
  highlight: string;
}> = {
  glass: {
    intensity: 38,
    backgroundColor: 'rgba(20,23,28,0.42)',
    borderColor: 'rgba(255,255,255,0.11)',
    gradient: ['rgba(255,255,255,0.10)', 'rgba(255,255,255,0.025)', 'rgba(255,255,255,0.055)'],
    highlight: 'rgba(255,255,255,0.19)',
  },
  strong: {
    intensity: 52,
    backgroundColor: 'rgba(20,23,28,0.48)',
    borderColor: 'rgba(255,255,255,0.15)',
    gradient: ['rgba(255,255,255,0.15)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.08)'],
    highlight: 'rgba(255,255,255,0.25)',
  },
  pill: {
    intensity: 80,
    backgroundColor: 'rgba(16,18,22,0.58)',
    borderColor: 'rgba(255,255,255,0.16)',
    gradient: ['rgba(255,255,255,0.17)', 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.09)'],
    highlight: 'rgba(255,255,255,0.34)',
  },
  inset: {
    intensity: 0,
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderColor: 'rgba(255,255,255,0.08)',
    gradient: ['rgba(255,255,255,0.045)', 'rgba(255,255,255,0.02)'],
    highlight: 'rgba(255,255,255,0.10)',
  },
};

export function GlassSurface({
  children,
  style,
  variant = 'glass',
  intensity,
  ...viewProps
}: GlassSurfaceProps) {
  const material = materials[variant];
  const blurIntensity = intensity ?? material.intensity;
  const radius = variant === 'pill' ? radii.pill : radii.panel;

  return (
    <View
      {...viewProps}
      style={[
        {
          position: 'relative',
          borderRadius: radius,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: material.borderColor,
          backgroundColor: material.backgroundColor,
          shadowColor: '#000',
          shadowOpacity: variant === 'pill' ? 0.55 : 0.32,
          shadowRadius: variant === 'pill' ? 22 : 18,
          shadowOffset: { width: 0, height: variant === 'pill' ? 12 : 9 },
          elevation: variant === 'pill' ? 12 : 5,
        },
        style,
      ]}
    >
      {blurIntensity > 0 && (
        <BlurView
          pointerEvents="none"
          tint="dark"
          intensity={blurIntensity}
          blurMethod={Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : undefined}
          style={StyleSheet.absoluteFill}
        />
      )}
      <LinearGradient
        pointerEvents="none"
        colors={material.gradient}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 1,
          right: 1,
          height: 1,
          backgroundColor: material.highlight,
        }}
      />
      {children}
    </View>
  );
}
