"use client";

import React, { useEffect, useState } from "react";
import { Shield, Users, KeyRound } from "lucide-react";
import { Badge, Card, PageSkeleton } from "@/components/ui/primitives";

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

export default function BankStaffPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [perms, setPerms] = useState<PermRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  useEffect(() => {
    fetch("/api/v1/bank/staff", { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Forbidden");
        setStaff(json.staff ?? []);
        setRoles(json.roles ?? []);
        setPerms(json.permissions ?? []);
        setSessions(json.activeSessions ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Access restricted"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
          Access Governance
        </div>
        <h1 className="mt-1 font-display text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
          Staff &amp; RBAC Permissions
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tenant-scoped employee roster, database-backed permission roles, and active server-side sessions.
        </p>
      </div>

      {error ? (
        <Card>
          <p className="text-sm font-medium text-amber-600 dark:text-amber-400">
            {error} (Requires `staff:manage` permission — e.g. SUPER_ADMIN.)
          </p>
        </Card>
      ) : (
        <>
          <Card>
            <div className="mb-4 flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold">Authorised Employees</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Employee Code</th>
                    <th className="py-2 pr-4 font-medium">Name</th>
                    <th className="py-2 pr-4 font-medium">Department</th>
                    <th className="py-2 pr-4 font-medium">Role</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium">Last Login</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {staff.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 pr-4 font-mono text-[11px]">{s.employee_code}</td>
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-foreground">{s.display_name}</div>
                        <div className="text-muted-foreground">{s.email}</div>
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">{s.department}</td>
                      <td className="py-3 pr-4">
                        <Badge tone="teal">{s.role_code}</Badge>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge tone={s.is_active ? "success" : "danger"}>
                          {s.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="py-3 tabular-nums text-muted-foreground">
                        {s.last_login_at ? new Date(s.last_login_at).toLocaleString("en-IN") : "Never"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <div className="mb-4 flex items-center gap-2">
                <Shield className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-semibold">RBAC Role Matrix</h2>
              </div>
              <div className="space-y-3">
                {roles.map((r) => {
                  const rolePerms = perms
                    .filter((p) => p.role_code === r.code)
                    .map((p) => p.permission);
                  return (
                    <div key={r.code} className="rounded-md border border-border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">{r.name}</span>
                        <Badge tone="neutral">{r.code}</Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">{r.description}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {rolePerms.map((perm) => (
                          <span
                            key={perm}
                            className="rounded bg-muted px-2 py-0.5 font-mono text-[10px] text-foreground"
                          >
                            {perm}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card>
              <div className="mb-4 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-semibold">Active Server Sessions ({sessions.length})</h2>
              </div>
              <div className="space-y-2">
                {sessions.slice(0, 12).map((sess) => (
                  <div
                    key={sess.id}
                    className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-foreground">{sess.session_type.toUpperCase()}</span>
                      <span className="ml-2 text-muted-foreground">{sess.role_code}</span>
                    </div>
                    <span className="tabular-nums text-[11px] text-muted-foreground">
                      Exp {new Date(sess.expires_at).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                ))}
                {sessions.length === 0 && (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    No active persisted sessions.
                  </p>
                )}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
