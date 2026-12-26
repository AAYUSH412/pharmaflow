"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { type ColumnDef } from "@tanstack/react-table";
import { parseAsString, useQueryState } from "nuqs";
import { Check, Clipboard, Eye, EyeOff, Loader2, MoreHorizontal, Plus, RotateCcw, Shuffle, Trash2, UserCog } from "lucide-react";

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { RoleBadge } from "@/components/shared/RoleBadge";
import { RoleGate } from "@/components/shared/RoleGate";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Select as StatusSelect, SelectContent as StatusContent, SelectItem as StatusItem,
  SelectTrigger as StatusTrigger, SelectValue as StatusValue,
} from "@/components/ui/select";
import { useTableParams } from "@/lib/nuqs";
import { useUsers, useCreateUser, useUpdateUser, useDeleteUser, useActivateUser, usePermanentDeleteUser } from "@/lib/queries/users";
import { useMe } from "@/lib/queries/auth";
import { applyApiErrors } from "@/lib/form-errors";
import { ROLES, type Role } from "@/lib/constants";

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  ADMIN: "Full access — users, settings, all modules, audit logs",
  SALES: "Customers, inquiries, quotations, invoices, payments",
  PRODUCTION: "Formulations, batches, equipment, raw materials, products",
  ACCOUNTS: "Invoices, payments, purchase orders, financial reports",
  VIEWER: "Read-only access across all modules — cannot create or edit",
};
import type { UserRecord } from "@/types/user";
import { cn } from "@/lib/utils";

// ── Schemas ───────────────────────────────────────────────────────────────────
const createSchema = z.object({
  email: z.string().email("Invalid email").transform((v) => v.toLowerCase().trim()),
  password: z.string()
    .min(8, "Min 8 characters")
    .regex(/[A-Z]/, "Needs uppercase")
    .regex(/[a-z]/, "Needs lowercase")
    .regex(/[0-9]/, "Needs a digit")
    .regex(/[^A-Za-z0-9]/, "Needs a special character"),
  firstName: z.string().min(1, "Required").max(100),
  lastName: z.string().min(1, "Required").max(100),
  role: z.enum(["ADMIN", "SALES", "PRODUCTION", "ACCOUNTS", "VIEWER"]),
});

const editSchema = z.object({
  firstName: z.string().min(1, "Required").max(100),
  lastName: z.string().min(1, "Required").max(100),
  role: z.enum(["ADMIN", "SALES", "PRODUCTION", "ACCOUNTS", "VIEWER"]),
});

type CreateValues = z.infer<typeof createSchema>;
type EditValues = z.infer<typeof editSchema>;

// ── Modals ────────────────────────────────────────────────────────────────────
function Field({ label, required, error, htmlFor, children }: {
  label: string; required?: boolean; error?: string; htmlFor?: string; children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor} className="text-small font-medium">
        {label}{required && <span className="ml-0.5 text-[var(--color-danger)]" aria-hidden="true">*</span>}
      </Label>
      {children}
      {error && <p className="text-caption text-[var(--color-danger)]" role="alert">{error}</p>}
    </div>
  );
}

function generatePassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const special = "!@#$%&*";
  const pool = upper + lower + digits + special;
  const randChar = (s: string) => {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return s[arr[0] % s.length];
  };
  const chars = [randChar(upper), randChar(lower), randChar(digits), randChar(special),
    ...Array.from({ length: 8 }, () => randChar(pool))];
  // Shuffle using Fisher-Yates with crypto random
  for (let i = chars.length - 1; i > 0; i--) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const j = arr[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function CreateUserModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const mutation = useCreateUser();
  const [copied, setCopied] = useState(false);
  const { register, handleSubmit, control, reset, setValue, setError, watch, formState: { errors, isSubmitting } } = useForm<CreateValues>({
    resolver: zodResolver(createSchema) as Resolver<CreateValues>,
    defaultValues: { email: "", password: "", firstName: "", lastName: "", role: "VIEWER" },
  });
  const selectedRole = watch("role");
  const [generatedPw, setGeneratedPw] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => { if (open) reset(); }, [open, reset]);

  function handleGenerate() {
    const pw = generatePassword();
    setValue("password", pw, { shouldValidate: true });
    setGeneratedPw(pw);
    setCopied(false);
  }

  function handleCopy() {
    if (!generatedPw) return;
    navigator.clipboard.writeText(generatedPw).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  async function onSubmit(data: CreateValues) {
    try {
      await mutation.mutateAsync(data);
      onClose();
    } catch (err) {
      applyApiErrors(err, setError);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { setGeneratedPw(""); setCopied(false); setShowPassword(false); onClose(); } }}>
      <DialogContent style={{ width: "min(520px, 95vw)", maxWidth: "min(520px, 95vw)" }}>
        <DialogHeader><DialogTitle>Create User</DialogTitle></DialogHeader>
        <form id="create-user-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="First name" required htmlFor="cu-fn" error={errors.firstName?.message}>
              <Input id="cu-fn" {...register("firstName")} autoFocus className="text-small" />
            </Field>
            <Field label="Last name" required htmlFor="cu-ln" error={errors.lastName?.message}>
              <Input id="cu-ln" {...register("lastName")} className="text-small" />
            </Field>
          </div>
          <Field label="Email" required htmlFor="cu-email" error={errors.email?.message}>
            <Input id="cu-email" type="email" {...register("email")} className="text-small" />
          </Field>
          <Field label="Password" required htmlFor="cu-pw" error={errors.password?.message}>
            <div className="flex gap-2">
              <Input
                id="cu-pw"
                type={(generatedPw || showPassword) ? "text" : "password"}
                {...register("password")}
                className="text-small font-mono"
                placeholder="Min 8 chars, upper+lower+digit+special"
                readOnly={!!generatedPw}
              />
              {!generatedPw && (
                <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => setShowPassword((p) => !p)} aria-label={showPassword ? "Hide password" : "Show password"}>
                  {showPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                </Button>
              )}
              {generatedPw ? (
                <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={handleCopy} aria-label="Copy password">
                  {copied ? <Check size={13} /> : <Clipboard size={13} />}
                </Button>
              ) : null}
              <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={handleGenerate} aria-label="Generate password">
                <Shuffle size={13} />
              </Button>
            </div>
            {generatedPw && (
              <p className="mt-1 text-caption text-[var(--color-foreground-muted)]">
                Copy this password — it won&apos;t be shown again after closing.
              </p>
            )}
          </Field>
          <Field label="Role" required error={errors.role?.message}>
            <Controller name="role" control={control} render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r} className="text-small">
                      <div className="flex items-center gap-2">
                        <RoleBadge role={r} />
                        <span>{r.charAt(0) + r.slice(1).toLowerCase()}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )} />
            {selectedRole && (
              <p className="text-caption text-[var(--color-foreground-muted)] flex items-start gap-1.5 mt-0.5">
                <span className="mt-px shrink-0 text-[var(--color-foreground-subtle)]">↳</span>
                {ROLE_DESCRIPTIONS[selectedRole]}
              </p>
            )}
          </Field>
        </form>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting || mutation.isPending}>Cancel</Button>
          <Button type="submit" form="create-user-form" disabled={isSubmitting || mutation.isPending}>
            {(isSubmitting || mutation.isPending) && <Loader2 size={14} className="animate-spin" />}
            Create User
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditUserModal({ open, onClose, user, isSelf, isLastAdmin }: {
  open: boolean; onClose: () => void; user: UserRecord; isSelf: boolean; isLastAdmin: boolean;
}) {
  const mutation = useUpdateUser(user.id);
  const { register, handleSubmit, control, reset, setError, formState: { errors, isSubmitting } } = useForm<EditValues>({
    resolver: zodResolver(editSchema) as Resolver<EditValues>,
    defaultValues: { firstName: user.firstName ?? "", lastName: user.lastName ?? "", role: user.role },
  });

  useEffect(() => {
    if (open) reset({ firstName: user.firstName ?? "", lastName: user.lastName ?? "", role: user.role });
  }, [open, reset, user]);

  async function onSubmit(data: EditValues) {
    try {
      await mutation.mutateAsync(data);
      onClose();
    } catch (err) {
      applyApiErrors(err, setError);
    }
  }

  const cantChangeRole = isSelf || (isLastAdmin && user.role === "ADMIN");

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent style={{ width: "min(480px, 95vw)", maxWidth: "min(480px, 95vw)" }}>
        <DialogHeader><DialogTitle>Edit User</DialogTitle></DialogHeader>
        <form id="edit-user-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="First name" required htmlFor="eu-fn" error={errors.firstName?.message}>
              <Input id="eu-fn" {...register("firstName")} autoFocus className="text-small" />
            </Field>
            <Field label="Last name" required htmlFor="eu-ln" error={errors.lastName?.message}>
              <Input id="eu-ln" {...register("lastName")} className="text-small" />
            </Field>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-small font-medium">Email</Label>
            <p className="text-small font-mono text-[var(--color-foreground-muted)] px-3 py-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-muted)]">
              {user.email}
            </p>
          </div>
          <Field label="Role" required error={errors.role?.message}>
            <Controller name="role" control={control} render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} disabled={cantChangeRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r} className="text-small">
                      <div className="flex items-center gap-2"><RoleBadge role={r} /></div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )} />
            {cantChangeRole && (
              <p className="text-caption text-[var(--color-foreground-subtle)]">
                {isSelf ? "You cannot change your own role." : "Cannot change the last admin's role."}
              </p>
            )}
          </Field>
        </form>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting || mutation.isPending}>Cancel</Button>
          <Button type="submit" form="edit-user-form" disabled={isSubmitting || mutation.isPending}>
            {(isSubmitting || mutation.isPending) && <Loader2 size={14} className="animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
function UsersPage() {
  const { data: me } = useMe();
  const [{ page, limit, search }] = useTableParams();
  const [roleFilter, setRoleFilter] = useQueryState("role", parseAsString.withDefault("all"));

  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState<UserRecord | null>(null);
  const [deleteUser, setDeleteUser] = useState<UserRecord | null>(null);
  const [activateUser, setActivateUser] = useState<UserRecord | null>(null);
  const [permanentDeleteUser, setPermanentDeleteUser] = useState<UserRecord | null>(null);

  const { data, isLoading, isError, refetch } = useUsers({
    page, limit,
    search: search || undefined,
    role: roleFilter === "all" ? undefined : roleFilter,
  });
  const { data: adminData } = useUsers({ role: "ADMIN", limit: 1, page: 1 });
  const deleteMutation = useDeleteUser();
  const activateMutation = useActivateUser();
  const permanentDeleteMutation = usePermanentDeleteUser();

  const users = data?.data ?? [];
  const adminCount = adminData?.meta?.total ?? 0;

  const columns = useMemo((): ColumnDef<UserRecord>[] => [
    {
      id: "name",
      header: "Name",
      enableSorting: false,
      cell: ({ row }) => {
        const u = row.original;
        const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ");
        return (
          <div>
            <p className="text-small font-medium">{fullName || "—"}</p>
            <p className="text-caption text-[var(--color-foreground-subtle)]">{u.email}</p>
          </div>
        );
      },
    },
    {
      accessorKey: "role",
      header: "Role",
      enableSorting: false,
      cell: ({ row }) => <RoleBadge role={row.original.role} />,
    },
    {
      accessorKey: "isActive",
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => (
        <span className={cn(
          "inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium",
          row.original.isActive
            ? "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]"
            : "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",
        )}>
          <span className={cn("h-1.5 w-1.5 rounded-full", row.original.isActive ? "bg-[var(--color-success)]" : "bg-[var(--color-neutral)]")} />
          {row.original.isActive ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      id: "actions",
      enableSorting: false,
      cell: ({ row }) => {
        const u = row.original;
        const isSelf = me?.id === u.id;
        const isLastAdmin = u.role === "ADMIN" && adminCount <= 1;
        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label={`Actions for ${u.email}`}>
                  <MoreHorizontal size={14} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => setEditUser(u)} className="gap-2 text-small">
                  Edit
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {u.isActive ? (
                  <DropdownMenuItem
                    onClick={() => setDeleteUser(u)}
                    disabled={isSelf || isLastAdmin}
                    className="gap-2 text-small text-[var(--color-danger)] focus:text-[var(--color-danger)] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Trash2 size={13} aria-hidden="true" /> Deactivate
                  </DropdownMenuItem>
                ) : (
                  <>
                    <DropdownMenuItem onClick={() => setActivateUser(u)} className="gap-2 text-small text-[var(--color-success-foreground)] focus:text-[var(--color-success-foreground)]">
                      <RotateCcw size={13} aria-hidden="true" /> Activate
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setPermanentDeleteUser(u)} disabled={isSelf} className="gap-2 text-small text-[var(--color-danger)] focus:text-[var(--color-danger)] disabled:opacity-50 disabled:cursor-not-allowed">
                      <Trash2 size={13} aria-hidden="true" /> Delete Permanently
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ], [me, adminCount]);

  const toolbarActions = (
    <div className="flex items-center gap-2">
      <StatusSelect value={roleFilter} onValueChange={setRoleFilter}>
        <StatusTrigger className="h-8 w-[140px] text-small">
          <StatusValue placeholder="All roles" />
        </StatusTrigger>
        <StatusContent>
          <StatusItem value="all" className="text-small">All roles</StatusItem>
          {ROLES.map((r) => (
            <StatusItem key={r} value={r} className="text-small"><RoleBadge role={r} /></StatusItem>
          ))}
        </StatusContent>
      </StatusSelect>
      <Button size="sm" onClick={() => setCreateOpen(true)}>
        <Plus size={14} /> Create User
      </Button>
    </div>
  );

  if (isError) return (
    <div className="space-y-6">
      <PageHeader title="Users" />
      <ErrorState description="Could not load users." retry={refetch} />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        description="Manage team members and their roles. ADMIN access only."
      />
      <DataTable
        columns={columns}
        data={users}
        total={data?.meta?.total ?? 0}
        isLoading={isLoading}
        searchPlaceholder="Search by name or email…"
        actions={toolbarActions}
        emptyState={
          !isLoading && users.length === 0 ? (
            <EmptyState
              icon={UserCog}
              title="No users found"
              description={roleFilter !== "all" ? "Try clearing the role filter." : "Create the first user for your team."}
              action={roleFilter !== "all"
                ? { label: "Clear filter", onClick: () => setRoleFilter("all") }
                : { label: "+ Create User", onClick: () => setCreateOpen(true) }
              }
            />
          ) : undefined
        }
      />

      <CreateUserModal open={createOpen} onClose={() => setCreateOpen(false)} />

      {editUser && (
        <EditUserModal
          open={!!editUser}
          onClose={() => setEditUser(null)}
          user={editUser}
          isSelf={me?.id === editUser.id}
          isLastAdmin={editUser.role === "ADMIN" && adminCount <= 1}
        />
      )}

      <ConfirmDialog
        open={!!deleteUser}
        onOpenChange={(v) => { if (!v) setDeleteUser(null); }}
        title="Deactivate user"
        message={deleteUser ? `${deleteUser.email} will lose access to the system. You can reactivate them later.` : ""}
        confirmLabel="Deactivate"
        variant="destructive"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteUser) deleteMutation.mutate(deleteUser.id, { onSuccess: () => setDeleteUser(null) });
        }}
      />

      <ConfirmDialog
        open={!!activateUser}
        onOpenChange={(v) => { if (!v) setActivateUser(null); }}
        title="Activate user"
        message={activateUser ? `${activateUser.email} will regain access to the system.` : ""}
        confirmLabel="Activate"
        loading={activateMutation.isPending}
        onConfirm={() => {
          if (activateUser) activateMutation.mutate(activateUser.id, { onSuccess: () => setActivateUser(null) });
        }}
      />

      <ConfirmDialog
        open={!!permanentDeleteUser}
        onOpenChange={(v) => { if (!v) setPermanentDeleteUser(null); }}
        title="Permanently delete user"
        message={permanentDeleteUser ? `${permanentDeleteUser.email} will be permanently removed and cannot be recovered. Users with audit log history cannot be deleted.` : ""}
        confirmLabel="Delete Permanently"
        variant="destructive"
        loading={permanentDeleteMutation.isPending}
        onConfirm={() => {
          if (permanentDeleteUser) permanentDeleteMutation.mutate(permanentDeleteUser.id, { onSuccess: () => setPermanentDeleteUser(null) });
        }}
      />
    </div>
  );
}

export default function UsersPageWrapper() {
  return (
    <RoleGate roles={["ADMIN"]} redirectOnDeny>
      <UsersPage />
    </RoleGate>
  );
}
