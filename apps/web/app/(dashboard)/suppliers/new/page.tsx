"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { useCreateSupplier } from "@/lib/queries/suppliers";
import { SupplierForm } from "../_components/SupplierForm";
import type { SupplierFormValues } from "@/schemas/supplier";

function NewSupplierPage() {
  const router = useRouter();
  const createMutation = useCreateSupplier();
  const [isRedirecting, setIsRedirecting] = useState(false);

  async function handleSubmit(data: SupplierFormValues) {
    const supplier = await createMutation.mutateAsync(data);
    setIsRedirecting(true);
    router.push(`/suppliers/${supplier.id}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Add Supplier"
        description="Add a new supplier to your procurement directory."
        breadcrumb={[
          { label: "Suppliers", href: "/suppliers" },
          { label: "New Supplier" },
        ]}
      />

      <SupplierForm
        mode="create"
        onSubmit={handleSubmit}
        isSubmitting={createMutation.isPending || isRedirecting}
      />
    </div>
  );
}

export default function NewSupplierPageWrapper() {
  return (
    <RoleGate roles={["ADMIN", "PRODUCTION", "SALES"]} redirectOnDeny>
      <NewSupplierPage />
    </RoleGate>
  );
}
