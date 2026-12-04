import { PropsWithChildren } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import { Page } from './Page';
import { colors, fonts } from '../theme';

const EFFECTIVE_DATE = 'October 22, 2026';
const CONTACT_EMAIL = 'support@cadence.app';

export function LegalPage({ title, children }: PropsWithChildren<{ title: string }>) {
  const router = useRouter();
  return (
    <Page contentStyle={{ paddingTop: 16 }}>
      <View style={{ width: '100%', maxWidth: 680, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.06)' }}>
            <ChevronLeft color={colors.neutral[300]} size={20} />
          </Pressable>
          <Text style={{ color: colors.white, fontFamily: fonts.display, fontSize: 28 }}>{title}</Text>
        </View>
        <Text style={{ marginTop: 9, marginLeft: 3, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 10 }}>
          Last updated {EFFECTIVE_DATE}
        </Text>
        <View style={{ marginTop: 22, gap: 18 }}>{children}</View>
        <Pressable
          accessibilityRole="link"
          onPress={() => {
            void Linking.openURL(`mailto:${CONTACT_EMAIL}`).catch((error: unknown) => {
              console.error('[legal] unable to open email client:', error);
              Alert.alert('Email unavailable', `Contact ${CONTACT_EMAIL} from your email app.`);
            });
          }}
          style={{ marginTop: 20, paddingVertical: 8 }}
        >
          <Text style={{ color: colors.ember[300], fontFamily: fonts.sans, fontSize: 12 }}>{CONTACT_EMAIL}</Text>
        </Pressable>
      </View>
    </Page>
  );
}

export function LegalHeading({ children }: PropsWithChildren) {
  return <Text style={{ paddingTop: 3, color: colors.white, fontFamily: fonts.display, fontSize: 18 }}>{children}</Text>;
}

export function LegalParagraph({ children }: PropsWithChildren) {
  return <Text style={{ color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 12, lineHeight: 20 }}>{children}</Text>;
}

export function LegalBullets({ items }: { items: { title: string; description: string }[] }) {
  return (
    <View style={{ gap: 9 }}>
      {items.map((item) => (
        <View key={item.title} style={{ flexDirection: 'row', gap: 9 }}>
          <Text style={{ color: colors.ember[300], fontFamily: fonts.sans, fontSize: 13 }}>•</Text>
          <Text style={{ flex: 1, color: colors.neutral[300], fontFamily: fonts.sans, fontSize: 12, lineHeight: 20 }}>
          <Text style={{ color: colors.white, fontWeight: '600' }}>{item.title}: </Text>
            {item.description}
          </Text>
        </View>
      ))}
    </View>
  );
}
