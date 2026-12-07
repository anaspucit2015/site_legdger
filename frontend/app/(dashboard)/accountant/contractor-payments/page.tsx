import { Suspense } from 'react';
import { ContractorPaymentsPage } from '@/components/contractor-payments-page';

export default function AccountantContractorPaymentsPage() {
  return (
    <Suspense>
      <ContractorPaymentsPage />
    </Suspense>
  );
}
