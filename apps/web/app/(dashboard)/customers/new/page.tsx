"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/PageHeader";
import { useCreateCustomer } from "@/lib/queries/customers";
import { CustomerForm } from "../_components/CustomerForm";
import type { CustomerFormValues } from "@/schemas/customer";

export default function NewCustomerPage() {
  const router = useRouter();
  const createMutation = useCreateCustomer();
  const [isRedirecting, setIsRedirecting] = useState(false);

  async function handleSubmit(data: CustomerFormValues) {
    const customer = await createMutation.mutateAsync(data);
    setIsRedirecting(true);
    router.push(`/customers/${customer.id}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Add Customer"
        description="Add a new customer to your sales directory."
        breadcrumb={[
          { label: "Customers", href: "/customers" },
          { label: "New Customer" },
        ]}
      />

      <CustomerForm
        mode="create"
        onSubmit={handleSubmit}
        isSubmitting={createMutation.isPending || isRedirecting}
      />
    </div>
  );
}
