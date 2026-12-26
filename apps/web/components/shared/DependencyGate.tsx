"use client";

import { useRouter } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";

interface DependencyGateProps {
  isEmpty: boolean;
  icon?: LucideIcon;
  title: string;
  description: string;
  createHref: string;
  createLabel: string;
  children: React.ReactNode;
}

export function DependencyGate({
  isEmpty,
  icon,
  title,
  description,
  createHref,
  createLabel,
  children,
}: DependencyGateProps) {
  const router = useRouter();

  if (!isEmpty) return <>{children}</>;

  return (
    <EmptyState
      icon={icon}
      title={title}
      description={description}
      action={{ label: createLabel, onClick: () => router.push(createHref) }}
    />
  );
}
