export const DEFAULT_TENANT_ID = "00000000-0000-4000-8000-000000000001";
export const OTHER_TENANT_ID = "00000000-0000-4000-8000-000000000002";

export type StaffRoleCode =
  | "SUPER_ADMIN"
  | "RISK_ANALYST"
  | "FRAUD_ANALYST"
  | "COMPLIANCE_AUDITOR"
  | "READ_ONLY_ANALYST";

export type StaffPermission =
  | "customers:read"
  | "recommendations:read"
  | "wellness:read"
  | "wellness:review"
  | "fraud:read"
  | "fraud:manage"
  | "journeys:read"
  | "responsible_ai:read"
  | "audit:read"
  | "staff:manage"
  | "settings:manage"
  | "assistant:read_restricted";

export const ROLE_PERMISSIONS: Record<StaffRoleCode, readonly StaffPermission[]> = {
  SUPER_ADMIN: [
    "customers:read",
    "recommendations:read",
    "wellness:read",
    "wellness:review",
    "fraud:read",
    "fraud:manage",
    "journeys:read",
    "responsible_ai:read",
    "audit:read",
    "staff:manage",
    "settings:manage",
    "assistant:read_restricted",
  ],
  RISK_ANALYST: [
    "customers:read",
    "recommendations:read",
    "wellness:read",
    "wellness:review",
    "journeys:read",
    "responsible_ai:read",
  ],
  FRAUD_ANALYST: [
    "customers:read",
    "fraud:read",
    "fraud:manage",
    "audit:read",
  ],
  COMPLIANCE_AUDITOR: [
    "customers:read",
    "recommendations:read",
    "wellness:read",
    "fraud:read",
    "journeys:read",
    "responsible_ai:read",
    "audit:read",
  ],
  READ_ONLY_ANALYST: [
    "customers:read",
    "recommendations:read",
    "wellness:read",
    "fraud:read",
    "journeys:read",
    "responsible_ai:read",
  ],
};

export function roleHasPermission(
  roleCode: string | undefined,
  permission: StaffPermission
): boolean {
  if (!roleCode) return false;
  const perms = ROLE_PERMISSIONS[roleCode as StaffRoleCode];
  if (!perms) return false;
  return perms.includes(permission);
}
