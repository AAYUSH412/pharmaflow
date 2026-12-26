"use client";

import { useFieldArray, useWatch, type Control, type FieldErrors, Controller, type UseFormSetValue } from "react-hook-form";
import { Info, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useHotkeys } from "@/hooks/useHotkeys";
import { formatINR } from "@/lib/format";
import { GST_RATES, type POFormValues } from "@/schemas/purchase-order";
import { INQUIRY_UNITS } from "@/schemas/inquiry";
import type { RawMaterial } from "@/types/raw-material";
import { RawMaterialPicker } from "./RawMaterialPicker";

interface POLineItemsArrayProps {
  control: Control<POFormValues>;
  register: (name: string) => object;
  errors: FieldErrors<POFormValues>;
  setValue: UseFormSetValue<POFormValues>;
}

function r(n: number) { return Math.round(n * 100) / 100; }

function DetailsPopover({ idx, register }: { idx: number; register: (name: string) => object }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="shrink-0 rounded p-0.5 text-[var(--color-foreground-subtle)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] transition-colors"
          aria-label="Edit HSN and spec"
        >
          <Info size={13} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-52 p-3 space-y-3" align="start">
        <p className="text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">Item Details</p>
        <div className="space-y-1.5">
          <Label className="text-caption">HSN Code</Label>
          <Input
            placeholder="29054500"
            {...(register(`items.${idx}.hsnCode`) as object)}
            className="text-small h-8 font-mono"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-caption">Spec / Grade</Label>
          <Input
            placeholder="IP grade, USP…"
            {...(register(`items.${idx}.spec`) as object)}
            className="text-small h-8"
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function POLineItemsArray({ control, register, errors, setValue }: POLineItemsArrayProps) {
  const { fields, append, remove } = useFieldArray({ control, name: "items" });

  function addRow() {
    append({ rawMaterialId: "", productName: "", hsnCode: "", spec: "", make: "", quantity: 0, unit: "kg", unitPrice: 0, gstRate: 12 });
  }

  useHotkeys("mod+enter", addRow, { ignoreInputs: false });

  function handleMaterialSelect(idx: number, materialId: string, material: RawMaterial | null) {
    setValue(`items.${idx}.rawMaterialId`, materialId);
    if (material) {
      setValue(`items.${idx}.productName`, material.name);
      setValue(`items.${idx}.unit`, material.unit ?? "kg");
      if (material.hsnCode) setValue(`items.${idx}.hsnCode`, material.hsnCode);
      if (material.unitPrice != null) setValue(`items.${idx}.unitPrice`, material.unitPrice);
      if (material.defaultGstRate != null) setValue(`items.${idx}.gstRate`, material.defaultGstRate);
    }
  }

  const watchedItems = useWatch({ control, name: "items" });
  const itemsError = errors.items?.message ?? errors.items?.root?.message;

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
                Product / Material *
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
                  {/* Material + picker + details popover */}
                  <td className="px-3 py-2">
                    <Controller
                      name={`items.${idx}.rawMaterialId`}
                      control={control}
                      render={({ field: f }) => (
                        <RawMaterialPicker
                          value={f.value ?? ""}
                          onChange={(id, material) => handleMaterialSelect(idx, id, material)}
                        />
                      )}
                    />
                    <div className="flex items-center gap-1.5">
                      <Input
                        placeholder="Material name"
                        {...(register(`items.${idx}.productName`) as object)}
                        aria-invalid={!!rowErrors?.productName}
                        className="text-small h-8 min-w-0"
                      />
                      <DetailsPopover idx={idx} register={register} />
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
                        <Select value={String(f.value ?? 12)} onValueChange={(v) => f.onChange(Number(v))}>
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
