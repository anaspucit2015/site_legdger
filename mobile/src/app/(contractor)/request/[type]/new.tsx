import { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { WorkDoneRequestForm, type WorkDoneFormValues } from '@/components/forms/work-done-request-form';
import { DemandRequestForm, type DemandFormValues } from '@/components/forms/demand-request-form';
import { GrnForm, type GrnFormValues } from '@/components/forms/grn-form';
import { useCreateWorkDoneRequestMutation } from '@/api/workDoneRequestsApi';
import { useCreateDemandRequestMutation } from '@/api/demandRequestsApi';
import { useCreateGoodsReceiptMutation } from '@/api/goodsReceiptsApi';
import { useAppDispatch } from '@/store/hooks';
import { enqueue } from '@/store/offlineQueueSlice';
import { useNetworkStatus } from '@/hooks/use-network-status';

export default function NewRequestScreen() {
  const { type } = useLocalSearchParams<{ type: string }>();

  if (type === 'work-done') return <NewWorkDone />;
  if (type === 'demand') return <NewDemand />;
  if (type === 'grn') return <NewGrn />;
  return (
    <View style={styles.center}>
      <Text>Unknown request type.</Text>
    </View>
  );
}

function NewWorkDone() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { isOffline } = useNetworkStatus();
  const [createRequest, { isLoading }] = useCreateWorkDoneRequestMutation();

  const handleSubmit = useCallback(
    async (values: WorkDoneFormValues) => {
      const { pendingPhotos, ...body } = values;
      if (isOffline) {
        dispatch(enqueue({
          requestType: 'work-done',
          payload: body,
          pendingPhotos,
          uploadedPhotoUrls: body.photoUrls,
        }));
        router.back();
        Alert.alert('Queued', 'You’re offline — this Work Done Request will submit automatically once you’re back online.');
        return;
      }
      try {
        await createRequest(body).unwrap();
        router.back();
        Alert.alert('Submitted', 'Your Work Done Request has been sent for approval.');
      } catch {
        Alert.alert('Could not submit', 'Please check your connection and try again.');
      }
    },
    [createRequest, router, dispatch, isOffline],
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 220 }}>
        <WorkDoneRequestForm mode="create" submitting={isLoading} submitLabel="Submit Work Done Request" onSubmit={handleSubmit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function NewDemand() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { isOffline } = useNetworkStatus();
  const [createRequest, { isLoading }] = useCreateDemandRequestMutation();

  const handleSubmit = useCallback(
    async (values: DemandFormValues) => {
      if (isOffline) {
        dispatch(enqueue({ requestType: 'demand', payload: values, pendingPhotos: [], uploadedPhotoUrls: [] }));
        router.back();
        Alert.alert('Queued', 'You’re offline — this Demand Request will submit automatically once you’re back online.');
        return;
      }
      try {
        await createRequest(values).unwrap();
        router.back();
        Alert.alert('Submitted', 'Your Demand Request has been sent for approval.');
      } catch {
        Alert.alert('Could not submit', 'Please check your connection and try again.');
      }
    },
    [createRequest, router, dispatch, isOffline],
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 220 }}>
        <DemandRequestForm mode="create" submitting={isLoading} submitLabel="Submit Demand Request" onSubmit={handleSubmit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function NewGrn() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { isOffline } = useNetworkStatus();
  const [createRequest, { isLoading }] = useCreateGoodsReceiptMutation();

  const handleSubmit = useCallback(
    async (values: GrnFormValues) => {
      const { pendingPhotos, ...body } = values;
      if (isOffline) {
        dispatch(enqueue({
          requestType: 'grn',
          payload: body,
          pendingPhotos,
          uploadedPhotoUrls: body.photoUrls,
        }));
        router.back();
        Alert.alert('Queued', 'You’re offline — this GRN will submit automatically once you’re back online.');
        return;
      }
      try {
        await createRequest(body).unwrap();
        router.back();
        Alert.alert('Submitted', 'Your GRN has been sent for approval.');
      } catch {
        Alert.alert('Could not submit', 'Please check your connection and try again.');
      }
    },
    [createRequest, router, dispatch, isOffline],
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 220 }}>
        <GrnForm mode="create" submitting={isLoading} submitLabel="Submit GRN" onSubmit={handleSubmit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
