"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForgotPassword } from "@/lib/queries/auth";
import { forgotPasswordSchema, type ForgotPasswordFormValues } from "@/schemas/auth";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState("");
  const forgotPassword = useForgotPassword();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = (values: ForgotPasswordFormValues) => {
    forgotPassword.mutate(values, {
      onSuccess: () => {
        setSubmittedEmail(values.email);
        setSent(true);
      },
    });
  };

  if (sent) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-success-tint)]">
          <MailCheck size={24} className="text-[var(--color-success-foreground)]" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-h2 font-semibold text-[var(--color-foreground)]">Check your email</h1>
          <p className="mt-2 text-small text-[var(--color-foreground-muted)]">
            We sent a password reset link to{" "}
            <strong className="font-medium text-[var(--color-foreground)]">{submittedEmail}</strong>.
            The link expires in 1 hour.
          </p>
        </div>
        <p className="text-caption text-[var(--color-foreground-subtle)]">
          Did not receive it? Check your spam folder or{" "}
          <button
            onClick={() => setSent(false)}
            className="text-[var(--color-primary)] hover:underline focus-visible:outline-none focus-visible:underline"
          >
            try again
          </button>
          .
        </p>
        <Link
          href="/login"
          className="mt-2 flex items-center gap-1.5 text-small text-[var(--color-primary)] hover:underline"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-h1 font-semibold tracking-tight text-[var(--color-foreground)]">
          Forgot password
        </h1>
        <p className="mt-1 text-small text-[var(--color-foreground-muted)]">
          Enter your email and we will send you a reset link.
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

        <Button
          type="submit"
          className="mt-2 w-full"
          disabled={isSubmitting || forgotPassword.isPending}
        >
          {(isSubmitting || forgotPassword.isPending) && (
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          )}
          {forgotPassword.isPending ? "Sending…" : "Send reset link"}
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
