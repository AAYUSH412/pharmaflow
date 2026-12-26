export type EquipmentType =
  | "TABLET_PRESS" | "CAPSULE_FILLING" | "COATING_MACHINE" | "GRANULATOR"
  | "BLENDER" | "SOFTGEL_MACHINE" | "LIQUID_FILLING" | "STRIP_PACKING"
  | "BLISTER_PACKING" | "ANALYTICAL_BALANCE" | "PH_METER" | "HPLC" | "OTHER";

export type EquipmentStatus =
  | "OPERATIONAL" | "UNDER_MAINTENANCE" | "OUT_OF_SERVICE" | "DECOMMISSIONED";

export type QualificationStatus =
  | "NOT_QUALIFIED" | "IQ_DONE" | "OQ_DONE" | "PQ_DONE" | "FULLY_QUALIFIED";

export interface Equipment {
  id: string;
  name: string;
  code: string;
  type: EquipmentType;
  capacity: number | null;
  unit: string | null;
  location: string | null;
  status: EquipmentStatus;
  qualificationStatus: QualificationStatus;
  lastCalibratedAt: string | null;
  nextCalibrationDue: string | null;
  lastMaintenanceAt: string | null;
  nextMaintenanceDue: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { batches: number };
}

export interface EquipmentListParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string;
  sortDir?: string;
  status?: string;
  type?: string;
  isActive?: string;
}

export interface BatchHistoryItem {
  id: string;
  batchNumber: string;
  status: string;
  plannedQty: number;
  actualQty: number | null;
  createdAt: string;
  formulation?: { id: string; name: string; code: string } | null;
}

export interface EquipmentPayload {
  name: string;
  code?: string;
  type: string;
  capacity?: number | null;
  unit?: string;
  location?: string;
  status?: string;
  qualificationStatus?: string;
  lastCalibratedAt?: string | null;
  nextCalibrationDue?: string | null;
  lastMaintenanceAt?: string | null;
  nextMaintenanceDue?: string | null;
  notes?: string;
  isActive?: boolean;
}
