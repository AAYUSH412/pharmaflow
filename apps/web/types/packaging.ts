export type PackagingStatus =
  | "DRAFT"
  | "ARTWORK_SUBMITTED"
  | "UNDER_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "FINAL_APPROVED";

export const PACKAGING_STATUS_TRANSITIONS: Record<PackagingStatus, PackagingStatus[]> = {
  DRAFT:             ["ARTWORK_SUBMITTED"],
  ARTWORK_SUBMITTED: ["UNDER_REVIEW", "DRAFT"],
  UNDER_REVIEW:      ["APPROVED", "REJECTED"],
  APPROVED:          ["FINAL_APPROVED"],
  REJECTED:          ["ARTWORK_SUBMITTED"],
  FINAL_APPROVED:    [],
};

export interface PackagingFile {
  id: string;
  packagingApprovalId: string;
  fileName: string;
  fileUrl: string;
  fileSize?: number | null;
  mimeType?: string | null;
  version: string;
  notes?: string | null;
  uploadedBy?: string | null;
  uploader?: { id: string; firstName: string; lastName: string } | null;
  deletedAt?: string | null;
  deletedBy?: string | null;
  createdAt: string;
}

export interface PackagingApproval {
  id: string;
  batchId: string;
  batch: {
    id: string;
    batchNumber: string;
    formulation: { id: string; name: string; code: string };
  };
  status: PackagingStatus;
  version?: string | null;
  notes?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  rejectedReason?: string | null;
  files?: PackagingFile[];
  _count?: { files: number };
  createdAt: string;
  updatedAt: string;
}

export interface PackagingListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  batchId?: string;
}
