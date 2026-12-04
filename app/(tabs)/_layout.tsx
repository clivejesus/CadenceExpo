import { Tabs } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import { BlurView } from 'expo-blur';
import House from 'lucide-react-native/icons/house';
import Timer from 'lucide-react-native/icons/timer';
import ChartNoAxesColumn from 'lucide-react-native/icons/chart-no-axes-column';
import ListChecks from 'lucide-react-native/icons/list-checks';
import Settings from 'lucide-react-native/icons/settings';
import { colors, fonts } from '../../src/theme';

const items = [
  { name: 'index', title: 'Home', Icon: House },
  { name: 'focus', title: 'Focus', Icon: Timer },
  { name: 'insights', title: 'Insights', Icon: ChartNoAxesColumn },
  { name: 'planner', title: 'Planner', Icon: ListChecks },
  { name: 'profile', title: 'Settings', Icon: Settings },
];

export default function TabLayout() {
  const { width } = useWindowDimensions();
  const desktop = width >= 768;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.ink[950] },
        tabBarActiveTintColor: colors.white,
        tabBarInactiveTintColor: colors.neutral[400],
        tabBarLabelStyle: {
          fontFamily: fonts.sans,
          fontSize: 10,
          marginTop: 1,
        },
        tabBarStyle: {
          position: 'absolute',
          left: desktop ? 0 : 20,
          right: desktop ? undefined : 20,
          bottom: desktop ? 0 : 20,
          width: desktop ? 224 : undefined,
          height: desktop ? '100%' : 72,
          paddingTop: desktop ? 120 : 8,
          paddingBottom: desktop ? 24 : 10,
          paddingHorizontal: desktop ? 16 : 8,
          backgroundColor: 'rgba(16, 18, 22, 0.94)',
          borderTopWidth: desktop ? 0 : 1,
          borderTopColor: 'rgba(255,255,255,0.1)',
          borderRightWidth: desktop ? 1 : 0,
          borderRightColor: 'rgba(255,255,255,0.06)',
          elevation: 0,
          shadowColor: '#000',
          shadowOpacity: desktop ? 0 : 0.5,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
        },
        tabBarBackground: () => (
          <BlurView
            tint="dark"
            intensity={desktop ? 0 : 45}
            style={{ flex: 1, backgroundColor: 'rgba(16,18,22,0.58)', overflow: 'hidden' }}
          />
        ),
        tabBarItemStyle: {
          borderRadius: 22,
          marginHorizontal: desktop ? 0 : 2,
          marginVertical: desktop ? 4 : 0,
        },
        tabBarActiveBackgroundColor: 'rgba(255,255,255,0.11)',
      }}
    >
      {items.map(({ name, title, Icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ focused, color }) => (
              <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                <Icon color={focused ? colors.ember[400] : color} size={22} strokeWidth={focused ? 2.3 : 1.9} />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
