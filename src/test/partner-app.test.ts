import { describe, it, expect } from "vitest";
import { isAuthorizedPartnerRole } from "../pages/LoginPage";
import { filterReferralsForOrganisation } from "../pages/PartnerDashboardPage";
import fs from "node:fs";
import path from "node:path";

describe("lifesakhi-partner — Organisation Isolation & Security", () => {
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

  it("never exposes service_role keys in frontend env example", () => {
    const envEx = fs.readFileSync(path.resolve(process.cwd(), ".env.example"), "utf-8");
    expect(envEx).not.toContain("SERVICE_ROLE");
  });
});
