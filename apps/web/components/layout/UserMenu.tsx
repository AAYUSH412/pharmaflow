"use client";

import { useState } from "react";
import { LogOut, KeyRound, ChevronDown } from "lucide-react";
import { useMe, useLogout } from "@/lib/queries/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { ChangePasswordDialog } from "./ChangePasswordDialog";

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Admin",
  SALES: "Sales",
  PRODUCTION: "Production",
  ACCOUNTS: "Accounts",
  VIEWER: "Viewer",
};

const ROLE_COLORS: Record<string, string> = {
  ADMIN: "bg-[var(--color-danger-tint)] text-[var(--color-danger-foreground)]",
  SALES: "bg-[var(--color-success-tint)] text-[var(--color-success-foreground)]",
  PRODUCTION: "bg-[var(--color-warning-tint)] text-[var(--color-warning-foreground)]",
  ACCOUNTS: "bg-[var(--color-info-tint)] text-[var(--color-info-foreground)]",
  VIEWER: "bg-[var(--color-neutral-tint)] text-[var(--color-neutral-foreground)]",
};

function initials(firstName: string | null, lastName: string | null, email: string): string {
  if (firstName && lastName) return `${firstName[0]}${lastName[0]}`.toUpperCase();
  if (firstName) return firstName[0].toUpperCase();
  return email[0].toUpperCase();
}

function displayName(firstName: string | null, lastName: string | null, email: string): string {
  if (firstName && lastName) return `${firstName} ${lastName}`;
  if (firstName) return firstName;
  return email;
}

export function UserMenu() {
  const { data: user } = useMe();
  const logout = useLogout();
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);

  if (!user) return null;

  const name = displayName(user.firstName, user.lastName, user.email);
  const abbr = initials(user.firstName, user.lastName, user.email);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            aria-label="Open user menu"
            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-small text-[var(--color-foreground-muted)] transition-colors duration-75 hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-tint)] text-caption font-semibold text-[var(--color-primary)]">
              {abbr}
            </div>
            <span className="hidden max-w-[120px] truncate md:block">{name}</span>
            <span
              className={cn(
                "hidden md:inline-flex items-center rounded px-1.5 py-0.5 text-micro font-medium",
                ROLE_COLORS[user.role] ?? ROLE_COLORS.VIEWER,
              )}
            >
              {ROLE_LABELS[user.role] ?? user.role}
            </span>
            <ChevronDown size={14} aria-hidden="true" className="hidden shrink-0 md:block" />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" sideOffset={8} className="w-56">
          <DropdownMenuLabel className="font-normal py-2">
            <div className="flex flex-col gap-1">
              <p className="text-small font-medium text-[var(--color-foreground)] truncate">
                {name}
              </p>
              <p className="text-caption text-[var(--color-foreground-subtle)] truncate">
                {user.email}
              </p>
              <span
                className={cn(
                  "mt-0.5 w-fit rounded px-1.5 py-0.5 text-micro font-medium",
                  ROLE_COLORS[user.role] ?? ROLE_COLORS.VIEWER,
                )}
              >
                {ROLE_LABELS[user.role] ?? user.role}
              </span>
            </div>
          </DropdownMenuLabel>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            className="gap-2 text-small cursor-pointer"
            onSelect={() => setChangePasswordOpen(true)}
          >
            <KeyRound size={14} aria-hidden="true" />
            Change Password
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            className="gap-2 text-small cursor-pointer text-[var(--color-danger)] focus:text-[var(--color-danger)]"
            onSelect={() => logout.mutate()}
            disabled={logout.isPending}
          >
            <LogOut size={14} aria-hidden="true" />
            {logout.isPending ? "Signing out…" : "Sign out"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ChangePasswordDialog open={changePasswordOpen} onOpenChange={setChangePasswordOpen} />
    </>
  );
}
