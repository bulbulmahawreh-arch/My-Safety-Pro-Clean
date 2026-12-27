export type StockHealth = 'ok' | 'near_min' | 'low' | 'out_of_stock' | 'negative';

export interface ClinicItem {
  id: string;
  sku: string;
  nameAr: string;
  nameEn: string;
  category: string;
  unit: string;
  minQty: number;
  maxQty?: number;
  barcode?: string;
  trackBatches: boolean;
  isActive: boolean;
}

export interface ClinicBatch {
  id: string;
  itemId: string;
  batchNo: string;
  expiryDate: string;
  qtyOnHand: number;
}

export interface StockLedgerEntry {
  id: string;
  itemId: string;
  batchId?: string;
  type:
    | 'opening'
    | 'in'
    | 'out_dispense'
    | 'adjustment_plus'
    | 'adjustment_minus'
    | 'expired_writeoff';
  qtyDelta: number;
  referenceId?: string;
  note?: string;
  createdBy: string;
  createdAt: string;
}

export interface ClinicPatient {
  id: string;
  employeeCode?: string;
  fullName: string;
  department?: string;
  phone?: string;
  allergies?: string;
  chronicNotes?: string;
}

export interface ClinicVisit {
  id: string;
  patientId: string;
  patientName: string;
  visitDate: string;
  complaint: string;
  actionTaken: string;
  status: 'waiting' | 'in_progress' | 'follow_up' | 'closed';
  dispensedCount: number;
}

export interface RequisitionItem {
  itemId: string;
  itemName: string;
  currentQty: number;
  minQty: number;
  suggestedQty: number;
  reason: 'out_of_stock' | 'below_min' | 'expiring_soon';
}

export interface DispenseResult {
  itemName?: string;
  details?: { code?: string; [key: string]: unknown };
  ok: boolean;
  error?: string;
  message?: string;
  visitId?: string;
  itemId?: string;
  dispensedQty?: number;
  remainingQty?: number;
}

