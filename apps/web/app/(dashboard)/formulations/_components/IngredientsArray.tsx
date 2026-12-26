"use client";

import { useFieldArray, useWatch, type Control, type FieldErrors, Controller, type UseFormSetValue } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useHotkeys } from "@/hooks/useHotkeys";
import { INQUIRY_UNITS } from "@/schemas/inquiry";
import type { FormulationFormValues } from "@/schemas/formulation";
import { RawMaterialPicker } from "../../purchase-orders/_components/RawMaterialPicker";
import type { RawMaterial } from "@/types/raw-material";

interface IngredientsArrayProps {
  control: Control<FormulationFormValues>;
  register: (name: string) => object;
  errors: FieldErrors<FormulationFormValues>;
  setValue: UseFormSetValue<FormulationFormValues>;
}

export function IngredientsArray({ control, register, errors, setValue }: IngredientsArrayProps) {
  const { fields, append, remove } = useFieldArray({ control, name: "ingredients" });

  function addRow() {
    append({ rawMaterialId: "", quantity: 0, unit: "kg", percentage: undefined, notes: "" });
  }

  useHotkeys("mod+enter", addRow, { ignoreInputs: false });

  function handleMaterialSelect(idx: number, materialId: string, material: RawMaterial | null) {
    setValue(`ingredients.${idx}.rawMaterialId`, materialId);
    if (material) {
      setValue(`ingredients.${idx}.unit`, material.unit ?? "kg");
    }
  }

  const watchedItems = useWatch({ control, name: "ingredients" });
  const itemsError = errors.ingredients?.message ?? errors.ingredients?.root?.message;

  return (
    <div className="space-y-3">
      {itemsError && (
        <p className="text-caption text-[var(--color-danger)]" role="alert">{itemsError}</p>
      )}

      <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
        <table className="w-full min-w-[780px]">
          <thead>
            <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border)]">
              <th className="px-3 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)] w-[200px]">Raw Material *</th>
              <th className="px-3 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)] w-[100px]">Qty *</th>
              <th className="px-3 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)] w-[90px]">Unit *</th>
              <th className="px-3 py-2.5 text-right text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)] w-[90px]">
                % (opt.)
              </th>
              <th className="px-3 py-2.5 text-left text-caption font-semibold uppercase tracking-wide text-[var(--color-foreground-subtle)]">Notes</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {fields.map((field, idx) => {
              const rowErrors = errors.ingredients?.[idx];
              const watched = watchedItems?.[idx];
              const pct = Number(watched?.percentage) || 0;

              return (
                <tr
                  key={field.id}
                  className="border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-surface-muted)] transition-colors"
                >
                  {/* Raw Material Picker */}
                  <td className="px-3 py-2">
                    <Controller
                      name={`ingredients.${idx}.rawMaterialId`}
                      control={control}
                      render={({ field: f }) => (
                        <RawMaterialPicker
                          value={f.value ?? ""}
                          onChange={(id, material) => handleMaterialSelect(idx, id, material)}
                        />
                      )}
                    />
                    {rowErrors?.rawMaterialId && (
                      <p className="mt-0.5 text-caption text-[var(--color-danger)]">
                        {rowErrors.rawMaterialId.message}
                      </p>
                    )}
                  </td>

                  {/* Quantity */}
                  <td className="px-3 py-2">
                    <Controller
                      name={`ingredients.${idx}.quantity`}
                      control={control}
                      render={({ field: f }) => (
                        <Input
                          type="number" inputMode="decimal" step="any" min={0}
                          placeholder="500"
                          value={f.value ?? ""}
                          onChange={(e) => f.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                          aria-invalid={!!rowErrors?.quantity}
                          className="text-small h-8 text-right font-mono"
                        />
                      )}
                    />
                    {rowErrors?.quantity && (
                      <p className="mt-0.5 text-caption text-[var(--color-danger)]">
                        {rowErrors.quantity.message as string}
                      </p>
                    )}
                  </td>

                  {/* Unit */}
                  <td className="px-3 py-2">
                    <Controller
                      name={`ingredients.${idx}.unit`}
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

                  {/* Percentage */}
                  <td className="px-3 py-2">
                    <Controller
                      name={`ingredients.${idx}.percentage`}
                      control={control}
                      render={({ field: f }) => (
                        <Input
                          type="number" inputMode="decimal" step="0.01" min={0} max={100}
                          placeholder="—"
                          value={f.value ?? ""}
                          onChange={(e) => f.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                          className="text-small h-8 text-right font-mono"
                        />
                      )}
                    />
                    {pct > 0 && (
                      <p className="mt-0.5 text-caption text-[var(--color-foreground-subtle)] text-right">
                        {pct.toFixed(1)}%
                      </p>
                    )}
                  </td>

                  {/* Notes */}
                  <td className="px-3 py-2">
                    <Input
                      placeholder="IP grade, spec…"
                      {...(register(`ingredients.${idx}.notes`) as object)}
                      className="text-small h-8"
                    />
                  </td>

                  {/* Remove */}
                  <td className="px-2 py-2">
                    <Button
                      type="button" variant="ghost" size="sm"
                      className="h-8 w-8 p-0 text-[var(--color-foreground-subtle)] hover:text-[var(--color-danger)]"
                      onClick={() => fields.length > 1 && remove(idx)}
                      disabled={fields.length === 1}
                      aria-label={`Remove ingredient ${idx + 1}`}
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
          <Plus size={13} /> Add Ingredient
        </Button>
        <span className="text-caption text-[var(--color-foreground-subtle)]">
          or <kbd className="rounded border border-[var(--color-border)] px-1 font-mono text-micro">⌘ Enter</kbd>
        </span>
      </div>
    </div>
  );
}
