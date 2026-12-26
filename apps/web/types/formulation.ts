export type FormulationStatus = "DRAFT" | "APPROVED" | "RETIRED";

export interface FormulationIngredient {
  id: string;
  formulationId: string;
  rawMaterialId: string;
  rawMaterial: {
    id: string;
    name: string;
    code: string;
    unit: string;
  };
  quantity: number;
  unit: string;
  percentage: number | null;
  notes: string | null;
  createdAt: string;
}

export interface Formulation {
  id: string;
  name: string;
  code: string;
  category: string | null;
  description: string | null;
  status: FormulationStatus;
  version: number;
  totalWeight: number | null;
  yieldPercentage: number | null;
  minBatchSize: number | null;
  maxBatchSize: number | null;
  instructions: string | null;
  qualityCriteria: string | null;
  isActive: boolean;
  ingredients?: FormulationIngredient[];
  batchRecords?: Array<{
    id: string;
    batchNumber: string;
    status: string;
    plannedQty: number;
    actualQty: number | null;
    startDate: string | null;
    endDate: string | null;
  }>;
  _count?: {
    ingredients: number;
    batchRecords: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface FormulationListParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  status?: string;
}
