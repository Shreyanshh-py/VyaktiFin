"use client";

import React, { useCallback, useEffect, useState } from "react";
import { UserPlus, ShieldCheck, Check, Ban, KeyRound } from "lucide-react";
import { Badge, Button, Modal, PageSkeleton } from "@/components/ui/primitives";
import { useVyaktiFin } from "@/components/providers/vyaktifin-provider";

interface StaffRow {
  id: string;
  employee_code: string;
  display_name: string;
  email: string;
  department: string;
  role_code: string;
  is_active: boolean;
  last_login_at: string | null;
}

interface RoleRow {
  code: string;
  name: string;
  description: string;
}

interface PermRow {
  role_code: string;
  permission: string;
}

interface SessionRow {
  id: string;
  session_type: string;
  role_code: string;
  expires_at: string;
  created_at: string;
}

const ROLE_OPTIONS = [
  { code: "RISK_ANALYST", label: "Risk & Wellness Analyst" },
  { code: "FRAUD_ANALYST", label: "Fraud Operations Analyst" },
  { code: "COMPLIANCE_AUDITOR", label: "Compliance Auditor" },
  { code: "READ_ONLY_ANALYST", label: "Read-Only Analyst" },
  { code: "SUPER_ADMIN", label: "Super Administrator" },
];

export default function BankStaffPage() {
  const { toast } = useVyaktiFin();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [perms, setPerms] = useState<PermRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [currentStaffId, setCurrentStaffId] = useState<string>("");

  const [addOpen, setAddOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("Customer Operations");
  const [roleCode, setRoleCode] = useState("RISK_ANALYST");
  const [password, setPassword] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/bank/staff", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Only Super Administrators can manage employees.");
        return;
      }
      setError(null);
      setStaff(json.staff ?? []);
      setRoles(json.roles ?? []);
      setPerms(json.permissions ?? []);
      setSessions(json.activeSessions ?? []);
      setCurrentStaffId(json.currentStaffId ?? "");
    } catch {
      setError("Could not load staff directory. Please retry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleAddStaff(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      const res = await fetch("/api/v1/bank/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          employeeCode: employeeCode.toUpperCase(),
          email,
          department,
          roleCode,
          password,
        }),
      });
      const json = (await res.json()) as { error?: string; employee?: StaffRow };
      if (!res.ok) {
        setFormError(json.error ?? "Unable to add employee.");
        return;
      }
      setAddOpen(false);
      setDisplayName("");
      setEmployeeCode("");
      setEmail("");
      setPassword("");
      setRoleCode("RISK_ANALYST");
      toast(`Added ${json.employee?.display_name ?? "employee"} (${json.employee?.employee_code ?? ""}).`);
      await load();
    } catch {
      setFormError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateStaff(
    id: string,
    payload: { roleCode?: string; isActive?: boolean; revokeSessions?: boolean },
    successMsg: string
  ) {
    try {
      const res = await fetch(`/api/v1/bank/staff/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast(json.error ?? "Update failed.", "error");
        return;
      }
      toast(successMsg);
      await load();
    } catch {
      toast("Network error.", "error");
    }
  }

  if (loading) return <PageSkeleton />;

  const uniquePermissions = Array.from(new Set(perms.map((p) => p.permission))).sort();

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
            Staff &amp; access control
          </h1>
          <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground">
            Add bank employees, assign role permissions, deactivate accounts, and revoke active sessions.
          </p>
        </div>
        {!error && (
          <Button onClick={() => { setFormError(null); setAddOpen(true); }}>
            <UserPlus className="h-4 w-4" />
            Add employee
          </Button>
        )}
      </div>

      {error ? (
        <div className="rounded-lg border border-border bg-card p-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md border border-border bg-muted text-foreground">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-foreground">Administrator access required</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            {error} Sign in with a Super Administrator employee account (for example EMP-VF-001) to add or modify staff.
          </p>
        </div>
      ) : (
        <>
          {/* Staff Directory — clean hairline ledger */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">
                Authorised employees ({staff.length})
              </h2>
              <span className="text-xs text-muted-foreground tabular-nums">
                {sessions.length} active session{sessions.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-border bg-card">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Employee</th>
                    <th className="px-4 py-3 font-medium">Department</th>
                    <th className="px-4 py-3 font-medium">Role</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Last sign-in</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {staff.map((s) => {
                    const isSelf = s.id === currentStaffId;
                    return (
                      <tr key={s.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-foreground">
                            {s.display_name}{" "}
                            {isSelf && (
                              <span className="ml-1 text-[11px] font-normal text-muted-foreground">(you)</span>
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground tabular-nums">
                            {s.employee_code} · {s.email}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-muted-foreground">{s.department}</td>
                        <td className="px-4 py-3.5">
                          <select
                            aria-label={`Role for ${s.display_name}`}
                            value={s.role_code}
                            onChange={(e) =>
                              void handleUpdateStaff(
                                s.id,
                                { roleCode: e.target.value },
                                `Updated role for ${s.display_name}.`
                              )
                            }
                            className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
                          >
                            {ROLE_OPTIONS.map((opt) => (
                              <option key={opt.code} value={opt.code}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge tone={s.is_active ? "success" : "danger"}>
                            {s.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 tabular-nums text-muted-foreground">
                          {s.last_login_at
                            ? new Date(s.last_login_at).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })
                            : "Never"}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                void handleUpdateStaff(
                                  s.id,
                                  { revokeSessions: true },
                                  `Revoked active sessions for ${s.display_name}.`
                                )
                              }
                            >
                              <KeyRound className="h-3 w-3" />
                              Revoke
                            </Button>
                            {!isSelf && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  void handleUpdateStaff(
                                    s.id,
                                    { isActive: !s.is_active },
                                    `${s.display_name} is now ${s.is_active ? "inactive" : "active"}.`
                                  )
                                }
                              >
                                <Ban className="h-3 w-3" />
                                {s.is_active ? "Deactivate" : "Activate"}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Clean Role Permission Matrix */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-foreground">Role permission matrix</h2>
            <div className="overflow-x-auto rounded-lg border border-border bg-card">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Permission</th>
                    {roles.map((r) => (
                      <th key={r.code} className="px-3 py-3 text-center font-medium">
                        {r.name.split(" ")[0]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {uniquePermissions.map((perm) => (
                    <tr key={perm} className="hover:bg-muted/25">
                      <td className="px-4 py-2.5 font-medium text-foreground">
                        {perm.replace(":", " — ").replace(/_/g, " ")}
                      </td>
                      {roles.map((r) => {
                        const granted = perms.some(
                          (p) => p.role_code === r.code && p.permission === perm
                        );
                        return (
                          <td key={`${r.code}-${perm}`} className="px-3 py-2.5 text-center">
                            {granted ? (
                              <Check className="mx-auto h-3.5 w-3.5 text-primary" strokeWidth={2.2} />
                            ) : (
                              <span className="text-muted-foreground/40">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Add Employee Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add bank employee"
        subtitle="New employees sign in immediately at the Bank Portal using these credentials."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAddStaff} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-medium text-foreground">Full name</span>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Aarav Nair"
                className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-foreground">Employee ID</span>
              <input
                required
                value={employeeCode}
                onChange={(e) => setEmployeeCode(e.target.value.toUpperCase())}
                placeholder="EMP-VF-005"
                className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm uppercase text-foreground"
              />
            </label>
          </div>

          <label className="block text-xs">
            <span className="font-medium text-foreground">Official email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aarav.nair@vyaktifin.demo"
              className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-medium text-foreground">Department</span>
              <input
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Fraud Operations"
                className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-foreground">Role</span>
              <select
                value={roleCode}
                onChange={(e) => setRoleCode(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-xs">
            <span className="font-medium text-foreground">Initial password</span>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
            />
          </label>

          {formError && (
            <p className="rounded-md border border-red-600/30 bg-red-500/10 p-2.5 text-xs text-red-700 dark:text-red-300">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Creating..." : "Create employee"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
