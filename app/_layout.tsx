import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Allura_400Regular,
} from '@expo-google-fonts/allura';
import {
  Fraunces_400Regular,
  Fraunces_500Medium,
  Fraunces_600SemiBold,
} from '@expo-google-fonts/fraunces';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
} from '@expo-google-fonts/space-grotesk';
import { colors } from '../src/theme';
import { AppProviders } from '../src/contexts/AppProviders';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Allura: Allura_400Regular,
    Fraunces: Fraunces_400Regular,
    'Fraunces-Medium': Fraunces_500Medium,
    'Fraunces-SemiBold': Fraunces_600SemiBold,
    'Plus Jakarta Sans': PlusJakartaSans_400Regular,
    'Plus Jakarta Sans Medium': PlusJakartaSans_500Medium,
    'Plus Jakarta Sans SemiBold': PlusJakartaSans_600SemiBold,
    'Plus Jakarta Sans Bold': PlusJakartaSans_700Bold,
    'Space Grotesk': SpaceGrotesk_400Regular,
    'Space Grotesk Medium': SpaceGrotesk_500Medium,
    'Space Grotesk SemiBold': SpaceGrotesk_600SemiBold,
  });

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.ink[950], alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.ember[400]} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AppProviders>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ink[950] } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="leaderboard" />
        </Stack>
      </AppProviders>
    </SafeAreaProvider>
  );
}
