import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppData } from '../src/contexts/AppDataContext';
import { useAuth } from '../src/contexts/AuthContext';
import { colors, fonts, radii } from '../src/theme';

const ONBOARDING_KEY = 'cadence:expo:onboarding:v1';

export default function EntryRoute() {
  const { user, loading: authLoading } = useAuth();
  const { profile, tasks, sessions, loading: dataLoading } = useAppData();
  const [destination, setDestination] = useState<'/(tabs)' | '/onboarding' | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (authLoading || dataLoading) return;
    let active = true;
    setChecking(true);
    setError('');

    void AsyncStorage.getItem(ONBOARDING_KEY)
      .then((completed) => {
        if (!active) return;
        const hasExistingProfile = Boolean(profile.name || profile.email || profile.school);
        const hasExistingData = tasks.length > 0 || sessions.length > 0;
        setDestination(completed === '1' || hasExistingProfile || hasExistingData ? '/(tabs)' : '/onboarding');
      })
      .catch((storageError: unknown) => {
        console.error('[onboarding] completion state load failed:', storageError);
        if (active) setError('Could not check your setup status. Please try again.');
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [authLoading, dataLoading, profile.name, profile.email, profile.school, tasks.length, sessions.length, retry, user?.id]);

  if (destination) return <Redirect href={destination} />;

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink[950], padding: 28 }}>
      {checking ? (
        <ActivityIndicator color={colors.ember[400]} />
      ) : (
        <View style={{ alignItems: 'center' }}>
          <Text accessibilityRole="alert" style={{ maxWidth: 280, color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 12, lineHeight: 19, textAlign: 'center' }}>
            {error || 'Preparing Cadence…'}
          </Text>
          {error ? (
            <Pressable onPress={() => setRetry((value) => value + 1)} style={{ marginTop: 16, borderRadius: radii.pill, backgroundColor: 'rgba(255,255,255,0.08)', paddingHorizontal: 18, paddingVertical: 11 }}>
              <Text style={{ color: colors.white, fontFamily: fonts.sans, fontSize: 11, fontWeight: '600' }}>Try again</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}
