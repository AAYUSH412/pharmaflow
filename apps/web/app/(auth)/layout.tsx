import type { Metadata } from "next";
import Image from "next/image";

export const metadata: Metadata = {
  title: "PharmaFlow — Sign In",
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--color-background)] px-4 py-12">
      <div className="mb-8 flex flex-col items-center gap-3">
        <Image
          src="/logo.svg"
          alt="PharmaFlow"
          width={48}
          height={48}
          priority
        />
        <span
          className="text-h2 font-semibold tracking-tight text-[var(--color-foreground)]"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          PharmaFlow
        </span>
        <span className="text-small text-[var(--color-foreground-muted)]">
          Manufacturing ERP for pharma &amp; nutraceuticals
        </span>
      </div>

      <div className="w-full max-w-[400px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 shadow-[var(--shadow-sm)]">
        {children}
      </div>

      <p className="mt-6 text-caption text-[var(--color-foreground-subtle)]">
        PharmaFlow · Open source under the MIT License
      </p>
    </div>
  );
}
