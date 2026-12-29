import React from "react";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

/**
 * Clean geometric brand mark. One crisp line-based emblem + tight uppercase wordmark.
 */
export function LogoMark({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <div
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-md border",
          light
            ? "border-white/20 bg-white/[0.04] text-white"
            : "border-border bg-foreground text-background dark:bg-white/[0.05] dark:text-foreground"
        )}
      >
        <span className="font-display text-sm font-semibold leading-none tracking-tight">V</span>
      </div>
      <span
        className={cn(
          "text-[13px] font-semibold uppercase tracking-[0.16em]",
          light ? "text-white" : "text-foreground"
        )}
      >
        VyaktiFin
      </span>
    </div>
  );
}

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  const variants: Record<ButtonVariant, string> = {
    primary:
      "bg-foreground text-background hover:opacity-90 border border-transparent",
    secondary:
      "bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border",
    outline:
      "bg-transparent text-foreground border border-border hover:bg-muted",
    ghost:
      "bg-transparent text-foreground hover:bg-muted border border-transparent",
    danger:
      "bg-red-700 text-white hover:bg-red-600 border border-transparent",
  };
  const sizes: Record<ButtonSize, string> = {
    sm: "h-8 px-3 text-xs rounded-md",
    md: "h-9 px-4 text-xs font-semibold rounded-md",
    lg: "h-11 px-6 text-sm font-medium rounded-md",
  };
  return (
    <button
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium transition-[background-color,border-color,color,opacity,transform] duration-150 ease-ui active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-card text-card-foreground",
        className
      )}
      {...props}
    />
  );
}

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: "neutral" | "success" | "warning" | "danger" | "info" | "teal";
  className?: string;
  children: React.ReactNode;
}) {
  const tones = {
    neutral: "bg-muted text-muted-foreground border-border",
    success: "bg-emerald-500/10 text-emerald-700 border-emerald-600/20 dark:text-emerald-300 dark:border-emerald-400/25",
    warning: "bg-amber-500/10 text-amber-800 border-amber-600/20 dark:text-amber-300 dark:border-amber-400/25",
    danger: "bg-red-500/10 text-red-700 border-red-600/20 dark:text-red-300 dark:border-red-400/25",
    info: "bg-sky-500/10 text-sky-800 border-sky-600/20 dark:text-sky-300 dark:border-sky-400/25",
    teal: "bg-emerald-500/10 text-emerald-800 border-emerald-600/20 dark:text-emerald-300 dark:border-emerald-400/25",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function MetricCard({
  label,
  value,
  subtext,
  icon,
  tone = "default",
}: {
  label: string;
  value: string;
  subtext?: string;
  icon?: React.ReactNode;
  tone?: "default" | "success" | "warning" | "danger";
}) {
  const subTone =
    tone === "success"
      ? "text-emerald-700 dark:text-emerald-400"
      : tone === "warning"
        ? "text-amber-700 dark:text-amber-400"
        : tone === "danger"
          ? "text-red-700 dark:text-red-400"
          : "text-muted-foreground";
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {icon && <span className="text-muted-foreground">{icon}</span>}
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
        {value}
      </div>
      {subtext && <p className={cn("mt-1 text-xs", subTone)}>{subtext}</p>}
    </Card>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-2xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cn(
          "max-h-[88vh] w-full overflow-y-auto rounded-lg border border-border bg-card p-5 shadow-2xl sm:p-6",
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground transition-colors duration-150 ease-ui hover:bg-muted hover:text-foreground"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="pt-4">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-md border border-border bg-muted text-muted-foreground">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-56 animate-pulse rounded-md bg-muted" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
      <div className="h-60 animate-pulse rounded-lg bg-muted" />
    </div>
  );
}
