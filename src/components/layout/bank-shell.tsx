"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  Users,
  Sparkles,
  HeartPulse,
  ShieldCheck,
  Route,
  Scale,
  ScrollText,
  Settings,
  UserCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  RotateCcw,
} from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { LogoMark } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

const BANK_NAV = [
  { href: "/bank", label: "Overview", icon: LayoutGrid },
  { href: "/bank/customers", label: "Customer 360", icon: Users },
  { href: "/bank/recommendations", label: "Recommendation Studio", icon: Sparkles },
  { href: "/bank/wellness", label: "Stress Intelligence", icon: HeartPulse },
  { href: "/bank/fraud", label: "Fraud Intelligence", icon: ShieldCheck },
  { href: "/bank/journeys", label: "Journey Analytics", icon: Route },
  { href: "/bank/responsible-ai", label: "Responsible AI", icon: Scale },
  { href: "/bank/audit", label: "Audit Logs", icon: ScrollText },
  { href: "/bank/settings", label: "Settings", icon: Settings },
];

export function BankShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { darkMode, toggleDarkMode, resetDemo, loading } = useVyaktiFin();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex min-h-[100dvh] bg-background">
      <aside
        className={cn(
          "sticky top-0 hidden h-[100dvh] shrink-0 flex-col border-r border-border bg-card lg:flex",
          collapsed ? "w-16" : "w-60"
        )}
      >
        <div className="flex h-14 items-center border-b border-border px-4">
          {!collapsed ? (
            <Link href="/">
              <LogoMark />
            </Link>
          ) : (
            <Link href="/" className="mx-auto font-display text-sm font-semibold text-foreground">
              V
            </Link>
          )}
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-4">
          {BANK_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/bank" ? pathname === "/bank" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium transition-colors duration-150 ease-ui",
                  active
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1.5 border-t border-border p-2.5">
          <Link
            href="/customer"
            className="flex items-center justify-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors duration-150 ease-ui hover:bg-muted"
          >
            <UserCircle className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Customer app</span>}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((p) => !p)}
            className="flex w-full items-center justify-center gap-2 rounded-md px-3 py-1.5 text-xs text-muted-foreground transition-colors duration-150 ease-ui hover:bg-muted hover:text-foreground"
          >
            {collapsed ? <PanelLeftOpen className="h-3.5 w-3.5" /> : <PanelLeftClose className="h-3.5 w-3.5" />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex items-center gap-3 overflow-x-auto">
            <span className="whitespace-nowrap text-xs font-medium text-muted-foreground">
              Bank Intelligence Portal (demo role)
            </span>
            <div className="flex items-center gap-1 lg:hidden">
              {BANK_NAV.slice(0, 5).map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="whitespace-nowrap rounded px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted"
                >
                  {item.label.split(" ")[0]}
                </Link>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="rounded-md border border-border bg-card p-2 text-muted-foreground transition-colors duration-150 ease-ui hover:bg-muted hover:text-foreground"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => void resetDemo()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors duration-150 ease-ui hover:bg-muted hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 lg:px-6 lg:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
