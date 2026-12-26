"use client";

import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, ChevronsUpDown, Loader2, Package, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useRawMaterials, useCreateRawMaterial } from "@/lib/queries/raw-materials";
import { cn } from "@/lib/utils";
import type { RawMaterial } from "@/types/raw-material";

const UNITS = ["kg", "g", "mg", "L", "mL", "pcs", "strips", "boxes", "bottles", "sachets"] as const;

const quickSchema = z.object({
  name: z.string().min(1, "Material name is required").max(200),
  unit: z.enum(UNITS, { required_error: "Unit is required" }),
  category: z.string().max(100).optional(),
});
type QuickValues = z.infer<typeof quickSchema>;

function QuickCreateModal({
  open, initialName, onClose, onCreated,
}: {
  open: boolean;
  initialName: string;
  onClose: () => void;
  onCreated: (material: RawMaterial) => void;
}) {
  const mutation = useCreateRawMaterial();
  const { register, handleSubmit, reset, control, formState: { errors, isSubmitting } } = useForm<QuickValues>({
    resolver: zodResolver(quickSchema) as Resolver<QuickValues>,
    defaultValues: { name: initialName, unit: "kg", category: "" },
  });

  async function onSubmit(data: QuickValues) {
    const material = await mutation.mutateAsync({
      name: data.name,
      unit: data.unit,
      category: data.category || undefined,
    });
    reset();
    onCreated(material as RawMaterial);
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { reset(); onClose(); } }}>
      <DialogContent style={{ width: "min(440px, 95vw)", maxWidth: "min(440px, 95vw)" }}>
        <DialogHeader>
          <DialogTitle>Quick-add Raw Material</DialogTitle>
          <p className="text-small text-[var(--color-foreground-subtle)]">
            Add the essentials now — fill in full details later from Raw Materials.
          </p>
        </DialogHeader>
        <form id="qc-material-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="qm-name" className="text-small font-medium">
              Material name <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
            </Label>
            <Input id="qm-name" {...register("name")} autoFocus className="text-small" />
            {errors.name && <p className="text-caption text-[var(--color-danger)]">{errors.name.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label className="text-small font-medium">
                Unit <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
              </Label>
              <select
                {...register("unit")}
                className="h-9 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-small focus:outline-none focus:ring-2 focus:ring-[var(--color-ring)]"
              >
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
              {errors.unit && <p className="text-caption text-[var(--color-danger)]">{errors.unit.message}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="qm-category" className="text-small font-medium">Category</Label>
              <Input id="qm-category" {...register("category")} placeholder="e.g. Excipient" className="text-small" />
            </div>
          </div>
        </form>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => { reset(); onClose(); }} disabled={isSubmitting || mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="qc-material-form" disabled={isSubmitting || mutation.isPending}>
            {(isSubmitting || mutation.isPending) && <Loader2 size={14} className="animate-spin" />}
            Create & Select
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface RawMaterialPickerProps {
  value: string;
  onChange: (materialId: string, material: RawMaterial | null) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function RawMaterialPicker({
  value, onChange, placeholder = "Pick raw material…", disabled,
}: RawMaterialPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [quickCreate, setQuickCreate] = useState(false);

  const { data } = useRawMaterials({ search: search || undefined, limit: 30, isActive: "true" });
  const materials = data?.data ?? [];

  const selected = materials.find((m) => m.id === value);
  const [selectedLabel, setSelectedLabel] = useState("");

  function select(m: RawMaterial) {
    onChange(m.id, m);
    setSelectedLabel(m.name);
    setOpen(false);
    setSearch("");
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
            disabled={disabled}
            className="h-8 w-full justify-between text-small font-normal px-2"
          >
            {value ? (
              <span className="flex items-center gap-1.5 truncate">
                <Package size={12} className="shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
                <span className="truncate">{selected?.name ?? selectedLabel}</span>
                {selected?.code && (
                  <span className="font-mono text-caption text-[var(--color-foreground-subtle)]">{selected.code}</span>
                )}
              </span>
            ) : (
              <span className="text-[var(--color-foreground-subtle)]">{placeholder}</span>
            )}
            <ChevronsUpDown size={12} className="shrink-0 text-[var(--color-foreground-subtle)]" aria-hidden="true" />
          </Button>
        </PopoverTrigger>

        <PopoverContent className="w-[320px] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput
              placeholder="Search materials…"
              value={search}
              onValueChange={setSearch}
            />
            <CommandList>
              <CommandEmpty className="py-4 text-center text-small text-[var(--color-foreground-subtle)]">
                {search ? `No materials found for "${search}".` : "Type to search materials."}
              </CommandEmpty>
              {materials.length > 0 && (
                <CommandGroup>
                  {materials.map((m) => (
                    <CommandItem
                      key={m.id}
                      value={m.id}
                      onSelect={() => {
                        if (m.id === value) { onChange("", null); setSelectedLabel(""); setOpen(false); }
                        else { select(m); }
                      }}
                      className="gap-2"
                    >
                      <Check
                        size={12}
                        className={cn(value === m.id ? "opacity-100" : "opacity-0")}
                        aria-hidden="true"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-small font-medium truncate">{m.name}</p>
                        <div className="flex items-center gap-2 text-caption text-[var(--color-foreground-subtle)]">
                          <span className="font-mono">{m.code}</span>
                          {m.category && <span>· {m.category}</span>}
                          <span>· {m.currentStock} {m.unit}</span>
                        </div>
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
                    {search ? `Create "${search}"` : "Create new material"}
                  </span>
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      <QuickCreateModal
        open={quickCreate}
        initialName={search}
        onClose={() => setQuickCreate(false)}
        onCreated={(material) => {
          setQuickCreate(false);
          select(material);
        }}
      />
    </>
  );
}
