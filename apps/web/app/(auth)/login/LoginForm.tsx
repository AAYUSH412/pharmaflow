"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { useLogin, useMe } from "@/lib/queries/auth";
import { loginSchema, type LoginFormValues } from "@/schemas/auth";
import { isDemoMode, DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/env";

export function LoginForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: user } = useMe();
  const login = useLogin();

  useEffect(() => {
    if (user) router.replace("/dashboard");
  }, [user, router]);

  useEffect(() => {
    if (searchParams.get("reason") === "session_expired") {
      toast.error("Your session has expired. Please log in again.");
    }
    if (searchParams.get("reason") === "logout") {
      toast.success("You have successfully logged out.");
    }
  }, [searchParams]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const loginError = login.error as { response?: { data?: { message?: string; error?: string } } } | null;
  const serverErrorMessage = loginError
    ? (loginError.response?.data?.message ?? loginError.response?.data?.error ?? "Login failed. Please try again.")
    : null;

  const onSubmit = (values: LoginFormValues) => {
    login.mutate(values);
  };

  const loginAsDemo = (email: string) => {
    setValue("email", email);
    setValue("password", DEMO_PASSWORD);
    login.mutate({ email, password: DEMO_PASSWORD } as LoginFormValues);
  };

  return (
    <>
      <div className="mb-6">
        <h1 className="text-h1 font-semibold tracking-tight text-[var(--color-foreground)]">
          Sign in
        </h1>
        <p className="mt-1 text-small text-[var(--color-foreground-muted)]">
          Enter your credentials to access the dashboard.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email" className="text-small font-medium">
            Email address <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="you@company.com"
            aria-describedby={errors.email ? "email-error" : undefined}
            aria-invalid={!!errors.email}
            {...register("email")}
          />
          {errors.email && (
            <p id="email-error" role="alert" className="text-caption text-[var(--color-danger)]">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-small font-medium">
              Password <span className="text-[var(--color-danger)]" aria-hidden="true">*</span>
            </Label>
            {!isDemoMode && (
              <Link
                href="/forgot-password"
                className="text-caption text-[var(--color-primary)] hover:underline focus-visible:outline-none focus-visible:underline"
              >
                Forgot password?
              </Link>
            )}
          </div>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="••••••••"
            aria-describedby={errors.password ? "password-error" : undefined}
            aria-invalid={!!errors.password}
            {...register("password")}
          />
          {errors.password && (
            <p id="password-error" role="alert" className="text-caption text-[var(--color-danger)]">
              {errors.password.message}
            </p>
          )}
        </div>

        {serverErrorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger/10 px-3 py-2.5 text-small text-danger"
          >
            <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{serverErrorMessage}</span>
          </div>
        )}

        <Button
          type="submit"
          className="mt-2 w-full"
          disabled={isSubmitting || login.isPending}
        >
          {(isSubmitting || login.isPending) && (
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          )}
          {login.isPending ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      {isDemoMode && (
        <div className="mt-6 border-t border-[var(--color-border)] pt-5">
          <p className="mb-3 text-caption text-[var(--color-foreground-muted)]">
            Demo accounts (password <code className="font-mono">{DEMO_PASSWORD}</code>). Pick a role to explore:
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {DEMO_ACCOUNTS.map((a) => (
              <Button
                key={a.email}
                type="button"
                variant="outline"
                size="sm"
                disabled={login.isPending}
                onClick={() => loginAsDemo(a.email)}
              >
                {a.role}
              </Button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
