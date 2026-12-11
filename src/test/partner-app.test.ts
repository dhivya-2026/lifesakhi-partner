import { describe, it, expect } from "vitest";
import { isAuthorizedPartnerRole } from "../pages/LoginPage";
import { filterReferralsForOrganisation } from "../pages/PartnerDashboardPage";
import {
  canAccessPartnerModule,
  canEditOrganisation,
  canManageWorkforce,
  canRespondRequests,
  resolveEffectiveRole,
} from "../lib/partnerPermissions";
import { parseAndValidateBulkCsv } from "../components/partner/WorkforceModules";
import fs from "node:fs";
import path from "node:path";

describe("lifesakhi-partner — Organisation Isolation, RBAC & Security", () => {
  it("allows only partner roles and rejects customer/saha roles", () => {
    expect(isAuthorizedPartnerRole("partner_admin")).toBe(true);
    expect(isAuthorizedPartnerRole("partner_member")).toBe(true);
    expect(isAuthorizedPartnerRole("customer")).toBe(false);
    expect(isAuthorizedPartnerRole("saha_attendant")).toBe(false);
  });

  it("isolates referrals strictly to the logged-in partner organisation", () => {
    const all = [
      { id: "1", organisation_id: "ORG-A", name: "Ref A" },
      { id: "2", organisation_id: "ORG-B", name: "Ref B" },
    ];
    const orgA = filterReferralsForOrganisation(all, "ORG-A");
    expect(orgA).toHaveLength(1);
    expect(orgA[0].id).toBe("1");
  });

  it("enforces granular partner permissions by role without leaking settlements or org edit rights", () => {
    const wm = resolveEffectiveRole({ permission_role: "workforce_manager" });
    expect(canManageWorkforce(wm)).toBe(true);
    expect(canEditOrganisation(wm)).toBe(false);
    expect(canAccessPartnerModule(wm, "settlements")).toBe(false);
    expect(canAccessPartnerModule(wm, "saha_directory")).toBe(true);

    const fm = resolveEffectiveRole({ permission_role: "finance_manager" });
    expect(canAccessPartnerModule(fm, "settlements")).toBe(true);
    expect(canManageWorkforce(fm)).toBe(false);
    expect(canRespondRequests(fm)).toBe(false);

    const viewer = resolveEffectiveRole({ permission_role: "viewer" });
    expect(canEditOrganisation(viewer)).toBe(false);
    expect(canRespondRequests(viewer)).toBe(false);
  });

  it("never exposes service_role keys in frontend env example", () => {
    const envEx = fs.readFileSync(path.resolve(process.cwd(), ".env.example"), "utf-8");
    expect(envEx).not.toContain("SERVICE_ROLE");
  });
});

describe("lifesakhi-partner — Bulk CSV Validation & Duplicate Detection", () => {
  it("validates required fields and flags duplicate emails and phone numbers per row", () => {
    const csv = [
      "full_name,email,phone,city,qualifications,contract_type,skills,languages",
      "Anitha R,anitha@example.com,9876543210,Bengaluru,GDA,partner_sourced,Mobility,Kannada",
      ",bad-email,123,Chennai,GDA,shg_member,,Tamil",
      "Duplicate Phone,unique2@example.com,9876543210,Chennai,GNM Nurse,partner_sourced,Nursing,Tamil",
    ].join("\n");

    const rows = parseAndValidateBulkCsv(
      csv,
      new Set(["existing@example.com"]),
      new Set(["9876543210"])
    );

    expect(rows).toHaveLength(3);
    expect(rows[0].isDuplicate).toBe(true);
    expect(rows[1].errors).toContain("Missing full_name");
    expect(rows[1].errors).toContain("Invalid email");
    expect(rows[1].errors).toContain("Invalid phone (min 10 digits)");
    expect(rows[2].isDuplicate).toBe(true);
  });
});
