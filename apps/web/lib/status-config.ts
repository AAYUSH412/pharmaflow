export type StatusVariant = "success" | "warning" | "danger" | "info" | "neutral";

export interface StatusConfig {
  label: string;
  variant: StatusVariant;
}

export const INVOICE_STATUS: Record<string, StatusConfig> = {
  DRAFT: { label: "Draft", variant: "warning" },
  FINALIZED: { label: "Finalized", variant: "info" },
  PAID: { label: "Paid", variant: "success" },
  OVERDUE: { label: "Overdue", variant: "danger" },
  CANCELLED: { label: "Cancelled", variant: "neutral" },
};

export const QUOTATION_STATUS: Record<string, StatusConfig> = {
  DRAFT: { label: "Draft", variant: "warning" },
  SENT: { label: "Sent", variant: "info" },
  VIEWED: { label: "Viewed", variant: "info" },
  ACCEPTED: { label: "Accepted", variant: "success" },
  REJECTED: { label: "Rejected", variant: "danger" },
  EXPIRED: { label: "Expired", variant: "neutral" },
};

export const PO_STATUS: Record<string, StatusConfig> = {
  DRAFT: { label: "Draft", variant: "warning" },
  SENT: { label: "Sent", variant: "info" },
  CONFIRMED: { label: "Confirmed", variant: "success" },
  PARTIAL_DELIVERY: { label: "Partial", variant: "warning" },
  COMPLETED: { label: "Completed", variant: "success" },
  CANCELLED: { label: "Cancelled", variant: "neutral" },
};

export const BATCH_STATUS: Record<string, StatusConfig> = {
  PLANNED: { label: "Planned", variant: "info" },
  IN_PROGRESS: { label: "In Progress", variant: "warning" },
  QC_PENDING: { label: "QC Pending", variant: "warning" },
  QC_APPROVED: { label: "QC Approved", variant: "success" },
  COMPLETED: { label: "Completed", variant: "success" },
  QC_REJECTED: { label: "QC Rejected", variant: "danger" },
  CANCELLED: { label: "Cancelled", variant: "neutral" },
  REJECTED: { label: "Rejected", variant: "danger" },
};

export const PACKAGING_STATUS: Record<string, StatusConfig> = {
  DRAFT: { label: "Draft", variant: "warning" },
  ARTWORK_SUBMITTED: { label: "Submitted", variant: "info" },
  UNDER_REVIEW: { label: "Under Review", variant: "warning" },
  APPROVED: { label: "Approved", variant: "success" },
  FINAL_APPROVED: { label: "Final Approved", variant: "success" },
  REJECTED: { label: "Rejected", variant: "danger" },
};

export const INQUIRY_STATUS: Record<string, StatusConfig> = {
  NEW: { label: "New", variant: "info" },
  CONTACTED: { label: "Contacted", variant: "warning" },
  QUOTATION_SENT: { label: "Quoted", variant: "info" },
  NEGOTIATING: { label: "Negotiating", variant: "warning" },
  CONFIRMED: { label: "Confirmed", variant: "success" },
  CLOSED_WON: { label: "Won", variant: "success" },
  CLOSED_LOST: { label: "Lost", variant: "danger" },
};

export const PAYMENT_STATUS: Record<string, StatusConfig> = {
  PENDING: { label: "Pending", variant: "warning" },
  COMPLETED: { label: "Completed", variant: "success" },
  FAILED: { label: "Failed", variant: "danger" },
};

export const EQUIPMENT_STATUS: Record<string, StatusConfig> = {
  OPERATIONAL: { label: "Operational", variant: "success" },
  UNDER_MAINTENANCE: { label: "Maintenance", variant: "warning" },
  OUT_OF_SERVICE: { label: "Out of Service", variant: "danger" },
  DECOMMISSIONED: { label: "Decommissioned", variant: "neutral" },
};

export const FORMULATION_STATUS: Record<string, StatusConfig> = {
  DRAFT: { label: "Draft", variant: "warning" },
  APPROVED: { label: "Approved", variant: "success" },
  RETIRED: { label: "Retired", variant: "neutral" },
};
