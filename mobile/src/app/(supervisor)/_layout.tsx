import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LogoutButton } from '@/components/logout-button';
import { Brand } from '@/constants/theme';

export default function SupervisorTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerRight: () => <LogoutButton />,
        tabBarActiveTintColor: Brand.navy,
        tabBarInactiveTintColor: Brand.textMuted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Pending',
          tabBarIcon: ({ color, size }) => <Ionicons name="time-outline" color={typeof color === 'string' ? color : Brand.textMuted} size={size} />,
        }}
      />
    </Tabs>
  );
}
