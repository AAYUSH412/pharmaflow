import { HelpCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface InfoTooltipProps {
  text: string;
  size?: number;
  className?: string;
}

export function InfoTooltip({ text, size = 14, className }: InfoTooltipProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex cursor-help items-center text-[var(--color-foreground-subtle)] hover:text-[var(--color-foreground-muted)] transition-colors duration-75",
            className,
          )}
          aria-label={text}
          tabIndex={-1}
        >
          <HelpCircle size={size} aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[220px]">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}
