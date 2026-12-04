import { useMemo } from 'react';
import { Image, StyleProp, View, ViewStyle } from 'react-native';
import { createAvatar } from '@dicebear/core';
import * as adventurer from '@dicebear/adventurer';
import { SvgXml } from 'react-native-svg';
import { avatarPresets, defaultAvatarId } from '../data/avatars';
import { sanitizeAvatarUrl } from '../data/sanitize';

interface AvatarProps {
  value?: string;
  size?: number;
  borderRadius?: number;
  alt?: string;
  style?: StyleProp<ViewStyle>;
}

export function Avatar({ value, size = 44, borderRadius = 16, alt = 'Avatar', style }: AvatarProps) {
  const storedValue = value?.trim() ?? '';
  const sanitizedUrl = storedValue.startsWith('preset:') ? '' : sanitizeAvatarUrl(storedValue);
  const remoteImage = sanitizedUrl.startsWith('https://') || sanitizedUrl.startsWith('data:image/')
    ? sanitizedUrl
    : '';
  const presetId = storedValue.startsWith('preset:') ? storedValue.slice('preset:'.length) : defaultAvatarId;
  const seed = avatarPresets.find((candidate) => candidate.id === presetId)?.seed ?? (presetId || avatarPresets[0].seed);
  const svg = useMemo(() => createAvatar(adventurer, { seed, size }).toString(), [seed, size]);

  return (
    <View style={[{ width: size, height: size, borderRadius, overflow: 'hidden' }, style]}>
      {remoteImage ? (
        <Image source={{ uri: remoteImage }} accessibilityLabel={alt} style={{ width: '100%', height: '100%' }} />
      ) : (
        <SvgXml xml={svg} width="100%" height="100%" accessibilityLabel={alt} />
      )}
    </View>
  );
}
