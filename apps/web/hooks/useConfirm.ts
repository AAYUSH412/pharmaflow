"use client";

import {
  createContext,
  useContext,
  useState,
  useRef,
  useCallback,
  createElement,
  type ReactNode,
} from "react";
import { ConfirmDialog, type ConfirmDialogProps } from "@/components/shared/ConfirmDialog";

type ConfirmOptions = Pick<
  ConfirmDialogProps,
  "title" | "message" | "confirmLabel" | "cancelLabel" | "variant" | "reasonRequired"
>;

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

interface ConfirmProviderProps {
  children: ReactNode;
}

export function ConfirmProvider({ children }: ConfirmProviderProps) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolveRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback((opts: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      resolveRef.current = resolve;
      setOptions(opts);
      setOpen(true);
    });
  }, []);

  function handleConfirm() {
    resolveRef.current?.(true);
    resolveRef.current = null;
    setOpen(false);
  }

  function handleCancel() {
    resolveRef.current?.(false);
    resolveRef.current = null;
    setOpen(false);
  }

  return createElement(
    ConfirmContext.Provider,
    { value: confirm },
    children,
    options &&
      createElement(ConfirmDialog, {
        open,
        onOpenChange: (v: boolean) => { if (!v) handleCancel(); },
        title: options.title,
        message: options.message,
        confirmLabel: options.confirmLabel,
        cancelLabel: options.cancelLabel,
        variant: options.variant,
        reasonRequired: options.reasonRequired,
        onConfirm: handleConfirm,
      }),
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used within <ConfirmProvider>");
  return ctx;
}
