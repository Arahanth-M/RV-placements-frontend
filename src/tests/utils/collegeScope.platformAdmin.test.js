import { describe, it, expect } from "vitest";
import {
  CAMPUS_ADMIN_SITES,
  canAccessRvceTenant,
  canAccessGeneralTenant,
  getAppHomePathForUser,
  getProductHomePathForUser,
  isPlatformAdminUser,
  isOnboardedInstitutionUser,
} from "../../utils/collegeScope.js";

describe("platform admin tenant access", () => {
  const owner = {
    email: "owner@gmail.com",
    isSuperAdmin: true,
    adminScope: "platform",
  };
  const rvceStudent = { email: "student@rvce.edu.in" };
  const generalStudent = { email: "student@gmail.com" };

  it("detects platform owners from JWT claims", () => {
    expect(isPlatformAdminUser(owner)).toBe(true);
    expect(isPlatformAdminUser(rvceStudent)).toBe(false);
  });

  it("lets platform owners enter both shells", () => {
    expect(canAccessRvceTenant(owner)).toBe(true);
    expect(canAccessGeneralTenant(owner)).toBe(true);
    expect(isOnboardedInstitutionUser(owner)).toBe(false);
    expect(getAppHomePathForUser(owner)).toBe("/general/admin/dashboard");
    expect(getProductHomePathForUser(owner)).toBe("/general");
    expect(getProductHomePathForUser(null)).toBe("/");
  });

  it("lists RVCE as the only campus admin platform for now", () => {
    expect(CAMPUS_ADMIN_SITES).toEqual([
      expect.objectContaining({
        id: "rvce",
        name: "RVCE",
        href: "/rvce/admin/dashboard",
      }),
    ]);
  });

  it("sends RVCE students and general students to /general", () => {
    expect(canAccessRvceTenant(rvceStudent)).toBe(false);
    expect(canAccessGeneralTenant(rvceStudent)).toBe(true);
    expect(getAppHomePathForUser(rvceStudent)).toBe("/general");
    expect(getProductHomePathForUser(rvceStudent)).toBe("/general");
    expect(canAccessRvceTenant(generalStudent)).toBe(false);
    expect(canAccessGeneralTenant(generalStudent)).toBe(true);
    expect(getAppHomePathForUser(generalStudent)).toBe("/general");
    expect(getProductHomePathForUser(generalStudent)).toBe("/general");
  });

  it("keeps every non-platform-admin account out of the campus shell", () => {
    const notOnRoster = { email: "staff@rvce.edu.in", campusAccess: false };
    expect(canAccessRvceTenant(notOnRoster)).toBe(false);
    expect(isOnboardedInstitutionUser(notOnRoster)).toBe(false);
    expect(canAccessGeneralTenant(notOnRoster)).toBe(true);
    expect(getAppHomePathForUser(notOnRoster)).toBe("/general");

    expect(canAccessRvceTenant({ email: "s@rvce.edu.in", campusAccess: true })).toBe(false);
    expect(canAccessRvceTenant({ email: "s@rvce.edu.in", campusAccess: null })).toBe(false);
    expect(canAccessRvceTenant({ email: "s@gmail.com", campusAccess: true })).toBe(false);
    expect(canAccessRvceTenant({ ...owner, campusAccess: false })).toBe(true);
  });

  it("keeps an active test email on the public platform", () => {
    const testEmail = {
      email: "student@rvce.edu.in",
      testEmailAccess: { active: true },
    };
    expect(isOnboardedInstitutionUser(testEmail)).toBe(false);
    expect(canAccessRvceTenant(testEmail)).toBe(false);
    expect(canAccessGeneralTenant(testEmail)).toBe(true);
    expect(getAppHomePathForUser(testEmail)).toBe("/general");
  });
});
