import React from "react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
  statusBadge?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  breadcrumbs,
  actions,
  statusBadge,
  className = "",
}: PageHeaderProps) {
  return (
    <div className={`space-y-3 pb-6 border-b border-sv-border-subtle ${className}`}>


      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-sv-text font-sans tracking-tight truncate">
              {title}
            </h1>
            {statusBadge && <div className="flex-shrink-0">{statusBadge}</div>}
          </div>

          {subtitle && (
            <p className="text-xs sm:text-sm text-sv-text-muted max-w-3xl leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap flex-shrink-0">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
