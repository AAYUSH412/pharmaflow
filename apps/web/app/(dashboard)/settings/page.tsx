"use client";

import { useEffect } from "react";
import { useForm, FormProvider, type Resolver, type FieldErrors } from "react-hook-form";
import { useDirtyFormGuard } from "@/hooks/useDirtyFormGuard";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { DetailSkeleton } from "@/components/shared/skeletons/DetailSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleGate } from "@/components/shared/RoleGate";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useCompanySettings,
  useUpdateCompanySettings,
} from "@/lib/queries/company-settings";
import { useHasRole } from "@/hooks/useHasRole";
import {
  companySettingsSchema,
  type CompanySettingsFormValues,
} from "@/schemas/company-settings";
import type { CompanySettings } from "@/types/company-settings";
import { cn } from "@/lib/utils";
import { BankingTab } from "./_components/BankingTab";
import { CompanyInfoTab } from "./_components/CompanyInfoTab";
import { DocumentConfigTab } from "./_components/DocumentConfigTab";
import { FactoryAddressTab } from "./_components/FactoryAddressTab";
import { TaxComplianceTab } from "./_components/TaxComplianceTab";
import { TermsTab } from "./_components/TermsTab";

// ─── Which fields live in which tab ──────────────────────────────────────────
const TAB_FIELDS: Record<string, Array<keyof CompanySettingsFormValues>> = {
  company: ["name", "legalName", "tagline", "phone", "email", "website", "address", "addressLine2", "city", "state", "pincode", "workingHours"],
  tax: ["gstin", "stateCode", "fssaiNo", "pan", "tan"],
  factory: ["factoryAddress", "factoryAddressLine2", "factoryCity", "factoryState", "factoryPincode", "factoryPhone", "factoryEmail"],
  banking: ["bankName", "bankBranch", "bankAccount", "bankAccountName", "bankAccountType", "bankIfsc", "upiId"],
  documents: ["poPrefix", "invoicePrefix", "quotationPrefix", "batchPrefix", "defaultPaymentTerms", "defaultDeliveryTerms", "defaultJurisdiction", "authorizedSignatoryName", "authorizedSignatoryTitle"],
  terms: ["termsConditions", "poTermsConditions", "invoiceTermsConditions", "quotationTermsConditions"],
};

const TAB_LABELS: Record<string, string> = {
  company: "Company Info",
  tax: "Tax & Compliance",
  factory: "Factory Address",
  banking: "Banking",
  documents: "Documents",
  terms: "Terms & Conditions",
};

function tabsWithErrors(errors: FieldErrors<CompanySettingsFormValues>): string[] {
  const errorKeys = Object.keys(errors) as Array<keyof CompanySettingsFormValues>;
  return Object.entries(TAB_FIELDS)
    .filter(([, fields]) => fields.some((f) => errorKeys.includes(f)))
    .map(([tab]) => tab);
}

// ─── Map API response → form values ──────────────────────────────────────────
function toFormValues(s: CompanySettings): CompanySettingsFormValues {
  return {
    name: s.name ?? "",
    legalName: s.legalName ?? "",
    tagline: s.tagline ?? "",
    phone: s.phone ?? "",
    email: s.email ?? "",
    website: s.website ?? "",
    address: s.address ?? "",
    addressLine2: s.addressLine2 ?? "",
    city: s.city ?? "",
    state: (s.state as CompanySettingsFormValues["state"]) ?? "Gujarat",
    pincode: s.pincode ?? "",
    gstin: s.gstin ?? "",
    fssaiNo: s.fssaiNo ?? "",
    pan: s.pan ?? "",
    tan: s.tan ?? "",
    stateCode: s.stateCode ?? "24",
    factoryAddress: s.factoryAddress ?? "",
    factoryAddressLine2: s.factoryAddressLine2 ?? "",
    factoryCity: s.factoryCity ?? "",
    factoryState: (s.factoryState as CompanySettingsFormValues["factoryState"]) ?? null,
    factoryPincode: s.factoryPincode ?? "",
    factoryPhone: s.factoryPhone ?? "",
    factoryEmail: s.factoryEmail ?? "",
    bankName: s.bankName ?? "",
    bankBranch: s.bankBranch ?? "",
    bankAccount: s.bankAccount ?? "",
    bankAccountName: s.bankAccountName ?? "",
    bankAccountType: s.bankAccountType ?? "",
    bankIfsc: s.bankIfsc ?? "",
    upiId: s.upiId ?? "",
    poPrefix: s.poPrefix ?? "PO-",
    invoicePrefix: s.invoicePrefix ?? "INV-",
    quotationPrefix: s.quotationPrefix ?? "QT-",
    batchPrefix: s.batchPrefix ?? "B-",
    defaultPaymentTerms: s.defaultPaymentTerms ?? "",
    defaultDeliveryTerms: s.defaultDeliveryTerms ?? "",
    defaultJurisdiction: s.defaultJurisdiction ?? "",
    authorizedSignatoryName: s.authorizedSignatoryName ?? "",
    authorizedSignatoryTitle: s.authorizedSignatoryTitle ?? "",
    workingHours: s.workingHours ?? "",
    termsConditions: (s.termsConditions as CompanySettingsFormValues["termsConditions"]) ?? [],
    poTermsConditions: (s.poTermsConditions as CompanySettingsFormValues["poTermsConditions"]) ?? [],
    invoiceTermsConditions: (s.invoiceTermsConditions as CompanySettingsFormValues["invoiceTermsConditions"]) ?? [],
    quotationTermsConditions: (s.quotationTermsConditions as CompanySettingsFormValues["quotationTermsConditions"]) ?? [],
  };
}

// ─── Settings form (inner — needs query data) ─────────────────────────────────
function SettingsForm({ settings }: { settings: CompanySettings }) {
  const updateMutation = useUpdateCompanySettings();
  const isAdmin = useHasRole(["ADMIN"]);

  const form = useForm<CompanySettingsFormValues>({
    resolver: zodResolver(companySettingsSchema) as Resolver<CompanySettingsFormValues>,
    defaultValues: toFormValues(settings),
  });

  useDirtyFormGuard(form.formState.isDirty);

  // Re-sync if settings data changes (e.g. after logo upload invalidates query)
  useEffect(() => {
    form.reset(toFormValues(settings));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.id]);

  async function onSubmit(data: CompanySettingsFormValues) {
    await updateMutation.mutateAsync(data as Partial<CompanySettings>);
    form.reset(data);
  }

  function onInvalid(errors: FieldErrors<CompanySettingsFormValues>) {
    const badTabs = tabsWithErrors(errors);
    const tabNames = badTabs.map((t) => TAB_LABELS[t]).join(", ");
    toast.error(
      badTabs.length === 1
        ? `Fix the errors in the "${tabNames}" tab before saving.`
        : `Fix errors in these tabs before saving: ${tabNames}.`,
      { duration: 8000 },
    );
  }

  const { isDirty, errors } = form.formState;
  const errorTabs = tabsWithErrors(errors);

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} noValidate>
        <Tabs defaultValue="company">
          <TabsList className="flex-wrap">
            {Object.entries(TAB_LABELS).map(([value, label]) => (
              <TabsTrigger key={value} value={value} className="relative">
                {label}
                {errorTabs.includes(value) && (
                  <span
                    className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[var(--color-danger)]"
                    aria-label="Has errors"
                  />
                )}
              </TabsTrigger>
            ))}
          </TabsList>

          <fieldset disabled={!isAdmin} className="border-0 p-0 m-0 min-w-0">
            <div className="pb-24">
              <TabsContent value="company" className="mt-6">
                <CompanyInfoTab currentLogoUrl={settings.logoUrl} />
              </TabsContent>

              <TabsContent value="tax" className="mt-6">
                <TaxComplianceTab />
              </TabsContent>

              <TabsContent value="factory" className="mt-6">
                <FactoryAddressTab />
              </TabsContent>

              <TabsContent value="banking" className="mt-6">
                <BankingTab />
              </TabsContent>

              <TabsContent value="documents" className="mt-6">
                <DocumentConfigTab />
              </TabsContent>

              <TabsContent value="terms" className="mt-6">
                <TermsTab />
              </TabsContent>
            </div>
          </fieldset>
        </Tabs>

        {/* Sticky save bar */}
        <div
          className="fixed bottom-0 right-0 z-10 flex items-center justify-between gap-3 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4"
          style={{ left: "var(--sidebar-width, 240px)" }}
        >
          <p className="text-caption text-[var(--color-foreground-subtle)]">
            {errorTabs.length > 0 ? (
              <span className="text-[var(--color-danger)]">
                Fix errors in: {errorTabs.map((t) => TAB_LABELS[t]).join(", ")}
              </span>
            ) : isDirty ? (
              <span className="text-[var(--color-warning-foreground)]">You have unsaved changes</span>
            ) : (
              "All changes saved"
            )}
          </p>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => form.reset(toFormValues(settings))}
              disabled={!isDirty || updateMutation.isPending}
            >
              Discard
            </Button>

            <RoleGate roles={["ADMIN"]} fallback={
              <Button type="button" size="sm" disabled>
                Save Changes
              </Button>
            }>
              <Button type="submit" size="sm" disabled={!isDirty || updateMutation.isPending}>
                {updateMutation.isPending && (
                  <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                )}
                Save Changes
              </Button>
            </RoleGate>
          </div>
        </div>
      </form>
    </FormProvider>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { data: settings, isLoading, isError, refetch } = useCompanySettings();

  if (isLoading) return (
    <div className="space-y-6">
      <PageHeader title="Company Settings" description="Configure your company details, tax info, and document defaults." />
      <DetailSkeleton sections={3} />
    </div>
  );

  if (isError || !settings) {
    return (
      <div className="space-y-6">
        <PageHeader title="Company Settings" />
        <ErrorState
          description="Could not load company settings."
          retry={refetch}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company Settings"
        description="Configure your company identity, tax info, banking details, and document defaults."
        breadcrumb={[{ label: "Settings" }]}
      />

      <SettingsForm settings={settings} />
    </div>
  );
}
