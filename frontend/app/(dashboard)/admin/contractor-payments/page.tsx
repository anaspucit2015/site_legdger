import { Suspense } from 'react';
import { ContractorPaymentsPage } from '@/components/contractor-payments-page';

export default function AdminContractorPaymentsPage() {
  return (
    <Suspense>
      <ContractorPaymentsPage />
    </Suspense>
  );
}
