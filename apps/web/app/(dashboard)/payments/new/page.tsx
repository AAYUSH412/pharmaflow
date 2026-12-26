"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDownLeft, ArrowUpRight, Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormSection } from "@/components/shared/FormSection";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCustomers } from "@/lib/queries/customers";
import { useSuppliers } from "@/lib/queries/suppliers";
import { useCustomerPayments, useSupplierPayments, useCreateBatchPayment } from "@/lib/queries/payments";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PaymentMethod } from "@/types/payment";
import { PAYMENT_METHOD_LABELS } from "@/types/payment";
import { InvoiceAllocationTable, POAllocationTable } from "../_components/AllocationTable";
import { paymentFormSchema, type PaymentFormValues } from "@/schemas/payment";
import { applyApiErrors } from "@/lib/form-errors";

type PaymentFormType = "RECEIPT" | "PAYMENT";

const PAYMENT_METHODS = Object.entries(PAYMENT_METHOD_LABELS) as [PaymentMethod, string][];

// ── Searchable entity combobox ────────────────────────────────────────────────

interface EntityComboboxProps {
  value: string;
  onChange: (id: string) => void;
  isSupplier: boolean;
}

function EntityCombobox({ value, onChange, isSupplier }: EntityComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const { data: customersData } = useCustomers({ search: search || undefined, limit: 20, isActive: "true" });
  const { data: suppliersData } = useSuppliers({ search: search || undefined, limit: 20, isActive: "true" });

  const list = isSupplier
    ? (suppliersData?.data ?? [])
    : (customersData?.data ?? []);

  const selectedName = list.find((e) => e.id === value)?.name;

  const label = isSupplier ? "supplier" : "customer";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "flex w-full items-center justify-between rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-small shadow-sm transition-colors",
            "hover:bg-[var(--color-surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]",
            !value && "text-[var(--color-foreground-subtle)]",
          )}
        >
          <span className="truncate">{selectedName ?? `Select ${label}…`}</span>
          <ChevronsUpDown size={14} className="ml-2 shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={`Search ${label}s…`}
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            <CommandEmpty className="py-3 text-center text-small text-[var(--color-foreground-subtle)]">
              {search ? `No ${label}s found for "${search}".` : `Type to search ${label}s.`}
            </CommandEmpty>
            {list.length > 0 && (
              <CommandGroup>
                {list.map((e) => (
                  <CommandItem
                    key={e.id}
                    value={e.id}
                    onSelect={() => {
                      onChange(e.id);
                      setSearch("");
                      setOpen(false);
                    }}
                  >
                    <Check
                      size={13}
                      className={cn("mr-2 shrink-0", value === e.id ? "opacity-100" : "opacity-0")}
                      aria-hidden="true"
                    />
                    <span className="text-small">{e.name}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function Field({
  label, tooltip, children, htmlFor, error,
}: { label: string; tooltip?: string; children: React.ReactNode; htmlFor?: string; error?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <Label htmlFor={htmlFor} className="text-small font-medium">{label}</Label>
        {tooltip && <InfoTooltip text={tooltip} />}
      </div>
      {children}
      {error && <p className="text-caption text-[var(--color-danger)]" role="alert">{error}</p>}
    </div>
  );
}

function todayISO() { return new Date().toISOString().split("T")[0]; }

export default function NewPaymentPage() {
  const router = useRouter();
  const batchMutation = useCreateBatchPayment();
  const [isRedirecting, setIsRedirecting] = useState(false);

  const {
    register, handleSubmit, control, watch, setValue, setError,
    formState: { errors, isSubmitting },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema) as Resolver<PaymentFormValues>,
    defaultValues: {
      type: "RECEIPT",
      entityId: "",
      paymentDate: todayISO(),
      paymentMethod: "",
      referenceNumber: "",
      notes: "",
      allocations: {},
    },
  });

  const paymentType = watch("type");
  const entityId = watch("entityId");
  const allocationsMap = watch("allocations") ?? {};


  // ── Outstanding data ─────────────────────────────────────────────────────────
  const { data: customerData, isLoading: loadingCustomer } = useCustomerPayments(
    paymentType === "RECEIPT" && entityId ? entityId : "",
  );
  const { data: supplierData, isLoading: loadingSupplier } = useSupplierPayments(
    paymentType === "PAYMENT" && entityId ? entityId : "",
  );

  const unpaidInvoices = customerData?.unpaidInvoices ?? [];
  const unpaidPOs = supplierData?.unpaidPOs ?? [];
  const summary = paymentType === "RECEIPT" ? customerData?.summary : supplierData?.summary;
  const isLoadingOutstanding = paymentType === "RECEIPT" ? loadingCustomer : loadingSupplier;

  // ── Computed totals ──────────────────────────────────────────────────────────
  const allocations = useMemo(() => {
    return Object.entries(allocationsMap)
      .map(([id, v]) => ({ id, amount: Number(v) || 0 }))
      .filter((a) => a.amount > 0);
  }, [allocationsMap]);

  const totalAllocated = allocations.reduce((s, a) => s + a.amount, 0);

  const hasOverAmount = useMemo(() => {
    if (paymentType === "RECEIPT") {
      return unpaidInvoices.some((inv) => (Number(allocationsMap[inv.id]) || 0) > inv.outstanding + 0.001);
    }
    return unpaidPOs.some((po) => (Number(allocationsMap[po.id]) || 0) > po.outstanding + 0.001);
  }, [allocationsMap, unpaidInvoices, unpaidPOs, paymentType]);

  // ── Reset allocations when entity/type changes ───────────────────────────────
  function handleEntityChange(id: string) {
    setValue("entityId", id, { shouldValidate: true });
    setValue("allocations", {});
  }

  function handleTypeChange(t: PaymentFormType) {
    setValue("type", t, { shouldValidate: true });
    setValue("entityId", "");
    setValue("allocations", {});
  }

  // ── Submit: atomic batch POST ────────────────────────────────────────────────
  async function onSubmit(data: PaymentFormValues) {
    const active = Object.entries(data.allocations)
      .map(([id, v]) => ({ id, amount: Number(v) || 0 }))
      .filter((a) => a.amount > 0);

    if (active.length === 0) {
      toast.error("Enter at least one payment amount.");
      return;
    }

    const over = data.type === "RECEIPT"
      ? unpaidInvoices.some((inv) => (Number(data.allocations[inv.id]) || 0) > inv.outstanding + 0.001)
      : unpaidPOs.some((po) => (Number(data.allocations[po.id]) || 0) > po.outstanding + 0.001);

    if (over) {
      toast.error("One or more amounts exceed the outstanding balance.");
      return;
    }

    const toastId = toast.loading(`Recording ${active.length} payment${active.length > 1 ? "s" : ""}…`);

    try {
      const entityType = (data.type === "RECEIPT" ? "CUSTOMER" : "SUPPLIER") as "CUSTOMER" | "SUPPLIER";

      await batchMutation.mutateAsync({
        type: data.type,
        entityType,
        entityId: data.entityId,
        paymentDate: new Date(data.paymentDate).toISOString(),
        paymentMethod: data.paymentMethod || undefined,
        referenceNumber: data.referenceNumber || undefined,
        notes: data.notes || undefined,
        allocations: active.map((a) => ({
          amount: a.amount,
          invoiceId: data.type === "RECEIPT" ? a.id : undefined,
          purchaseOrderId: data.type === "PAYMENT" ? a.id : undefined,
        })),
      });

      toast.success(
        `${active.length} payment${active.length > 1 ? "s" : ""} recorded (${formatINR(totalAllocated)})`,
        { id: toastId },
      );
      setIsRedirecting(true);
      router.push("/payments");
    } catch (err) {
      toast.dismiss(toastId);
      applyApiErrors(err, setError);
    }
  }

  const isSupplier = paymentType === "PAYMENT";

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6 pb-24">
      <PageHeader
        title="Record Payment"
        description="Record a customer receipt or supplier payment against outstanding balances."
        breadcrumb={[
          { label: "Payments", href: "/payments" },
          { label: "Record Payment" },
        ]}
      />

      {/* ── Type Toggle ─────────────────────────────────────────────────────── */}
      <div className="flex rounded-xl border border-[var(--color-border)] overflow-hidden w-fit">
        <button
          type="button"
          onClick={() => handleTypeChange("RECEIPT")}
          className={cn(
            "flex items-center gap-2 px-5 py-2.5 text-small font-medium transition-colors",
            paymentType === "RECEIPT"
              ? "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]"
              : "bg-[var(--color-surface)] text-[var(--color-foreground-muted)] hover:bg-[var(--color-surface-muted)]",
          )}
        >
          <ArrowDownLeft size={14} aria-hidden="true" />
          Customer Receipt
        </button>
        <button
          type="button"
          onClick={() => handleTypeChange("PAYMENT")}
          className={cn(
            "flex items-center gap-2 px-5 py-2.5 text-small font-medium transition-colors border-l border-[var(--color-border)]",
            paymentType === "PAYMENT"
              ? "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]"
              : "bg-[var(--color-surface)] text-[var(--color-foreground-muted)] hover:bg-[var(--color-surface-muted)]",
          )}
        >
          <ArrowUpRight size={14} aria-hidden="true" />
          Supplier Payment
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* ── Left: Payment Details ──────────────────────────────────────────── */}
        <div className="space-y-5">
          <FormSection title="Payment Details">
            <div className="space-y-4">
              <Field label={isSupplier ? "Supplier" : "Customer"} htmlFor="entity" error={errors.entityId?.message}>
                <Controller
                  name="entityId"
                  control={control}
                  render={({ field }) => (
                    <EntityCombobox
                      value={field.value}
                      onChange={(id) => { field.onChange(id); handleEntityChange(id); }}
                      isSupplier={isSupplier}
                    />
                  )}
                />
              </Field>

              <Field label="Payment date" htmlFor="paymentDate" error={errors.paymentDate?.message}>
                <Input
                  id="paymentDate"
                  type="date"
                  {...register("paymentDate")}
                  aria-invalid={!!errors.paymentDate}
                />
              </Field>

              <Field
                label="Payment method"
                htmlFor="paymentMethod"
                tooltip="How the payment was made"
              >
                <Controller
                  name="paymentMethod"
                  control={control}
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="paymentMethod">
                        <SelectValue placeholder="Select method…" />
                      </SelectTrigger>
                      <SelectContent>
                        {PAYMENT_METHODS.map(([value, label]) => (
                          <SelectItem key={value} value={value} className="text-small">{label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field
                label="Reference number"
                htmlFor="referenceNumber"
                tooltip="UTR number, cheque number, transaction ID, etc."
              >
                <Input
                  id="referenceNumber"
                  placeholder="TXN123456 / CHQ001"
                  {...register("referenceNumber")}
                  className="font-mono text-small"
                />
              </Field>

              <Field label="Notes" htmlFor="notes">
                <Textarea
                  id="notes"
                  rows={3}
                  placeholder="Any additional notes…"
                  {...register("notes")}
                  className="resize-none text-small"
                />
              </Field>
            </div>
          </FormSection>

          {/* Outstanding summary card */}
          {entityId && summary && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] divide-y divide-[var(--color-border)]">
              <div className="px-4 py-3">
                <p className="text-small font-semibold">Outstanding Summary</p>
              </div>
              <div className="px-4 py-4 space-y-2">
                {paymentType === "RECEIPT" && "totalInvoiced" in summary && (
                  <>
                    <div className="flex justify-between text-small">
                      <span className="text-[var(--color-foreground-muted)]">Total invoiced</span>
                      <span className="font-mono">{formatINR(summary.totalInvoiced)}</span>
                    </div>
                    <div className="flex justify-between text-small">
                      <span className="text-[var(--color-foreground-muted)]">Total paid</span>
                      <span className="font-mono text-[var(--color-success-foreground)]">
                        {formatINR(summary.totalPaid)}
                      </span>
                    </div>
                    <div className="flex justify-between text-small border-t border-[var(--color-border)] pt-2">
                      <span className="font-medium">Outstanding</span>
                      <span className="font-mono font-semibold text-[var(--color-danger)]">
                        {formatINR(summary.totalOutstanding)}
                      </span>
                    </div>
                  </>
                )}
                {paymentType === "PAYMENT" && "totalOrdered" in summary && (
                  <>
                    <div className="flex justify-between text-small">
                      <span className="text-[var(--color-foreground-muted)]">Total ordered</span>
                      <span className="font-mono">{formatINR(summary.totalOrdered)}</span>
                    </div>
                    <div className="flex justify-between text-small">
                      <span className="text-[var(--color-foreground-muted)]">Total paid</span>
                      <span className="font-mono text-[var(--color-success-foreground)]">
                        {formatINR(summary.totalPaid)}
                      </span>
                    </div>
                    <div className="flex justify-between text-small border-t border-[var(--color-border)] pt-2">
                      <span className="font-medium">Outstanding</span>
                      <span className="font-mono font-semibold text-[var(--color-danger)]">
                        {formatINR(summary.totalOutstanding)}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── Right: Invoice/PO Allocation Table ────────────────────────────── */}
        <div className="lg:col-span-2 space-y-4">
          <div>
            <h3 className="text-h3 mb-1">
              {isSupplier ? "Purchase Orders" : "Outstanding Invoices"}
            </h3>
            <p className="text-caption text-[var(--color-foreground-subtle)]">
              {entityId
                ? isLoadingOutstanding
                  ? "Loading…"
                  : `Enter the amount you are paying against each ${isSupplier ? "purchase order" : "invoice"}.`
                : `Select a ${isSupplier ? "supplier" : "customer"} to load outstanding ${isSupplier ? "purchase orders" : "invoices"}.`}
            </p>
          </div>

          {isLoadingOutstanding && (
            <div className="flex items-center gap-2 py-8 justify-center text-small text-[var(--color-foreground-subtle)]">
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              Loading outstanding balances…
            </div>
          )}

          {!isLoadingOutstanding && paymentType === "RECEIPT" && (
            <InvoiceAllocationTable
              invoices={unpaidInvoices}
              amounts={allocationsMap}
              onAmountChange={(id, v) => setValue("allocations", { ...allocationsMap, [id]: v })}
            />
          )}

          {!isLoadingOutstanding && paymentType === "PAYMENT" && (
            <POAllocationTable
              pos={unpaidPOs}
              amounts={allocationsMap}
              onAmountChange={(id, v) => setValue("allocations", { ...allocationsMap, [id]: v })}
            />
          )}
        </div>
      </div>

      {/* ── Sticky submit bar ──────────────────────────────────────────────── */}
      <div
        className="fixed bottom-0 right-0 z-10 flex items-center justify-between gap-4 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4"
        style={{ left: "var(--sidebar-width, 240px)" }}
      >
        <div className="flex items-center gap-6">
          <div>
            <p className="text-caption text-[var(--color-foreground-subtle)]">
              {allocations.length} allocation{allocations.length !== 1 ? "s" : ""}
            </p>
            <p className="font-mono text-h3 font-semibold text-[var(--color-foreground)]">
              {formatINR(totalAllocated)}
            </p>
          </div>
          {totalAllocated > 0 && (
            <p className="text-caption text-[var(--color-foreground-subtle)]">
              {allocations.length === 1
                ? `Payment for 1 ${isSupplier ? "PO" : "invoice"}`
                : `Split across ${allocations.length} ${isSupplier ? "POs" : "invoices"}`}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" type="button" onClick={() => router.back()} disabled={isSubmitting || batchMutation.isPending || isRedirecting}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || batchMutation.isPending || isRedirecting || allocations.length === 0 || hasOverAmount}
          >
            {(isSubmitting || batchMutation.isPending || isRedirecting) && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            Record {allocations.length > 1 ? `${allocations.length} Payments` : "Payment"}
          </Button>
        </div>
      </div>
    </form>
  );
}
