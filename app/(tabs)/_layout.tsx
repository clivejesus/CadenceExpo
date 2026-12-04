import { Tabs } from 'expo-router';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import House from 'lucide-react-native/icons/house';
import Timer from 'lucide-react-native/icons/timer';
import ChartNoAxesColumn from 'lucide-react-native/icons/chart-no-axes-column';
import ListChecks from 'lucide-react-native/icons/list-checks';
import Settings from 'lucide-react-native/icons/settings';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { GlassSurface } from '../../src/components/GlassSurface';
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
  const insets = useSafeAreaInsets();
  const desktop = width >= 768;

  return (
    <View style={{ flex: 1, backgroundColor: colors.ink[950] }}>
      <Svg pointerEvents="none" width={360} height={360} style={{ position: 'absolute', top: -150, right: -150 }}>
        <Defs>
          <RadialGradient id="emberGlow" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0%" stopColor="#f59e0b" stopOpacity="0.14" />
            <Stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="180" cy="180" r="180" fill="url(#emberGlow)" />
      </Svg>
      <Svg pointerEvents="none" width={360} height={360} style={{ position: 'absolute', top: '25%', left: -185 }}>
        <Defs>
          <RadialGradient id="skyGlow" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0%" stopColor="#38bdf8" stopOpacity="0.09" />
            <Stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="180" cy="180" r="180" fill="url(#skyGlow)" />
      </Svg>
      <Svg pointerEvents="none" width={360} height={360} style={{ position: 'absolute', bottom: -100, right: -175 }}>
        <Defs>
          <RadialGradient id="violetGlow" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.09" />
            <Stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="180" cy="180" r="180" fill="url(#violetGlow)" />
      </Svg>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: 'transparent', marginLeft: desktop ? 224 : 0 },
          tabBarActiveTintColor: colors.white,
          tabBarInactiveTintColor: colors.neutral[400],
          tabBarLabelStyle: {
            fontFamily: fonts.sans,
            fontSize: 10,
            marginTop: 1,
          },
        }}
        tabBar={({ state, descriptors, emitter, navigateToTab }) => (
          desktop ? (
            <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 224, zIndex: 10 }}>
              <GlassSurface variant="strong" intensity={45} style={{ flex: 1, borderRadius: 0, borderTopWidth: 0, borderBottomWidth: 0, borderLeftWidth: 0 }}>
                <View style={{ paddingHorizontal: 16, paddingTop: 34 }}>
                  <Text style={{ color: colors.white, fontFamily: fonts.display, fontSize: 24, fontStyle: 'italic' }}>Cadence</Text>
                  <Text style={{ marginTop: 4, color: colors.neutral[500], fontFamily: fonts.sans, fontSize: 11 }}>Your rhythm. Your focus.</Text>
                </View>
                <View style={{ marginTop: 32, paddingHorizontal: 12, gap: 7 }}>
                  {state.routes.map((route, index) => {
                    const item = items.find((candidate) => candidate.name === route.name);
                    const options = descriptors[route.key].options;
                    const focused = state.index === index;
                    const color = focused ? colors.white : colors.neutral[400];
                    return (
                      <Pressable
                        key={route.key}
                        accessibilityRole="button"
                        accessibilityLabel={options.tabBarAccessibilityLabel ?? item?.title}
                        accessibilityState={{ selected: focused }}
                        onPress={() => {
                          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
                        }}
                        onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                        style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, backgroundColor: focused ? 'rgba(255,255,255,0.11)' : 'transparent', paddingHorizontal: 13 }}
                      >
                        {options.tabBarIcon?.({ focused, color, size: 20 })}
                        <Text style={{ color, fontFamily: fonts.sans, fontSize: 13, fontWeight: focused ? '600' : '500' }}>{item?.title ?? route.name}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </GlassSurface>
            </View>
          ) : (
            <View pointerEvents="box-none" style={{ position: 'absolute', right: 0, bottom: Math.max(20, insets.bottom + 10), left: 0, zIndex: 10, paddingHorizontal: 20 }}>
              <GlassSurface variant="pill" intensity={82} style={{ height: 70, borderRadius: 28 }}>
                <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(16,18,22,0.22)' }} />
                <LinearGradient
                  pointerEvents="none"
                  colors={['rgba(255,255,255,0.14)', 'rgba(255,255,255,0.025)', 'rgba(255,255,255,0.07)']}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                  style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
                />
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, padding: 6 }}>
                  {state.routes.map((route, index) => {
                    const item = items.find((candidate) => candidate.name === route.name);
                    const options = descriptors[route.key].options;
                    const focused = state.index === index;
                    const color = focused ? colors.ember[400] : colors.neutral[400];
                    return (
                      <View key={route.key} style={{ position: 'relative', flex: 1, height: '100%', borderRadius: 22 }}>
                        {focused && (
                          <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden', borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(255,255,255,0.12)' }}>
                            <LinearGradient
                              colors={['rgba(255,255,255,0.16)', 'rgba(255,255,255,0.035)']}
                              start={{ x: 0.5, y: 0 }}
                              end={{ x: 0.5, y: 1 }}
                              style={{ flex: 1 }}
                            />
                          </View>
                        )}
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={options.tabBarAccessibilityLabel ?? item?.title}
                          accessibilityState={{ selected: focused }}
                          onPress={() => {
                            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
                          }}
                          onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}
                        >
                          {options.tabBarIcon?.({ focused, color, size: 21 })}
                          <Text numberOfLines={1} style={{ color: focused ? colors.white : colors.neutral[400], fontFamily: fonts.sans, fontSize: 9, fontWeight: focused ? '600' : '500', letterSpacing: 0.2 }}>
                            {item?.title ?? route.name}
                          </Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              </GlassSurface>
            </View>
          )
        )}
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
    </View>
  );
}
