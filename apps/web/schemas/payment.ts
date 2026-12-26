import { z } from "zod";

export const paymentFormSchema = z.object({
  type: z.enum(["RECEIPT", "PAYMENT"]),
  entityId: z.string().min(1, "Select a customer or supplier"),
  paymentDate: z.string().min(1, "Payment date is required"),
  paymentMethod: z.string().optional(),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
  allocations: z.record(z.string(), z.string()).default({}),
});

export type PaymentFormValues = z.infer<typeof paymentFormSchema>;
