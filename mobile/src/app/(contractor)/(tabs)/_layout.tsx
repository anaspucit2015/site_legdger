import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LogoutButton } from '@/components/logout-button';
import { Brand } from '@/constants/theme';

export default function ContractorTabsLayout() {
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
          title: 'Work Done',
          tabBarIcon: ({ color, size }) => <Ionicons name="hammer-outline" color={typeof color === 'string' ? color : Brand.textMuted} size={size} />,
        }}
      />
      <Tabs.Screen
        name="demand"
        options={{
          title: 'Demand',
          tabBarIcon: ({ color, size }) => <Ionicons name="cart-outline" color={typeof color === 'string' ? color : Brand.textMuted} size={size} />,
        }}
      />
      <Tabs.Screen
        name="grn"
        options={{
          title: 'GRN',
          tabBarIcon: ({ color, size }) => <Ionicons name="cube-outline" color={typeof color === 'string' ? color : Brand.textMuted} size={size} />,
        }}
      />
      <Tabs.Screen
        name="my-requests"
        options={{
          title: 'My Requests',
          tabBarIcon: ({ color, size }) => <Ionicons name="list-outline" color={typeof color === 'string' ? color : Brand.textMuted} size={size} />,
        }}
      />
    </Tabs>
  );
}
