"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { useResetPassword } from "@/lib/queries/auth";
import { resetPasswordSchema, type ResetPasswordFormValues } from "@/schemas/auth";

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") ?? "";
  const resetPassword = useResetPassword();

  useEffect(() => {
    if (!token) {
      toast.error("Invalid or missing reset token. Please request a new link.");
      router.replace("/forgot-password");
    }
  }, [token, router]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token },
  });

  const onSubmit = (values: ResetPasswordFormValues) => {
    resetPassword.mutate(values);
  };

  if (!token) return null;

  return (
    <>
      <div className="mb-6">
        <h1 className="text-h1 font-semibold tracking-tight text-[var(--color-foreground)]">
          Reset password
        </h1>
        <p className="mt-1 text-small text-[var(--color-foreground-muted)]">
          Enter a new password for your account.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <input type="hidden" {...register("token")} />

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password" className="text-small font-medium">
            New password <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
          </Label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            autoFocus
            placeholder="••••••••"
            aria-describedby={errors.password ? "password-error" : "password-hint"}
            aria-invalid={!!errors.password}
            {...register("password")}
          />
          {errors.password ? (
            <p id="password-error" role="alert" className="text-caption text-[var(--color-danger)]">
              {errors.password.message}
            </p>
          ) : (
            <p id="password-hint" className="text-caption text-[var(--color-foreground-subtle)]">
              Min 8 chars with uppercase, lowercase, number and special character.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirmPassword" className="text-small font-medium">
            Confirm password <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
          </Label>
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            placeholder="••••••••"
            aria-describedby={errors.confirmPassword ? "confirm-error" : undefined}
            aria-invalid={!!errors.confirmPassword}
            {...register("confirmPassword")}
          />
          {errors.confirmPassword && (
            <p id="confirm-error" role="alert" className="text-caption text-[var(--color-danger)]">
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        <Button
          type="submit"
          className="mt-2 w-full"
          disabled={isSubmitting || resetPassword.isPending}
        >
          {(isSubmitting || resetPassword.isPending) && (
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          )}
          {resetPassword.isPending ? "Resetting…" : "Reset password"}
        </Button>
      </form>

      <div className="mt-4 flex justify-center">
        <Link
          href="/login"
          className="flex items-center gap-1.5 text-small text-[var(--color-foreground-muted)] hover:text-[var(--color-foreground)]"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back to sign in
        </Link>
      </div>
    </>
  );
}
