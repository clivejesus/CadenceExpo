import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import Volume2 from 'lucide-react-native/icons/volume-2';
import VolumeX from 'lucide-react-native/icons/volume-x';
import X from 'lucide-react-native/icons/x';
import { ambientSounds } from '../data/ambientSounds';
import { FREE_LAUNCH } from '../lib/featureAccess';
import { FocusSoundPalette } from './FocusSoundPalette';
import { colors, fonts, radii, surfaces } from '../theme';
import { GlassSurface } from './GlassSurface';

interface FocusSoundControlProps {
  soundId: string;
  soundPlaying: boolean;
  pro: boolean;
  mode: 'setup' | 'active';
  onChangeSound: (id: string) => void;
  onToggleSound: () => void;
  onUpgrade?: () => void;
}

function SoundBars({ active, color }: { active: boolean; color: string }) {
  const heights = [7, 12, 8, 10];
  return (
    <View style={{ height: 14, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
      {heights.map((height, index) => (
        <View
          key={index}
          style={{
            width: 2.5,
            height: active ? height : 4,
            borderRadius: 2,
            backgroundColor: color,
            opacity: active ? 1 : 0.5,
          }}
        />
      ))}
    </View>
  );
}

export function FocusSoundControl({
  soundId,
  soundPlaying,
  pro,
  mode,
  onChangeSound,
  onToggleSound,
  onUpgrade,
}: FocusSoundControlProps) {
  const [visible, setVisible] = useState(false);
  const insets = useSafeAreaInsets();
  const selected = ambientSounds.find((sound) => sound.id === soundId) ?? ambientSounds[0];
  const SelectedIcon = selected.icon;

  return (
    <>
      {mode === 'setup' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Focus sound: ${selected.name}`}
          accessibilityState={{ expanded: visible }}
          onPress={() => setVisible((value) => !value)}
          style={{
            position: 'relative',
            minHeight: 68,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 12,
            borderRadius: radii.control,
            overflow: 'hidden',
          }}
        >
          <GlassSurface pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: radii.control, elevation: 0, shadowOpacity: 0 }} />
          <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: `${selected.accent}30` }}>
            <SelectedIcon color={selected.accent} size={20} />
          </View>
          <View style={{ minWidth: 0, flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Text numberOfLines={1} style={{ flexShrink: 1, color: colors.white, fontFamily: fonts.sans, fontSize: 13, fontWeight: '600' }}>
                {selected.name}
              </Text>
              {selected.premium && !FREE_LAUNCH && (
                <Text style={{ color: colors.ember[300], fontFamily: fonts.sans, fontSize: 9, fontWeight: '700', letterSpacing: 0.5 }}>
                  PRO
                </Text>
              )}
            </View>
            <Text style={{ marginTop: 3, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>
              Focus sound
            </Text>
          </View>
          <SoundBars active={!selected.premium || pro || FREE_LAUNCH} color={selected.accent} />
          <ChevronDown color={colors.neutral[500]} size={16} style={{ transform: [{ rotate: visible ? '180deg' : '0deg' }] }} />
        </Pressable>
      ) : (
        <GlassSurface variant="glass" style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radii.control, padding: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Change focus sound, currently ${selected.name}`}
            onPress={() => setVisible(true)}
            style={{ minWidth: 0, flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 4 }}
          >
            <View style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: `${selected.accent}22` }}>
              <SelectedIcon color={selected.accent} size={16} />
            </View>
            <View style={{ minWidth: 0, flex: 1 }}>
              <Text numberOfLines={1} style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 12 }}>
                {selected.name}
              </Text>
              <Text style={{ marginTop: 2, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>
                {soundPlaying ? 'Playing · tap to change' : 'Muted · tap to play'}
              </Text>
            </View>
            {soundPlaying && <SoundBars active color={selected.accent} />}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={soundPlaying ? 'Stop focus sound' : 'Play focus sound'}
            onPress={onToggleSound}
            style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20, ...surfaces.inset }}
          >
            {soundPlaying
              ? <Volume2 color={colors.neutral[300]} size={16} />
              : <VolumeX color={colors.neutral[300]} size={16} />}
          </Pressable>
        </GlassSurface>
      )}

      {mode === 'setup' && visible && (
        <View style={{ marginTop: 16 }}>
          <FocusSoundPalette soundId={soundId} pro={pro} onChangeSound={onChangeSound} onUpgrade={onUpgrade} />
        </View>
      )}

      {mode === 'active' && (
        <Modal
          visible={visible}
          transparent
          animationType="slide"
          onRequestClose={() => setVisible(false)}
        >
          <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.64)' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close focus sound picker"
              onPress={() => setVisible(false)}
              style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
            />
            <GlassSurface variant="strong" intensity={52} style={{ maxHeight: '88%', borderTopLeftRadius: radii.panel, borderTopRightRadius: radii.panel, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingTop: 20, paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 16) }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View>
                  <Text style={{ color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 9, fontWeight: '700', letterSpacing: 1.5 }}>
                    SESSION AUDIO
                  </Text>
                  <Text style={{ marginTop: 4, color: colors.white, fontFamily: fonts.display, fontSize: 23 }}>
                    Focus sound
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close focus sound picker"
                  onPress={() => setVisible(false)}
                  style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.07)' }}
                >
                  <X color={colors.neutral[300]} size={16} />
                </Pressable>
              </View>

              <View style={{ height: 1, marginTop: 16, marginBottom: 14, backgroundColor: 'rgba(255,255,255,0.07)' }} />

              <FocusSoundPalette
                soundId={soundId}
                pro={pro}
                scrollable
                onChangeSound={onChangeSound}
                onUpgrade={onUpgrade}
              />

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  onToggleSound();
                  setVisible(false);
                }}
                style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radii.pill, backgroundColor: 'rgba(255,255,255,0.055)', paddingHorizontal: 18 }}
              >
                {soundPlaying
                  ? <VolumeX color={colors.neutral[300]} size={15} />
                  : <Volume2 color={colors.neutral[300]} size={15} />}
                <Text style={{ color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 13, fontWeight: '600' }}>
                  {soundPlaying ? 'Stop sound' : 'Play sound'}
                </Text>
              </Pressable>
            </GlassSurface>
          </View>
        </Modal>
      )}
    </>
  );
}
