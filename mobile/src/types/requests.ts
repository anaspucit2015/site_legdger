export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export type SiteRef = { id: string; name: string };
export type UserRef = { id: string; name: string; role: string };
export type ContractorRef = { id: string; name: string };
export type VendorRef = { id: string; name: string };

export type WorkDoneRequestChange = {
  id: string;
  field: string;
  oldValue: string;
  newValue: string;
  changedById: string;
  changedAt: string;
};

export type WorkDoneRequest = {
  id: string;
  siteId: string;
  contractorId: string;
  createdById: string;
  description: string;
  quantity: string;
  unit: string;
  rate: string;
  amount: string;
  approvedQuantity: string | null;
  approvedRate: string | null;
  approvedAmount: string | null;
  photoUrls: string[];
  inspectionNotes: string | null;
  inspectionPhotoUrls: string[];
  status: RequestStatus;
  selfApproved: boolean;
  reviewedById: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  site: SiteRef;
  contractor: ContractorRef;
  createdBy: UserRef;
  reviewedBy: UserRef | null;
  changes: WorkDoneRequestChange[];
};

export type LineItem = { item: string; quantity: string; unit: string };
export type LineItemRow = LineItem & { id: string };

export type DemandRequest = {
  id: string;
  siteId: string;
  createdById: string;
  vendorId: string | null;
  notes: string | null;
  status: RequestStatus;
  reviewedById: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  site: SiteRef;
  vendor: VendorRef | null;
  createdBy: UserRef;
  reviewedBy: UserRef | null;
  lineItems: LineItemRow[];
};

export type GoodsReceipt = {
  id: string;
  siteId: string;
  createdById: string;
  demandRequestId: string | null;
  photoUrls: string[];
  notes: string | null;
  status: RequestStatus;
  reviewedById: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  site: SiteRef;
  demandRequest: { id: string; status: RequestStatus } | null;
  createdBy: UserRef;
  reviewedBy: UserRef | null;
  lineItems: LineItemRow[];
};

export type MySiteAssignment = { id: string; site: SiteRef };
