export type InquiryStatus =
  | "NEW" | "CONTACTED" | "QUOTATION_SENT" | "NEGOTIATING"
  | "CONFIRMED" | "CLOSED_WON" | "CLOSED_LOST";

export type InquiryPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type InquirySource = "CALL" | "EMAIL" | "WEBSITE" | "REFERRAL" | "TRADE_SHOW" | "OTHER";

export type FollowUpType = "CALL" | "EMAIL" | "MEETING" | "STATUS_UPDATE";

export interface InquiryItem {
  id: string;
  inquiryId: string;
  productId: string | null;
  productName: string;
  quantity: number;
  unit: string;
  targetPrice: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FollowUp {
  id: string;
  inquiryId: string;
  date: string;
  type: FollowUpType | null;
  notes: string | null;
  completed: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InquiryCustomer {
  id: string;
  name: string;
  contactPerson: string | null;
  email: string | null;
  phone?: string | null;
}

export interface Inquiry {
  id: string;
  inquiryNumber: string;
  customerId: string;
  customer: InquiryCustomer;
  subject: string;
  description: string | null;
  status: InquiryStatus;
  priority: InquiryPriority;
  source: InquirySource;
  expectedDate: string | null;
  items?: InquiryItem[];
  followUps?: FollowUp[];
  _count?: { items: number; followUps: number };
  createdAt: string;
  updatedAt: string;
}

export interface InquiryListParams {
  page?: number;
  limit?: number;
  status?: string;
  customerId?: string;
  search?: string;
}

// Valid transitions map (mirrors backend)
export const VALID_TRANSITIONS: Record<InquiryStatus, InquiryStatus[]> = {
  NEW: ["CONTACTED", "QUOTATION_SENT", "NEGOTIATING", "CONFIRMED", "CLOSED_WON", "CLOSED_LOST"],
  CONTACTED: ["QUOTATION_SENT", "NEGOTIATING", "CONFIRMED", "CLOSED_WON", "CLOSED_LOST"],
  QUOTATION_SENT: ["NEGOTIATING", "CONFIRMED", "CLOSED_WON", "CLOSED_LOST"],
  NEGOTIATING: ["QUOTATION_SENT", "CONFIRMED", "CLOSED_WON", "CLOSED_LOST"],
  CONFIRMED: ["CLOSED_WON", "CLOSED_LOST"],
  CLOSED_WON: [],
  CLOSED_LOST: [],
};
