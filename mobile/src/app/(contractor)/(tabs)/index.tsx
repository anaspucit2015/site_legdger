import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { WorkDoneRequestForm, type WorkDoneFormValues } from '@/components/forms/work-done-request-form';
import { useCreateWorkDoneRequestMutation } from '@/api/workDoneRequestsApi';

export default function ContractorWorkDoneScreen() {
  const router = useRouter();
  const [createRequest, { isLoading }] = useCreateWorkDoneRequestMutation();
  const [formKey, setFormKey] = useState(0);

  const handleSubmit = useCallback(
    async (values: WorkDoneFormValues) => {
      try {
        await createRequest(values).unwrap();
        setFormKey((k) => k + 1); // reset the form
        Alert.alert('Submitted', 'Your Work Done Request has been sent for approval.', [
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
        <WorkDoneRequestForm
          key={formKey}
          mode="create"
          submitting={isLoading}
          submitLabel="Submit Work Done Request"
          onSubmit={handleSubmit}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
