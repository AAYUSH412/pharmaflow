"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { useCustomer, useUpdateCustomer } from "@/lib/queries/customers";
import { CustomerForm } from "../../_components/CustomerForm";
import type { CustomerFormValues } from "@/schemas/customer";

export default function EditCustomerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { data: customer, isLoading, isError, refetch } = useCustomer(id);
  const updateMutation = useUpdateCustomer(id);

  async function handleSubmit(data: CustomerFormValues) {
    await updateMutation.mutateAsync(data);
    router.push(`/customers/${id}`);
  }

  if (isLoading) return <DetailSkeleton sections={2} />;

  if (isError || !customer) {
    return (
      <ErrorState
        description="Could not load customer details."
        retry={refetch}
        action={{ label: "Back to customers", onClick: () => router.push("/customers") }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Customer"
        description={`Editing ${customer.name}`}
        breadcrumb={[
          { label: "Customers", href: "/customers" },
          { label: customer.name, href: `/customers/${id}` },
          { label: "Edit" },
        ]}
      />

      <CustomerForm
        mode="edit"
        defaultValues={customer}
        onSubmit={handleSubmit}
        isSubmitting={updateMutation.isPending}
      />
    </div>
  );
}
