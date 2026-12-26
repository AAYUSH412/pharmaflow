"use client";

import { useState } from "react";
import { useFieldArray, useWatch, useForm, type Control, type FieldErrors, type UseFormSetValue, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Info, Loader2, Package, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useHotkeys } from "@/hooks/useHotkeys";
import { formatINR } from "@/lib/format";
import { useProducts, useCreateProduct } from "@/lib/queries/products";
import { GST_RATES, type InvoiceFormValues } from "@/schemas/invoice";
import { INQUIRY_UNITS } from "@/schemas/inquiry";
import type { Product } from "@/types/product";

const productQuickSchema = z.object({
  name: z.string().min(1, "Product name is required").max(200),
  code: z.string().max(50).optional(),
  unit: z.string().min(1, "Unit is required"),
});
type ProductQuickValues = z.infer<typeof productQuickSchema>;

function ProductQuickCreateModal({
  open, initialName, onClose, onCreated,
}: {
  open: boolean; initialName: string;
  onClose: () => void; onCreated: (product: Product) => void;
}) {
  const mutation = useCreateProduct();
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ProductQuickValues>({
    resolver: zodResolver(productQuickSchema) as Resolver<ProductQuickValues>,
    defaultValues: { name: initialName, code: "", unit: "pcs" },
  });
  async function onSubmit(data: ProductQuickValues) {
    const product = await mutation.mutateAsync({ name: data.name, code: data.code || undefined, unit: data.unit });
    reset();
    onCreated(product as Product);
  }
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { reset(); onClose(); } }}>
      <DialogContent style={{ width: "min(420px, 95vw)", maxWidth: "min(420px, 95vw)" }}>
        <DialogHeader>
          <DialogTitle>Quick-add Product</DialogTitle>
          <p className="text-small text-[var(--color-foreground-subtle)]">Add essentials now — fill details later from Products.</p>
        </DialogHeader>
        <form id="qc-product-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="qp-name" className="text-small font-medium">Name <span className="text-[var(--color-danger)]">*</span></Label>
            <Input id="qp-name" {...register("name")} autoFocus className="text-small" />
            {errors.name && <p className="text-caption text-[var(--color-danger)]">{errors.name.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="qp-code" className="text-small font-medium">Code</Label>
              <Input id="qp-code" {...register("code")} placeholder="Auto-generated" className="text-small font-mono" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="qp-unit" className="text-small font-medium">Unit <span className="text-[var(--color-danger)]">*</span></Label>
              <select {...register("unit")} className="h-9 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-small focus:outline-none focus:ring-2 focus:ring-[var(--color-ring)]">
                {INQUIRY_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>
        </form>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => { reset(); onClose(); }} disabled={isSubmitting || mutation.isPending}>Cancel</Button>
          <Button type="submit" form="qc-product-form" disabled={isSubmitting || mutation.isPending}>
            {(isSubmitting || mutation.isPending) && <Loader2 size={14} className="animate-spin" />}
            Create & Select
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface InvoiceLineItemsArrayProps {
  control: Control<InvoiceFormValues>;
  register: (name: string) => object;
  errors: FieldErrors<InvoiceFormValues>;
  setValue: UseFormSetValue<InvoiceFormValues>;
}

function ProductPicker({ idx, setValue }: { idx: number; setValue: UseFormSetValue<InvoiceFormValues> }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [quickCreate, setQuickCreate] = useState(false);
  const { data } = useProducts({ search: search || undefined, limit: 15, isActive: "true" });
  const products = data?.data ?? [];

  function selectProduct(p: Product) {
    setValue(`items.${idx}.productId`, p.id, { shouldValidate: false });
    setValue(`items.${idx}.productName`, p.name, { shouldValidate: true });
    setValue(`items.${idx}.hsnCode`, p.hsnCode ?? "", { shouldValidate: false });
    const unit = (p.unit && INQUIRY_UNITS.includes(p.unit as typeof INQUIRY_UNITS[number]))
      ? p.unit as typeof INQUIRY_UNITS[number]
      : "pcs";
    setValue(`items.${idx}.unit`, unit, { shouldValidate: false, shouldDirty: true });
    if (p.sellingPrice) {
      setValue(`items.${idx}.unitPrice`, p.sellingPrice, { shouldValidate: false, shouldDirty: true });
    }
    setValue(`items.${idx}.gstRate`, p.defaultGstRate ?? 18, { shouldValidate: false, shouldDirty: true });
    setOpen(false);
    setSearch("");
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="mb-1 flex items-center gap-1 rounded px-1 py-0.5 text-caption text-[var(--color-foreground-subtle)] hover:bg-[var(--color-surface-muted)] transition-colors"
          >
            <Package size={10} aria-hidden="true" />
            <span>Pick product…</span>
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput placeholder="Search products…" value={search} onValueChange={setSearch} />
            <CommandList>
              <CommandEmpty className="py-3 text-center text-small text-[var(--color-foreground-subtle)]">
                {search ? `No products found for "${search}".` : "Type to search products."}
              </CommandEmpty>
              {products.length > 0 && (
                <CommandGroup>
                  {products.map((p) => (
                    <CommandItem key={p.id} value={p.id} onSelect={() => selectProduct(p)}>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-small font-medium">{p.name}</span>
                        <span className="text-caption text-[var(--color-foreground-subtle)]">{p.code} · {p.unit}</span>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              <CommandGroup>
                <CommandItem
                  value="__create__"
                  onSelect={() => { setOpen(false); setQuickCreate(true); }}
                  className="gap-2 text-[var(--color-primary)] data-[selected]:text-[var(--color-primary)]"
                >
                  <Plus size={12} aria-hidden="true" />
                  <span className="text-small">{search ? `Create "${search}"` : "Create new product"}</span>
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <ProductQuickCreateModal
        open={quickCreate}
        initialName={search}
        onClose={() => setQuickCreate(false)}
        onCreated={(product) => { setQuickCreate(false); selectProduct(product); }}
      />
    </>
  );
}

function HSNPopover({ idx, register }: { idx: number; register: (name: string) => object }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="shrink-0 rounded p-0.5 text-[var(--color-foreground-subtle)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] transition-colors"
          aria-label="Edit HSN code"
        >
          <Info size={13} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-3 space-y-2" align="start">
        <p className="text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">HSN Code</p>
        <Input
          placeholder="21069099"
          {...(register(`items.${idx}.hsnCode`) as object)}
          className="text-small h-8 font-mono"
        />
      </PopoverContent>
    </Popover>
  );
}

function r(n: number) { return Math.round(n * 100) / 100; }

export function InvoiceLineItemsArray({ control, register, errors, setValue }: InvoiceLineItemsArrayProps) {
  const { fields, append, remove } = useFieldArray({ control, name: "items" });

  function addRow() {
    append({ productName: "", productId: "", hsnCode: "", quantity: 0, unit: "pcs", unitPrice: 0, gstRate: 18 });
  }

  useHotkeys("mod+enter", addRow, { ignoreInputs: false });

  const itemsError = errors.items?.message ?? errors.items?.root?.message;
  const watchedItems = useWatch({ control, name: "items" });

  return (
    <div className="space-y-3">
      {itemsError && (
        <p className="text-caption text-[var(--color-danger)]" role="alert">{itemsError}</p>
      )}

      <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
        <table className="w-full min-w-[700px]">
          <thead>
            <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
              <th className="px-3 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">
                Product / Description *
              </th>
              <th className="px-3 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)] w-[100px]">
                Qty *
              </th>
              <th className="px-3 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)] w-[90px]">
                Unit
              </th>
              <th className="px-3 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)] w-[120px]">
                Unit Price *
              </th>
              <th className="px-3 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)] w-[80px]">
                GST %
              </th>
              <th className="px-3 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)] w-[120px]">
                Amount
              </th>
              <th className="w-9" />
            </tr>
          </thead>
          <tbody>
            {fields.map((field, idx) => {
              const rowErrors = errors.items?.[idx];
              const watched = watchedItems?.[idx];
              const amount = r((Number(watched?.quantity) || 0) * (Number(watched?.unitPrice) || 0));

              return (
                <tr
                  key={field.id}
                  className="border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-surface-muted)/40] transition-colors"
                >
                  {/* Product + picker + HSN popover */}
                  <td className="px-3 py-2">
                    <ProductPicker idx={idx} setValue={setValue} />
                    <div className="flex items-center gap-1.5">
                      <Input
                        placeholder="Joint Care Tablet"
                        {...(register(`items.${idx}.productName`) as object)}
                        aria-invalid={!!rowErrors?.productName}
                        className="text-small h-8 min-w-0"
                      />
                      <HSNPopover idx={idx} register={register} />
                    </div>
                    {rowErrors?.productName && (
                      <p className="mt-0.5 text-caption text-[var(--color-danger)]">{rowErrors.productName.message}</p>
                    )}
                  </td>

                  {/* Qty */}
                  <td className="px-3 py-2">
                    <Controller
                      name={`items.${idx}.quantity`}
                      control={control}
                      render={({ field: f }) => (
                        <Input
                          type="number" inputMode="numeric" placeholder="0" min={0} step="any"
                          value={f.value === 0 ? "" : (f.value ?? "")}
                          onChange={(e) => f.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                          aria-invalid={!!rowErrors?.quantity}
                          className="text-small h-8 text-right font-mono w-full"
                        />
                      )}
                    />
                    {rowErrors?.quantity && (
                      <p className="mt-0.5 text-caption text-[var(--color-danger)]">{rowErrors.quantity.message as string}</p>
                    )}
                  </td>

                  {/* Unit */}
                  <td className="px-3 py-2">
                    <Controller
                      name={`items.${idx}.unit`}
                      control={control}
                      render={({ field: f }) => (
                        <Select value={f.value} onValueChange={f.onChange}>
                          <SelectTrigger className="h-8 text-small"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {INQUIRY_UNITS.map((u) => (
                              <SelectItem key={u} value={u} className="text-small">{u}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </td>

                  {/* Unit Price */}
                  <td className="px-3 py-2">
                    <Controller
                      name={`items.${idx}.unitPrice`}
                      control={control}
                      render={({ field: f }) => (
                        <Input
                          type="number" inputMode="decimal" step="0.01" placeholder="0.00" min={0}
                          value={f.value === 0 ? "" : (f.value ?? "")}
                          onChange={(e) => f.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                          aria-invalid={!!rowErrors?.unitPrice}
                          className="text-small h-8 text-right font-mono"
                        />
                      )}
                    />
                    {rowErrors?.unitPrice && (
                      <p className="mt-0.5 text-caption text-[var(--color-danger)]">{rowErrors.unitPrice.message as string}</p>
                    )}
                  </td>

                  {/* GST Rate */}
                  <td className="px-3 py-2">
                    <Controller
                      name={`items.${idx}.gstRate`}
                      control={control}
                      render={({ field: f }) => (
                        <Select value={String(f.value ?? 18)} onValueChange={(v) => f.onChange(Number(v))}>
                          <SelectTrigger className="h-8 text-small"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {GST_RATES.map((rate) => (
                              <SelectItem key={rate} value={String(rate)} className="text-small">{rate}%</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </td>

                  {/* Amount */}
                  <td className="px-3 py-2 text-right">
                    <span className="font-mono text-small text-[var(--color-foreground)]">
                      {amount > 0 ? formatINR(amount) : "—"}
                    </span>
                  </td>

                  {/* Remove */}
                  <td className="px-2 py-2">
                    <Button
                      type="button" variant="ghost" size="sm"
                      className="h-8 w-8 p-0 text-[var(--color-foreground-subtle)] hover:text-[var(--color-danger)]"
                      onClick={() => fields.length > 1 && remove(idx)}
                      disabled={fields.length === 1}
                      aria-label={`Remove row ${idx + 1}`}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-3">
        <Button type="button" variant="outline" size="sm" onClick={addRow}>
          <Plus size={13} /> Add Line Item
        </Button>
        <span className="text-caption text-[var(--color-foreground-subtle)]">
          or <kbd className="rounded border border-[var(--color-border)] px-1 font-mono text-micro">⌘ Enter</kbd>
        </span>
      </div>
    </div>
  );
}
