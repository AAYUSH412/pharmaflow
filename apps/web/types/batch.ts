export type BatchStatus =
  | "PLANNED"
  | "IN_PROGRESS"
  | "QC_PENDING"
  | "QC_APPROVED"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

export type QCStatus = "PENDING" | "IN_PROGRESS" | "PASSED" | "FAILED";

export interface BatchIngredient {
  id: string;
  batchId: string;
  rawMaterialId: string;
  rawMaterial: { id: string; name: string; code: string; unit: string };
  plannedQty: number;
  actualQty: number | null;
  unit: string;
  lotNumber: string | null;
  createdAt: string;
}

export interface BatchRecord {
  id: string;
  batchNumber: string;
  formulationId: string;
  formulation: {
    id: string;
    name: string;
    code: string;
    category?: string | null;
    totalWeight?: number | null;
    ingredients?: Array<{
      id: string;
      rawMaterialId: string;
      quantity: number;
      unit: string;
      percentage: number | null;
      rawMaterial: { id: string; name: string; code: string; unit: string; currentStock: number };
    }>;
  };
  status: BatchStatus;
  qcStatus: QCStatus;
  plannedQty: number;
  actualQty: number | null;
  startDate: string;
  endDate: string | null;
  qcNotes: string | null;
  producedBy: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  notes: string | null;
  equipmentId: string | null;
  equipment?: { id: string; name: string; code: string } | null;
  ingredients?: BatchIngredient[];
  _count?: {
    ingredients: number;
    documents: number;
    packagingApprovals: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface BatchListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  formulationId?: string;
}

export const BATCH_VALID_TRANSITIONS: Record<BatchStatus, BatchStatus[]> = {
  PLANNED:     ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["QC_PENDING", "CANCELLED"],
  QC_PENDING:  ["IN_PROGRESS", "QC_APPROVED", "CANCELLED"],
  QC_APPROVED: ["COMPLETED", "IN_PROGRESS"],
  COMPLETED:   [],
  REJECTED:    [],
  CANCELLED:   [],
};
