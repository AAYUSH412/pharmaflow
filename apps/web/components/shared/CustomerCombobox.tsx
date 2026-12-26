"use client";

import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, ChevronsUpDown, Loader2, Plus, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useCustomers, useCreateCustomer } from "@/lib/queries/customers";
import { INDIAN_STATES } from "@/lib/constants";
import { GSTIN_REGEX } from "@/components/shared/GSTINInput";
import { cn } from "@/lib/utils";
import type { Customer } from "@/types/customer";

// ─── Quick-create schema (minimal required fields only) ───────────────────────
const quickSchema = z.object({
  name: z.string().min(1, "Customer name is required").max(200),
  phone: z.string().max(20).optional(),
  state: z.string().optional(),
  gstin: z
    .union([z.string().regex(GSTIN_REGEX, "Invalid GSTIN format"), z.literal("")])
    .optional(),
});
type QuickValues = z.infer<typeof quickSchema>;

// ─── Quick-create modal ───────────────────────────────────────────────────────
function QuickCreateModal({
  open,
  initialName,
  onClose,
  onCreated,
}: {
  open: boolean;
  initialName: string;
  onClose: () => void;
  onCreated: (customer: Customer) => void;
}) {
  const mutation = useCreateCustomer();
  const { register, handleSubmit, control, reset, formState: { errors, isSubmitting } } = useForm<QuickValues>({
    resolver: zodResolver(quickSchema) as Resolver<QuickValues>,
    defaultValues: { name: initialName, phone: "", state: "", gstin: "" },
  });

  async function onSubmit(data: QuickValues) {
    const customer = await mutation.mutateAsync({
      name: data.name,
      phone: data.phone || undefined,
      state: (data.state as Customer["state"]) || undefined,
      gstin: data.gstin || undefined,
    });
    reset();
    onCreated(customer!);
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { reset(); onClose(); } }}>
      <DialogContent style={{ width: "min(460px, 95vw)", maxWidth: "min(460px, 95vw)" }}>
        <DialogHeader>
          <DialogTitle>Quick-add Customer</DialogTitle>
          <p className="text-small text-[var(--color-foreground-subtle)]">
            Fill in the essentials now — complete the profile later from Customers.
          </p>
        </DialogHeader>
        <form id="qc-customer-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="qc-name" className="text-small font-medium">
              Company / Customer name <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
            </Label>
            <Input id="qc-name" {...register("name")} autoFocus className="text-small" />
            {errors.name && <p className="text-caption text-[var(--color-danger)]">{errors.name.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="qc-phone" className="text-small font-medium">Phone</Label>
              <Input id="qc-phone" type="tel" {...register("phone")} className="text-small" placeholder="Optional" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-small font-medium">State</Label>
              <select
                {...register("state")}
                className="h-9 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-small focus:outline-none focus:ring-2 focus:ring-[var(--color-ring)]"
              >
                <option value="">— Select state —</option>
                {INDIAN_STATES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="qc-gstin" className="text-small font-medium">GSTIN</Label>
            <Input
              id="qc-gstin"
              {...register("gstin")}
              className="text-small font-mono"
              placeholder="22AAAAA0000A1Z5 (optional)"
              maxLength={15}
            />
            {errors.gstin && <p className="text-caption text-[var(--color-danger)]">{errors.gstin.message}</p>}
          </div>
        </form>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => { reset(); onClose(); }} disabled={isSubmitting || mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="qc-customer-form" disabled={isSubmitting || mutation.isPending}>
            {(isSubmitting || mutation.isPending) && <Loader2 size={14} className="animate-spin" />}
            Create & Select
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Combobox ────────────────────────────────────────────────────────────
interface CustomerComboboxProps {
  value: string;
  onChange: (id: string, customer: Customer | null) => void;
  error?: string;
  disabled?: boolean;
  placeholder?: string;
}

export function CustomerCombobox({
  value, onChange, error, disabled, placeholder = "Search customers…",
}: CustomerComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [quickCreate, setQuickCreate] = useState(false);

  const { data, isFetching } = useCustomers({
    search: search || undefined,
    limit: 10,
    isActive: "true",
  });
  const results = data?.data ?? [];

  // Keep selected customer label in view even when search changes
  const selectedInResults = results.find((c) => c.id === value);
  const [selectedLabel, setSelectedLabel] = useState<string>("");

  function select(customer: Customer) {
    onChange(customer.id, customer);
    setSelectedLabel(customer.name);
    setOpen(false);
    setSearch("");
  }

  function deselect() {
    onChange("", null);
    setSelectedLabel("");
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-invalid={!!error}
            disabled={disabled}
            className={cn(
              "w-full justify-between font-normal text-small h-9 px-3",
              error && "border-[var(--color-danger)]",
            )}
          >
            {value ? (
              <span className="flex items-center gap-1.5 truncate">
                <User size={12} className="shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
                <span className="truncate">{selectedInResults?.name ?? selectedLabel}</span>
              </span>
            ) : (
              <span className="text-[var(--color-foreground-subtle)]">{placeholder}</span>
            )}
            <ChevronsUpDown size={12} className="shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
          </Button>
        </PopoverTrigger>

        <PopoverContent className="w-[340px] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput
              placeholder="Type to search…"
              value={search}
              onValueChange={setSearch}
            />
            <CommandList>
              {isFetching && (
                <div className="flex items-center justify-center gap-2 py-4 text-caption text-[var(--color-foreground-subtle)]">
                  <Loader2 size={12} className="animate-spin" />
                  Searching…
                </div>
              )}
              {!isFetching && results.length === 0 && !search && (
                <CommandEmpty className="py-4 text-center text-small text-[var(--color-foreground-subtle)]">
                  Type to search customers.
                </CommandEmpty>
              )}
              {!isFetching && results.length === 0 && search && (
                <CommandEmpty className="py-4 text-center text-small text-[var(--color-foreground-subtle)]">
                  No customers found for &ldquo;{search}&rdquo;.
                </CommandEmpty>
              )}
              {results.length > 0 && (
                <CommandGroup>
                  {results.map((c) => (
                    <CommandItem
                      key={c.id}
                      value={c.id}
                      onSelect={() => {
                        if (c.id === value) { deselect(); setOpen(false); }
                        else { select(c); }
                      }}
                      className="gap-2"
                    >
                      <Check size={12} className={cn(value === c.id ? "opacity-100" : "opacity-0")} aria-hidden="true" />
                      <div className="flex-1 min-w-0">
                        <p className="text-small font-medium truncate">{c.name}</p>
                        {(c.gstin || c.phone) && (
                          <p className="text-caption text-[var(--color-foreground-subtle)] truncate">
                            {[c.gstin, c.phone].filter(Boolean).join(" · ")}
                          </p>
                        )}
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}

              {/* Quick-create option */}
              <CommandGroup>
                <CommandItem
                  value="__create__"
                  onSelect={() => { setOpen(false); setQuickCreate(true); }}
                  className="gap-2 text-[var(--color-primary)] data-[selected]:text-[var(--color-primary)]"
                >
                  <Plus size={12} aria-hidden="true" />
                  <span className="text-small">
                    {search ? `Create "${search}"` : "Create new customer"}
                  </span>
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {error && <p className="text-caption text-[var(--color-danger)]" role="alert">{error}</p>}

      <QuickCreateModal
        open={quickCreate}
        initialName={search}
        onClose={() => setQuickCreate(false)}
        onCreated={(customer) => {
          setQuickCreate(false);
          select(customer);
        }}
      />
    </>
  );
}
