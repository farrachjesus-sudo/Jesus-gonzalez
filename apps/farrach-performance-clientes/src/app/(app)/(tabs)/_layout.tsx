import { Tabs } from 'expo-router/js-tabs';
import { Icon, colors, type IconName } from '@farrach/shared';

const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ color }: { color: unknown }) => <Icon name={icon} color={typeof color === 'string' ? color : colors.gold} size={22} />,
});

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.gold,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: { backgroundColor: colors.black, borderTopColor: colors.border, height: 64, paddingTop: 6 },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
        sceneStyle: { backgroundColor: colors.black },
      }}
    >
      <Tabs.Screen name="index" options={tab('Inicio', 'home')} />
      <Tabs.Screen name="rutinas" options={tab('Mis rutinas', 'list')} />
      <Tabs.Screen name="evolucion" options={tab('Mi evolución', 'chart')} />
      <Tabs.Screen name="calendario" options={tab('Calendario', 'calendar')} />
      <Tabs.Screen name="coach" options={tab('Mi entrenador', 'chat')} />
    </Tabs>
  );
}
