import { Tabs } from 'expo-router';

export default function SupervisorTabsLayout() {
  return (
    <Tabs>
      <Tabs.Screen name="index" options={{ title: 'Pending' }} />
    </Tabs>
  );
}
