"use client";

import { type ReactNode, useState } from "react";
import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface FormSectionProps {
  title: string;
  description?: string;
  children: ReactNode;
  defaultOpen?: boolean;
  collapsible?: boolean;
  className?: string;
  actions?: ReactNode;
}

export function FormSection({
  title,
  description,
  children,
  defaultOpen = true,
  collapsible = false,
  className,
  actions,
}: FormSectionProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      className={cn(
        "rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]",
        className,
      )}
    >
      {/* Header */}
      <div
        className={cn(
          "flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)]",
          collapsible && "cursor-pointer select-none",
        )}
        onClick={collapsible ? () => setOpen((v) => !v) : undefined}
        role={collapsible ? "button" : undefined}
        aria-expanded={collapsible ? open : undefined}
      >
        <div className="space-y-0.5">
          <h3 className="text-h3 font-semibold text-[var(--color-foreground)]">{title}</h3>
          {description && (
            <p className="text-small text-[var(--color-foreground-muted)]">{description}</p>
          )}
        </div>

        <div className="flex items-center gap-3">
          {actions && <div onClick={(e) => e.stopPropagation()}>{actions}</div>}
          {collapsible && (
            <ChevronDown
              size={16}
              className={cn(
                "text-[var(--color-foreground-subtle)] transition-transform duration-200",
                open && "rotate-180",
              )}
              aria-hidden="true"
            />
          )}
        </div>
      </div>

      {/* Body */}
      {collapsible ? (
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="p-6">{children}</div>
            </motion.div>
          )}
        </AnimatePresence>
      ) : (
        <div className="p-6">{children}</div>
      )}
    </div>
  );
}
