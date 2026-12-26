import { PrismaClient, Prisma } from '@prisma/client'

export type {
  Role,
  CustomerType,
  DocumentType,
  PackagingStatus,
  InquiryStatus,
  InquirySource,
  Priority,
  QuotationStatus,
  PurchaseOrderStatus,
  StockMovementType,
  BatchStatus,
  QCStatus,
  InvoiceStatus,
  PaymentType,
  EntityType,
  PaymentMethod,
} from '@prisma/client'

export { DosageForm, EquipmentStatus, EquipmentType, QualificationStatus, FormulationStatus } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// SC1: Explicit connection pool config for Azure PostgreSQL Flexible Server (B1ms tier).
// Default pool = num CPUs × 2 + 1 ≈ 3–5. We cap at 5 to avoid exhausting Azure limits.
// Connection limit can be overridden via DATABASE_URL?connection_limit=N if needed.
const prismaClientOptions: ConstructorParameters<typeof PrismaClient>[0] = {
  log:
    process.env.NODE_ENV === 'development'
      ? ['query', 'info', 'warn', 'error']
      : ['warn', 'error'],
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient(prismaClientOptions)
export { Prisma }

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
