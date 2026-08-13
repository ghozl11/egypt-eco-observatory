import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock sheetsDb module (Google Sheets)
vi.mock("./sheetsDb", () => ({
  getPublicOrganizations: vi.fn(async () => []),
  getAllOrganizations: vi.fn(async () => []),
  getOrganizationById: vi.fn(async (id: number) => {
    if (id === 1) {
      return {
        id: 1,
        name: "Test NGO",
        type: "NGO",
        governorate: "Cairo",
        latitude: 30.0444,
        longitude: 31.2357,
        foundingYear: 2020,
        logoUrl: "",
        submitterName: "Test User",
        submitterEmail: "test@example.com",
        status: "Pending",
        createdAt: "2024-01-01 00:00:00",
        updatedAt: "2024-01-01 00:00:00",
        approvedAt: "",
        expiresAt: "2025-01-01 00:00:00",
        profile: { description: "A test NGO" },
        privateData: { internalNotes: null },
      };
    }
    return undefined;
  }),
  createOrganization: vi.fn(async () => 1),
  createProfile: vi.fn(async () => 1),
  updateOrganizationStatus: vi.fn(async () => true),
  updateOrganization: vi.fn(async () => true),
  deleteOrganization: vi.fn(async () => true),
  renewOrganization: vi.fn(async () => true),
  getOrganizationsDueForRenewal: vi.fn(async () => []),
  getOrganizationCounts: vi.fn(async () => ({ total: 5, byType: {}, byStatus: {}, byMonth: [] })),
  getGovernorateCounts: vi.fn(async () => []),
}));

// Mock email
vi.mock("./email", () => ({
  sendApprovalEmail: vi.fn(async () => {}),
  sendRejectionEmail: vi.fn(async () => {}),
}));

// Mock heartbeat
vi.mock("./_core/heartbeat", () => ({
  createHeartbeatJob: vi.fn(async () => ({ taskUid: "test-task-uid" })),
}));

// Mock notification
vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn(async () => {}),
}));

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createContext(overrides: Partial<TrpcContext> = {}): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
    ...overrides,
  };
}

function createAdminContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "admin-user",
    email: "admin@example.com",
    name: "Admin User",
    loginMethod: "manus",
    role: "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("organizations.list (public)", () => {
  it("returns empty array when no approved organizations", async () => {
    const caller = appRouter.createCaller(createContext());
    const result = await caller.organizations.list();
    expect(result).toEqual([]);
  });
});

describe("organizations.stats (public)", () => {
  it("returns stats with total 0 when empty", async () => {
    const caller = appRouter.createCaller(createContext());
    const result = await caller.organizations.stats();
    expect(result).toEqual({ total: 0, byType: {}, byGovernorate: {} });
  });
});

describe("registration.submit (public)", () => {
  it("creates organization with Pending status", async () => {
    const caller = appRouter.createCaller(createContext());
    const result = await caller.registration.submit({
      org: {
        name: "Green Future NGO",
        type: "NGO",
        latitude: 30.0444,
        longitude: 31.2357,
        governorate: "Cairo",
        submitterName: "Test User",
        submitterEmail: "test@example.com",
      },
      profile: {
        description: "We work on environmental sustainability",
        website: "https://greenfuture.org",
      },
      privateData: {
        internalNotes: "Initial submission",
      },
    });
    expect(result.success).toBe(true);
    expect(result.organizationId).toBe(1);
  });
});

describe("admin.getPending (admin only)", () => {
  it("returns pending organizations for admin", async () => {
    const caller = appRouter.createCaller(createAdminContext());
    const result = await caller.admin.getPending();
    expect(Array.isArray(result)).toBe(true);
  });

  it("throws FORBIDDEN for non-admin user", async () => {
    const caller = appRouter.createCaller(createContext());
    await expect(caller.admin.getPending()).rejects.toThrow();
  });
});

describe("admin.approve (admin only)", () => {
  it("approves a pending organization", async () => {
    const caller = appRouter.createCaller(createAdminContext());
    const result = await caller.admin.approve({ id: 1 });
    expect(result.success).toBe(true);
  });

  it("throws NOT_FOUND for nonexistent org", async () => {
    const caller = appRouter.createCaller(createAdminContext());
    await expect(caller.admin.approve({ id: 999 })).rejects.toThrow();
  });
});

describe("admin.reject (admin only)", () => {
  it("rejects a pending organization", async () => {
    const caller = appRouter.createCaller(createAdminContext());
    const result = await caller.admin.reject({ id: 1, reason: "Does not meet criteria" });
    expect(result.success).toBe(true);
  });
});

describe("admin.renewOrg (admin only)", () => {
  it("renews an organization's listing", async () => {
    const caller = appRouter.createCaller(createAdminContext());
    const result = await caller.admin.renewOrg({ id: 1 });
    expect(result.success).toBe(true);
  });
});

describe("renewal.checkDue (public)", () => {
  it("returns organizations due for renewal", async () => {
    const caller = appRouter.createCaller(createContext());
    const result = await caller.renewal.checkDue();
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("renewal.renew (public)", () => {
  it("renews an organization", async () => {
    const caller = appRouter.createCaller(createContext());
    const result = await caller.renewal.renew({ id: 1 });
    expect(result.success).toBe(true);
  });
});
