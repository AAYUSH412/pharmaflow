export interface RawMaterial {
  id: string;
  code: string;
  name: string;
  category: string | null;
  unit: string;
  currentStock: number;
  minStockLevel: number | null;
  maxStockLevel: number | null;
  unitPrice: number | null;
  hsnCode: string | null;
  defaultGstRate: number;
  supplierId: string | null;
  supplier: { id: string; name: string } | null;
  description: string | null;
  specifications: string | null;
  storageConditions: string | null;
  shelfLife: number | null;
  isActive: boolean;
  _count?: {
    stockMovements: number;
    purchaseOrderItems: number;
  };
  createdAt: string;
  updatedAt: string;
}

// Full detail — returned from GET /raw-materials/:id
export interface RawMaterialDetail extends RawMaterial {
  stockMovements: StockMovement[];
  purchaseOrderItems: Array<{
    id: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    receivedQty: number;
    purchaseOrder: {
      poNumber: string;
      orderDate: string;
      supplier: { name: string };
    };
  }>;
  formulationIngredients: Array<{
    id: string;
    quantity: number;
    unit: string;
    percentage: number | null;
    formulation: { id: string; name: string; code: string };
  }>;
  batchIngredients: Array<{
    id: string;
    plannedQty: number;
    actualQty: number | null;
    batch: { id: string; batchNumber: string; status: string };
  }>;
  supplierRateCards: Array<{
    id: string;
    unitPrice: number;
    validFrom: string;
    validTo: string | null;
  }>;
}

export interface StockMovement {
  id: string;
  rawMaterialId: string;
  type: StockMovementType;
  quantity: number;
  unit: string;
  reference: string | null;
  notes: string | null;
  createdAt: string;
}

export type StockMovementType =
  | "IN_PURCHASE"
  | "IN_RETURN"
  | "IN_ADJUSTMENT"
  | "OUT_PRODUCTION"
  | "OUT_SALES"
  | "OUT_DAMAGE"
  | "OUT_ADJUSTMENT";

export interface RawMaterialListParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  isActive?: string;
}

// Stock status helpers
export function stockStatus(
  m: Pick<RawMaterial, "currentStock" | "minStockLevel" | "maxStockLevel">,
): "low" | "ok" | "high" {
  if (m.minStockLevel != null && m.currentStock < m.minStockLevel) return "low";
  if (m.maxStockLevel != null && m.currentStock >= m.maxStockLevel * 0.9) return "high";
  return "ok";
}

export function stockPct(
  m: Pick<RawMaterial, "currentStock" | "maxStockLevel">,
): number | null {
  if (!m.maxStockLevel || m.maxStockLevel <= 0) return null;
  return Math.min((m.currentStock / m.maxStockLevel) * 100, 100);
}

export function isInboundMovement(type: StockMovementType): boolean {
  return type === "IN_PURCHASE" || type === "IN_RETURN" || type === "IN_ADJUSTMENT";
}
