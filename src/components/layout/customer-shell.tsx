"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  PieChart,
  Sparkles,
  HeartPulse,
  ShieldAlert,
  MessageSquareText,
  Compass,
  Lock,
  Settings,
  LogOut,
  Sun,
  Moon,
  RotateCcw,
  Bell,
  Users,
  Menu,
  X,
} from "lucide-react";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";
import { getTranslations, LOCALE_REGISTRY } from "@/lib/i18n/translations";
import { Badge, Button, LogoMark, Modal } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { SupportedLocale } from "@/types/domain";

export function CustomerShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    locale,
    setLocale,
    darkMode,
    toggleDarkMode,
    customers,
    bundle,
    activeCustomerId,
    switchScenario,
    resetDemo,
    loading,
  } = useVyaktiFin();

  const t = getTranslations(locale);
  const [scenarioOpen, setScenarioOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dbNotifs, setDbNotifs] = useState<{ id: string; title: string; body: string; severity: string; href: string | null; readAt: string | null }[]>([]);

  React.useEffect(() => {
    if (!notifOpen) return;
    fetch("/api/v1/me/notifications", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { notifications: [] }))
      .then((d: { notifications: typeof dbNotifs }) => setDbNotifs(d.notifications ?? []))
      .catch(() => {});
  }, [notifOpen]);

  async function markAllNotifsRead() {
    await fetch("/api/v1/me/notifications", { method: "PATCH" }).catch(() => {});
    setDbNotifs((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
  }

  // Auth & Guided Account Opening render full-page without dashboard sidebar
  if (pathname === "/customer/auth" || pathname === "/customer/open-account") {
    return <>{children}</>;
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "customer" }),
    });
    router.push("/customer/auth");
  }

  const pendingFraud =
    bundle?.fraudAlerts.filter((a) => a.status === "customer_confirmation_pending").length ?? 0;
  const stressElevated = bundle?.stressAlert.level === "elevated";

  const navItems = [
    { href: "/customer", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/customer/financial-life", label: t.nav.financialLife, icon: PieChart },
    { href: "/customer/recommendations", label: t.nav.recommendations, icon: Sparkles },
    {
      href: "/customer/wellness",
      label: t.nav.wellness,
      icon: HeartPulse,
      dot: stressElevated ? "amber" : undefined,
    },
    {
      href: "/customer/security",
      label: t.nav.security,
      icon: ShieldAlert,
      badge: pendingFraud > 0 ? pendingFraud : undefined,
    },
    { href: "/customer/assistant", label: t.nav.assistant, icon: MessageSquareText },
    { href: "/customer/banking", label: t.nav.easyBanking, icon: Compass },
    { href: "/customer/privacy", label: t.nav.privacy, icon: Lock },
    { href: "/customer/settings", label: t.nav.settings, icon: Settings },
  ];

  const mobileTabs = [
    { href: "/customer", label: "Home", icon: LayoutDashboard },
    { href: "/customer/financial-life", label: "Life", icon: PieChart },
    { href: "/customer/recommendations", label: "Smart", icon: Sparkles },
    { href: "/customer/assistant", label: "Assistant", icon: MessageSquareText },
    { href: "/customer/security", label: "Suraksha", icon: ShieldAlert, badge: pendingFraud },
  ];

  return (
    <div className="flex min-h-[100dvh] bg-background">
      {/* Product-Mode Sidebar */}
      <aside className="sticky top-0 hidden h-[100dvh] w-60 shrink-0 flex-col border-r border-border bg-card lg:flex">
        <div className="flex h-16 items-center border-b border-border px-5">
          <Link href="/">
            <LogoMark />
          </Link>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/customer"
                ? pathname === "/customer"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between rounded-md px-3 py-2 text-[13px] font-medium transition-colors duration-150 ease-ui",
                  active
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge ? (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded bg-red-700 px-1 text-[10px] font-semibold tabular-nums text-white">
                    {item.badge}
                  </span>
                ) : item.dot === "amber" ? (
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-border p-3">
          <button
            type="button"
            onClick={() => setScenarioOpen(true)}
            className="flex w-full items-center gap-2.5 rounded-md border border-border px-2.5 py-2 text-left text-xs transition-colors duration-150 ease-ui hover:bg-muted"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-muted text-[11px] font-semibold text-foreground">
              {bundle?.profile.avatarInitials ?? "RS"}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold text-foreground">
                {bundle?.profile.fullName ?? "Loading"}
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                Switch scenario
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors duration-150 ease-ui hover:bg-muted hover:text-foreground"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-background/95 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-1.5 text-foreground hover:bg-muted lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {bundle?.profile.scenarioTitle ?? "Personal banking"}
            </span>
            <span className="rounded border border-border bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Simulated Banking Data
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="flex items-center rounded-md border border-border bg-card p-0.5">
              {LOCALE_REGISTRY.map((loc) => (
                <button
                  key={loc.code}
                  type="button"
                  onClick={() => void setLocale(loc.code as SupportedLocale)}
                  className={cn(
                    "rounded px-2 py-1 text-[11px] font-medium transition-colors duration-150 ease-ui",
                    locale === loc.code
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  title={`Switch language to ${loc.label}`}
                >
                  {loc.code === "en" ? "EN" : loc.code === "hi" ? "हि" : "ગુ"}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setScenarioOpen(true)}
              className="hidden sm:inline-flex"
            >
              <Users className="h-3.5 w-3.5" />
              Scenarios
            </Button>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative rounded-md border border-border bg-card p-2 text-muted-foreground transition-colors duration-150 ease-ui hover:bg-muted hover:text-foreground"
              aria-label="Notifications"
            >
              <Bell className="h-3.5 w-3.5" />
              {(pendingFraud > 0 || stressElevated) && (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-red-600" />
              )}
            </button>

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
              className="hidden rounded-md border border-border bg-card p-2 text-muted-foreground transition-colors duration-150 ease-ui hover:bg-muted hover:text-foreground md:inline-flex"
              title={t.common.resetDemo}
              aria-label={t.common.resetDemo}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 lg:px-6 lg:py-7 lg:pb-10">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-border bg-card py-2 lg:hidden">
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.href === "/customer"
              ? pathname === "/customer"
              : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "relative flex flex-col items-center gap-0.5 px-2 text-[10px] font-medium",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="h-4 w-4" strokeWidth={1.7} />
              <span>{tab.label}</span>
              {tab.badge && tab.badge > 0 ? (
                <span className="absolute right-1 top-0 h-2 w-2 rounded-full bg-red-600" />
              ) : null}
            </Link>
          );
        })}
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 flex w-72 flex-col border-r border-border bg-card">
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <LogoMark />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md p-1.5 text-muted-foreground"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-0.5 overflow-y-auto p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
                  >
                    <Icon className="h-4 w-4 text-muted-foreground" strokeWidth={1.6} />
                    {item.label}
                  </Link>
                );
              })}
              <div className="my-2 border-t border-border pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void handleSignOut();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Demo Scenarios Modal */}
      <Modal
        open={scenarioOpen}
        onClose={() => setScenarioOpen(false)}
        title="Demo scenarios"
        subtitle="Switch between 5 fictional customers to update every chart, alert, recommendation, and language."
      >
        <div className="divide-y divide-border">
          {customers.map((c) => {
            const isActive = c.id === activeCustomerId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={async () => {
                  await switchScenario({ customerId: c.id, role: "customer" });
                  setScenarioOpen(false);
                }}
                className={cn(
                  "flex w-full items-start gap-3 px-2 py-3.5 text-left transition-colors duration-150 ease-ui hover:bg-muted/60",
                  isActive && "bg-muted/50"
                )}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-border bg-muted text-[11px] font-semibold text-foreground">
                  {c.avatarInitials}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{c.fullName}</span>
                    <Badge tone={isActive ? "teal" : "neutral"}>{c.personaBadge}</Badge>
                    <Badge tone="neutral">{c.preferredLocale.toUpperCase()}</Badge>
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-primary">{c.scenarioTitle}</div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{c.scenarioSummary}</p>
                </div>
              </button>
            );
          })}
          <div className="flex justify-between pt-4">
            <Button variant="outline" size="sm" onClick={() => void resetDemo()}>
              <RotateCcw className="h-3.5 w-3.5" />
              Restore original data
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setScenarioOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* Notifications Modal */}
      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Notifications"
        subtitle={`Live alerts for ${bundle?.profile.fullName ?? "active profile"}`}
        maxWidth="max-w-lg"
      >
        <div className="space-y-3">
          {pendingFraud > 0 && (
            <Link
              href="/customer/security"
              onClick={() => setNotifOpen(false)}
              className="block rounded-md border border-red-600/30 bg-red-500/10 p-3"
            >
              <div className="text-xs font-semibold text-red-700 dark:text-red-300">
                Suraksha security alert
              </div>
              <p className="mt-0.5 text-xs text-foreground">
                {pendingFraud} unusual transaction awaiting confirmation.
              </p>
            </Link>
          )}
          {stressElevated && (
            <Link
              href="/customer/wellness"
              onClick={() => setNotifOpen(false)}
              className="block rounded-md border border-amber-600/30 bg-amber-500/10 p-3"
            >
              <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                Financial wellness notice
              </div>
              <p className="mt-0.5 text-xs text-foreground">
                Expenses and upcoming EMIs need attention. Lending promotions are paused.
              </p>
            </Link>
          )}
          {dbNotifs.length > 0 && (
            <div className="space-y-2 border-t border-border pt-3">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="font-medium text-foreground">Account notifications</span>
                <button type="button" onClick={() => void markAllNotifsRead()} className="text-primary hover:underline">
                  Mark all read
                </button>
              </div>
              {dbNotifs.slice(0, 5).map((n) => (
                <Link
                  key={n.id}
                  href={n.href || "/customer"}
                  onClick={() => setNotifOpen(false)}
                  className="block rounded-md border border-border p-2.5 transition-colors hover:bg-muted/50"
                >
                  <div className="text-xs font-semibold text-foreground">{n.title}</div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{n.body}</p>
                </Link>
              ))}
            </div>
          )}
          {pendingFraud === 0 && !stressElevated && dbNotifs.length === 0 && (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No active alerts on this account.
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
