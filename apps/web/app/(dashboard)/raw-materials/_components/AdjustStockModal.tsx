"use client";

import { useEffect } from "react";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAdjustStock } from "@/lib/queries/raw-materials";
import { adjustStockSchema, STOCK_MOVEMENT_LABELS, type AdjustStockFormValues } from "@/schemas/raw-material";
import { isInboundMovement } from "@/types/raw-material";
import { cn } from "@/lib/utils";

const IN_TYPES = ["IN_PURCHASE", "IN_RETURN", "IN_ADJUSTMENT"] as const;
const OUT_TYPES = ["OUT_PRODUCTION", "OUT_SALES", "OUT_DAMAGE", "OUT_ADJUSTMENT"] as const;

interface AdjustStockModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  materialId: string;
  materialName: string;
  currentStock: number;
  unit: string;
}

export function AdjustStockModal({
  open, onOpenChange, materialId, materialName, currentStock, unit,
}: AdjustStockModalProps) {
  const adjustMutation = useAdjustStock(materialId);

  const {
    register, handleSubmit, control, watch, reset, formState: { errors },
  } = useForm<AdjustStockFormValues>({
    resolver: zodResolver(adjustStockSchema) as Resolver<AdjustStockFormValues>,
    defaultValues: {
      quantity: 0,
      type: "IN_PURCHASE",
      unit: unit,
      reference: "",
      notes: "",
    },
  });

  // Reset form when modal opens
  useEffect(() => {
    if (open) reset({ quantity: 0, type: "IN_PURCHASE", unit, reference: "", notes: "" });
  }, [open, unit, reset]);

  const watchedType = watch("type");
  const watchedQty = Number(watch("quantity")) || 0;
  const isOut = watchedType ? !isInboundMovement(watchedType) : false;
  const wouldGoNegative = isOut && watchedQty > currentStock;
  const newStock = isOut
    ? currentStock - watchedQty
    : currentStock + watchedQty;

  async function onSubmit(data: AdjustStockFormValues) {
    await adjustMutation.mutateAsync({
      quantity: data.quantity,
      type: data.type,
      unit: data.unit || unit,
      reference: data.reference || undefined,
      notes: data.notes || undefined,
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-h2">Adjust Stock</DialogTitle>
          <DialogDescription className="text-small text-[var(--color-foreground-muted)]">
            <span className="font-medium text-[var(--color-foreground)]">{materialName}</span>
            {" — "}Current stock:{" "}
            <span className="font-mono font-medium">{currentStock} {unit}</span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {/* Movement type */}
          <div className="flex flex-col gap-1.5">
            <Label className="text-small font-medium">
              Movement type <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
            </Label>
            <Controller
              name="type"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className={cn(
                    "border-2",
                    field.value && isInboundMovement(field.value)
                      ? "border-[var(--color-success)] text-[var(--color-success-foreground)]"
                      : "border-[var(--color-danger)] text-[var(--color-danger-foreground)]",
                  )}>
                    <SelectValue placeholder="Select type…" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel className="text-caption text-[var(--color-success-foreground)]">
                        ↓ Inbound (increases stock)
                      </SelectLabel>
                      {IN_TYPES.map((t) => (
                        <SelectItem key={t} value={t} className="text-small">
                          {STOCK_MOVEMENT_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                    <SelectGroup>
                      <SelectLabel className="text-caption text-[var(--color-danger-foreground)]">
                        ↑ Outbound (decreases stock)
                      </SelectLabel>
                      {OUT_TYPES.map((t) => (
                        <SelectItem key={t} value={t} className="text-small">
                          {STOCK_MOVEMENT_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              )}
            />
            {errors.type && (
              <p className="text-caption text-[var(--color-danger)]">{errors.type.message}</p>
            )}
          </div>

          {/* Quantity + unit */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="quantity" className="text-small font-medium">
                Quantity <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
              </Label>
              <Controller
                name="quantity"
                control={control}
                render={({ field }) => (
                  <Input
                    id="quantity"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min={0}
                    placeholder="0"
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                    className={cn(
                      "font-mono",
                      wouldGoNegative && "border-[var(--color-danger)]",
                    )}
                    aria-invalid={!!errors.quantity || wouldGoNegative}
                    autoFocus
                  />
                )}
              />
              {errors.quantity && (
                <p className="text-caption text-[var(--color-danger)]">
                  {errors.quantity.message as string}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="unit" className="text-small font-medium">Unit</Label>
              <Input
                id="unit"
                placeholder={unit}
                {...register("unit")}
                className="font-mono text-small"
              />
            </div>
          </div>

          {/* Preview new stock */}
          {watchedQty > 0 && (
            <div className={cn(
              "rounded-lg px-4 py-3 flex items-center justify-between",
              wouldGoNegative
                ? "bg-[var(--color-danger-tint)]"
                : "bg-[var(--color-surface-muted)]",
            )}>
              <span className="text-small text-[var(--color-foreground-muted)]">New stock after adjustment</span>
              <span className={cn(
                "font-mono text-small font-semibold",
                wouldGoNegative
                  ? "text-[var(--color-danger)]"
                  : isOut
                    ? "text-[var(--color-warning-foreground)]"
                    : "text-[var(--color-success-foreground)]",
              )}>
                {newStock.toFixed(2)} {unit}
              </span>
            </div>
          )}

          {wouldGoNegative && (
            <div className="flex items-center gap-2 text-caption text-[var(--color-danger)]">
              <AlertTriangle size={12} aria-hidden="true" />
              Insufficient stock — cannot deduct {watchedQty} {unit} from {currentStock} {unit}.
            </div>
          )}

          {/* Reference */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reference" className="text-small font-medium">
              Reference
            </Label>
            <Input
              id="reference"
              placeholder="PO/26-27/00001 or batch number…"
              {...register("reference")}
              className="text-small font-mono"
            />
          </div>

          {/* Notes */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="notes" className="text-small font-medium">Notes</Label>
            <Textarea
              id="notes"
              rows={2}
              placeholder="Reason for adjustment…"
              {...register("notes")}
              className="resize-none text-small"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={adjustMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={adjustMutation.isPending || wouldGoNegative}
              variant={isOut ? "destructive" : "default"}
            >
              {adjustMutation.isPending && (
                <Loader2 size={13} className="animate-spin" aria-hidden="true" />
              )}
              {isOut ? "Deduct Stock" : "Add Stock"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
