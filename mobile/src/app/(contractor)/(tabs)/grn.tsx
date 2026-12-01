import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { GrnForm, type GrnFormValues } from '@/components/forms/grn-form';
import { useCreateGoodsReceiptMutation } from '@/api/goodsReceiptsApi';

export default function ContractorGrnScreen() {
  const router = useRouter();
  const [createRequest, { isLoading }] = useCreateGoodsReceiptMutation();
  const [formKey, setFormKey] = useState(0);

  const handleSubmit = useCallback(
    async (values: GrnFormValues) => {
      try {
        await createRequest(values).unwrap();
        setFormKey((k) => k + 1);
        Alert.alert('Submitted', 'Your GRN has been sent for approval.', [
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
        <GrnForm key={formKey} mode="create" submitting={isLoading} submitLabel="Submit GRN" onSubmit={handleSubmit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
