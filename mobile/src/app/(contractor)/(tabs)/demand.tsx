import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { DemandRequestForm, type DemandFormValues } from '@/components/forms/demand-request-form';
import { useCreateDemandRequestMutation } from '@/api/demandRequestsApi';

export default function ContractorDemandScreen() {
  const router = useRouter();
  const [createRequest, { isLoading }] = useCreateDemandRequestMutation();
  const [formKey, setFormKey] = useState(0);

  const handleSubmit = useCallback(
    async (values: DemandFormValues) => {
      try {
        await createRequest(values).unwrap();
        setFormKey((k) => k + 1);
        Alert.alert('Submitted', 'Your Demand Request has been sent for approval.', [
          { text: 'View My Requests', onPress: () => router.push('/my-requests') },
          { text: 'OK' },
        ]);
      } catch {
        Alert.alert('Could not submit', 'Please check your connection and try again.');
      }
    },
    [createRequest, router],
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <DemandRequestForm
          key={formKey}
          mode="create"
          submitting={isLoading}
          submitLabel="Submit Demand Request"
          onSubmit={handleSubmit}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
