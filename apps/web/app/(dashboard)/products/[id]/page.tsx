"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Package, Pencil, Trash2 } from "lucide-react";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useConfirm } from "@/hooks/useConfirm";
import { formatDate, formatINR } from "@/lib/format";
import { useDeleteProduct, useProduct } from "@/lib/queries/products";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/product";

const DOSAGE_LABELS: Record<string, string> = {
  TABLET: "Tablet", CAPSULE: "Capsule", SOFTGEL: "Softgel", SYRUP: "Syrup",
  DROPS: "Drops", POWDER: "Powder", EFFERVESCENT: "Effervescent",
  GUMMY: "Gummy", PROTEIN_SUPPLEMENT: "Protein Supplement", OTHER: "Other",
};

function DetailField({ label, value, mono }: { label: string; value?: string | number | boolean | null; mono?: boolean }) {
  if (value == null || value === "") return null;
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-caption text-[var(--color-foreground-subtle)] uppercase tracking-wide">{label}</dt>
      <dd className={cn("text-small text-[var(--color-foreground)]", mono && "font-mono")}>
        {typeof value === "boolean" ? (value ? "Yes" : "No") : String(value)}
      </dd>
    </div>
  );
}

function ActiveBadge({ isActive }: { isActive: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium",
      isActive ? "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]"
               : "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]")}>
      <span className={cn("h-1.5 w-1.5 rounded-full", isActive ? "bg-[var(--color-success)]" : "bg-[var(--color-neutral)]")} aria-hidden="true" />
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

function UsageStat({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4 text-center">
      <p className="font-mono text-display font-semibold tabular-nums text-[var(--color-foreground)]">{count}</p>
      <p className="text-caption text-[var(--color-foreground-muted)]">{label}</p>
    </div>
  );
}

function ProductDetail({ product }: { product: Product }) {
  return (
    <div className="space-y-6">
      {/* Usage stats */}
      {product._count && (
        <div className="grid grid-cols-3 gap-4">
          <UsageStat label="Inquiry Items" count={product._count.inquiryItems} />
          <UsageStat label="Quotation Items" count={product._count.quotationItems} />
          <UsageStat label="Invoice Items" count={product._count.invoiceItems} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Basic */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
          <h3 className="text-h3 font-semibold">Basic Info</h3>
          <dl className="grid grid-cols-1 gap-3">
            <DetailField label="Code" value={product.code} mono />
            <DetailField label="Brand name" value={product.brandName} />
            <DetailField label="Therapeutic category" value={product.therapeuticCategory} />
            <DetailField label="Dosage form" value={product.dosageForm ? DOSAGE_LABELS[product.dosageForm] : null} />
            <DetailField label="Description" value={product.description} />
          </dl>
        </div>

        {/* Commercial */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
          <h3 className="text-h3 font-semibold">Commercial</h3>
          <dl className="grid grid-cols-1 gap-3">
            <DetailField label="Selling price" value={product.sellingPrice > 0 ? formatINR(product.sellingPrice) : null} />
            <DetailField label="GST rate" value={`${product.defaultGstRate}%`} />
            <DetailField label="HSN code" value={product.hsnCode} mono />
            <DetailField label="Unit" value={product.unit} />
            <DetailField label="Pack size" value={product.packSize} />
          </dl>
        </div>

        {/* Quality */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
          <h3 className="text-h3 font-semibold">Quality & Compliance</h3>
          <dl className="grid grid-cols-1 gap-3">
            <DetailField label="Shelf life" value={product.shelfLife != null ? `${product.shelfLife} months` : null} />
            <DetailField label="FSSAI approval no." value={product.fssaiApprovalNo} mono />
            <DetailField label="Storage conditions" value={product.storageConditions} />
            <DetailField label="COA required" value={product.coaRequired} />
            {product.msdsUrl && (
              <div className="flex flex-col gap-0.5">
                <dt className="text-caption text-[var(--color-foreground-subtle)] uppercase tracking-wide">MSDS</dt>
                <dd>
                  <a href={product.msdsUrl} target="_blank" rel="noopener noreferrer" className="text-small text-[var(--color-primary)] hover:underline">
                    View MSDS
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Stock & Linked */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4">
          <h3 className="text-h3 font-semibold">Stock & Links</h3>
          <dl className="grid grid-cols-1 gap-3">
            <DetailField label="Min stock level" value={product.minStockLevel} />
            <DetailField label="Max stock level" value={product.maxStockLevel} />
            {product.formulation && <DetailField label="Linked formulation" value={`${product.formulation.name} (${product.formulation.code})`} />}
            {product.customer && <DetailField label="Customer-specific for" value={product.customer.name} />}
          </dl>
        </div>

        {/* Meta */}
        <div className="md:col-span-2 flex items-center gap-4 text-caption text-[var(--color-foreground-subtle)]">
          <span>Created {formatDate(product.createdAt)}</span>
          <span>·</span>
          <span>Updated {formatDate(product.updatedAt)}</span>
        </div>
      </div>
    </div>
  );
}

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeleteProduct();
  const { data: product, isLoading, isError, refetch } = useProduct(id);

  async function handleDelete() {
    if (!product) return;
    const ok = await confirm({ title: "Deactivate Product", message: `"${product.name}" will be deactivated. Existing records are preserved.`, confirmLabel: "Deactivate", variant: "destructive" });
    if (ok) deleteMutation.mutate(id, { onSuccess: () => router.push("/products") });
  }

  if (isLoading) return <DetailSkeleton sections={2} />;
  if (isError || !product) return <ErrorState description="Could not load product." retry={refetch} action={{ label: "Back to products", onClick: () => router.push("/products") }} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={product.name}
        breadcrumb={[{ label: "Products", href: "/products" }, { label: product.name }]}
        actions={
          <div className="flex items-center gap-3">
            <ActiveBadge isActive={product.isActive} />
            <RoleGate roles={["ADMIN", "PRODUCTION"]}>
              <Button variant="outline" size="sm" onClick={() => router.push(`/products/${id}/edit`)}>
                <Pencil size={14} aria-hidden="true" /> Edit
              </Button>
            </RoleGate>
            <RoleGate roles={["ADMIN"]}>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" aria-label="More actions"><MoreHorizontal size={14} /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="gap-2 text-small text-[var(--color-danger)] focus:text-[var(--color-danger)]" onClick={handleDelete}>
                    <Trash2 size={13} aria-hidden="true" /> Deactivate
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </RoleGate>
          </div>
        }
      />
      <ProductDetail product={product} />
    </div>
  );
}
