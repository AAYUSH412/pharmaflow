/**
 * Chart colour tokens — reference the PharmaFlow design-system CSS variables
 * so charts automatically respect theming (light / dark / custom).
 *
 * Values are CSS custom-property references; the actual OKLCH strings
 * live in `app/globals.css` under `@theme`.
 */
export const CHART_COLORS = {
  primary: "var(--color-primary)",
  success: "var(--color-success)",
  warning: "var(--color-warning)",
  danger: "var(--color-danger)",
  info: "var(--color-info)",
  neutral: "var(--color-neutral)",
} as const;
