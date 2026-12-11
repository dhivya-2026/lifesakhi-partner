export type PartnerNavId =
  | "dashboard"
  | "org_profile"
  | "branches"
  | "verification"
  | "members"
  | "saha_directory"
  | "register_saha"
  | "availability"
  | "training"
  | "requests"
  | "proposals"
  | "deployments"
  | "activity"
  | "analytics"
  | "settlements"
  | "notifications"
  | "support"
  | "settings";

export type PartnerPermissionRole =
  | "owner"
  | "partner_admin"
  | "workforce_manager"
  | "operations_coordinator"
  | "finance_manager"
  | "viewer";

export function resolveEffectiveRole(memberRow: any): PartnerPermissionRole {
  if (!memberRow) return "viewer";
  const pr = memberRow.permission_role;
  if (
    pr === "owner" ||
    pr === "partner_admin" ||
    pr === "workforce_manager" ||
    pr === "operations_coordinator" ||
    pr === "finance_manager" ||
    pr === "viewer"
  ) {
    return pr;
  }
  return memberRow.member_role === "partner_admin" ? "partner_admin" : "viewer";
}

export function canAccessPartnerModule(
  role: PartnerPermissionRole,
  moduleId: PartnerNavId
): boolean {
  if (role === "owner" || role === "partner_admin") return true;
  if (role === "workforce_manager") {
    return [
      "dashboard",
      "org_profile",
      "branches",
      "saha_directory",
      "register_saha",
      "availability",
      "training",
      "requests",
      "proposals",
      "deployments",
      "activity",
      "analytics",
      "notifications",
      "support",
      "settings",
    ].includes(moduleId);
  }
  if (role === "operations_coordinator") {
    return [
      "dashboard",
      "branches",
      "saha_directory",
      "availability",
      "requests",
      "proposals",
      "deployments",
      "activity",
      "analytics",
      "notifications",
      "support",
      "settings",
    ].includes(moduleId);
  }
  if (role === "finance_manager") {
    return [
      "dashboard",
      "org_profile",
      "analytics",
      "settlements",
      "notifications",
      "support",
      "settings",
    ].includes(moduleId);
  }
  // viewer
  return ["dashboard", "org_profile", "saha_directory", "analytics", "notifications", "settings"].includes(
    moduleId
  );
}

export function canEditOrganisation(role: PartnerPermissionRole): boolean {
  return role === "owner" || role === "partner_admin";
}

export function canManageWorkforce(role: PartnerPermissionRole): boolean {
  return role === "owner" || role === "partner_admin" || role === "workforce_manager";
}

export function canRespondRequests(role: PartnerPermissionRole): boolean {
  return (
    role === "owner" ||
    role === "partner_admin" ||
    role === "workforce_manager" ||
    role === "operations_coordinator"
  );
}
