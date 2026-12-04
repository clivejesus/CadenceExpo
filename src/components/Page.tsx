import { PropsWithChildren } from 'react';
import { ScrollView, StyleProp, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme';

interface PageProps extends PropsWithChildren {
  contentStyle?: StyleProp<ViewStyle>;
}

export function Page({ children, contentStyle }: PageProps) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.ink[950] }} edges={['top']}>
      <ScrollView
        contentContainerStyle={[{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 124 }, contentStyle]}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ width: '100%', maxWidth: 960, alignSelf: 'center' }}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}
