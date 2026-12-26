import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Fragment } from "react";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface PageHeaderProps {
  title: string;
  description?: string;
  breadcrumb?: BreadcrumbItem[];
  actions?: React.ReactNode;
}

export function PageHeader({ title, description, breadcrumb, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 space-y-1">
      {/* Breadcrumb */}
      {breadcrumb && breadcrumb.length > 0 && (
        <nav aria-label="Page breadcrumb" className="mb-1">
          <ol className="flex items-center gap-1">
            {breadcrumb.map((item, i) => (
              <Fragment key={i}>
                <li>
                  {item.href ? (
                    <Link
                      href={item.href}
                      className="text-small text-[var(--color-foreground-muted)] hover:text-[var(--color-foreground)] transition-colors duration-75"
                    >
                      {item.label}
                    </Link>
                  ) : (
                    <span className="text-small text-[var(--color-foreground-muted)]">
                      {item.label}
                    </span>
                  )}
                </li>
                {i < breadcrumb.length - 1 && (
                  <ChevronRight size={12} aria-hidden="true" className="text-[var(--color-foreground-subtle)]" />
                )}
              </Fragment>
            ))}
          </ol>
        </nav>
      )}

      {/* Title row */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-h1 font-semibold tracking-tight text-[var(--color-foreground)]">
            {title}
          </h1>
          {description && (
            <p className="mt-1 text-small text-[var(--color-foreground-muted)]">
              {description}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex shrink-0 items-center gap-2">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
