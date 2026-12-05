import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import LockKeyhole from 'lucide-react-native/icons/lock-keyhole';
import { ambientSounds, soundCategories } from '../data/ambientSounds';
import { FREE_LAUNCH } from '../lib/featureAccess';
import { GlassSurface } from './GlassSurface';
import { colors, fonts, radii } from '../theme';

interface FocusSoundPaletteProps {
  soundId: string;
  pro: boolean;
  scrollable?: boolean;
  onChangeSound: (id: string) => void;
  onUpgrade?: () => void;
}

function SoundBars({ color }: { color: string }) {
  const heights = [7, 12, 8, 10];
  return (
    <View style={{ height: 14, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
      {heights.map((height, index) => (
        <View
          key={index}
          style={{ width: 2.5, height, borderRadius: 2, backgroundColor: color }}
        />
      ))}
    </View>
  );
}

export function FocusSoundPalette({
  soundId,
  pro,
  scrollable = false,
  onChangeSound,
  onUpgrade,
}: FocusSoundPaletteProps) {
  const palette = (
    <View>
      {soundCategories.map((category, categoryIndex) => {
        const sounds = ambientSounds.filter((sound) => sound.category === category.id);
        return (
          <View key={category.id} style={{ marginTop: categoryIndex === 0 ? 0 : 20 }}>
            <View style={{ marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9, fontWeight: '700', letterSpacing: 1.5 }}>
                {category.label.toUpperCase()}
              </Text>
              <View style={{ height: 1, flex: 1, backgroundColor: 'rgba(255,255,255,0.05)' }} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 9 }}>
              {sounds.map((sound) => {
                const Icon = sound.icon;
                const selected = sound.id === soundId;
                const locked = !FREE_LAUNCH && sound.premium && !pro;
                return (
                  <Pressable
                    key={sound.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${sound.name}${locked ? ', Pro sound' : ''}`}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      if (locked) {
                        Alert.alert(
                          'Cadence Pro',
                          'Unlock the full focus sound library with Cadence Pro.',
                          onUpgrade
                            ? [
                                { text: 'Not now', style: 'cancel' },
                                { text: 'View plans', onPress: onUpgrade },
                              ]
                            : undefined,
                        );
                        return;
                      }
                      onChangeSound(sound.id);
                    }}
                    style={{
                      width: '48.5%',
                      minHeight: 112,
                      overflow: 'hidden',
                      borderRadius: radii.control,
                      borderWidth: 1,
                      borderColor: selected ? sound.accent : 'transparent',
                      padding: 11,
                      opacity: locked ? 0.67 : 1,
                    }}
                  >
                    <GlassSurface
                      pointerEvents="none"
                      variant={selected ? 'strong' : 'inset'}
                      intensity={selected ? 52 : 0}
                      style={{
                        position: 'absolute',
                        top: 0,
                        right: 0,
                        bottom: 0,
                        left: 0,
                        borderRadius: radii.control,
                        borderWidth: selected ? 1 : 0,
                        borderColor: selected ? sound.accent : 'transparent',
                        elevation: 0,
                        shadowOpacity: 0,
                      }}
                    />
                    {selected && (
                      <View
                        pointerEvents="none"
                        style={{
                          position: 'absolute',
                          top: -28,
                          right: -24,
                          width: 80,
                          height: 80,
                          borderRadius: 40,
                          backgroundColor: sound.accent,
                          opacity: 0.08,
                        }}
                      />
                    )}
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <View style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: `${sound.accent}24` }}>
                        <Icon color={locked ? colors.neutral[600] : sound.accent} size={17} />
                      </View>
                      {locked
                        ? <LockKeyhole color={colors.neutral[500]} size={13} />
                        : selected
                          ? <SoundBars color={sound.accent} />
                          : <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' }} />}
                    </View>
                    <Text numberOfLines={1} style={{ marginTop: 10, color: locked ? colors.neutral[500] : colors.white, fontFamily: fonts.sans, fontSize: 11, fontWeight: '600' }}>
                      {sound.name}
                    </Text>
                    <Text numberOfLines={2} style={{ marginTop: 3, color: locked ? colors.neutral[600] : colors.neutral[500], fontFamily: fonts.sans, fontSize: 9, lineHeight: 13 }}>
                      {locked ? 'Pro sound' : sound.description}
                    </Text>
                    {!locked && sound.tag && (
                      <Text numberOfLines={1} style={{ marginTop: 3, color: colors.neutral[600], fontFamily: fonts.sans, fontSize: 8 }}>
                        {sound.tag}
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );

  return scrollable ? (
    <ScrollView
      style={{ flexShrink: 1 }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 14 }}
    >
      {palette}
    </ScrollView>
  ) : palette;
}
