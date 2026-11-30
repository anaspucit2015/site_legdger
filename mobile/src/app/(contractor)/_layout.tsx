import { Tabs } from 'expo-router';

export default function ContractorTabsLayout() {
  return (
    <Tabs>
      <Tabs.Screen name="index" options={{ title: 'Work Done' }} />
      <Tabs.Screen name="demand" options={{ title: 'Demand' }} />
      <Tabs.Screen name="grn" options={{ title: 'GRN' }} />
      <Tabs.Screen name="my-requests" options={{ title: 'My Requests' }} />
    </Tabs>
  );
}
