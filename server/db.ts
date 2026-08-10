import { and, desc, eq, gte, isNotNull, like, lte, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertOrganization, InsertPrivateDatum, InsertPublicProfile, InsertUser, organizations, privateData, publicProfiles, users } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ===================== ORGANIZATION QUERIES =====================

export async function createOrganization(org: InsertOrganization): Promise<number | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.insert(organizations).values(org);
  return result[0]?.insertId;
}

export async function createPublicProfile(profile: InsertPublicProfile): Promise<number | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.insert(publicProfiles).values(profile);
  return result[0]?.insertId;
}

export async function createPrivateData(data: InsertPrivateDatum): Promise<number | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.insert(privateData).values(data);
  return result[0]?.insertId;
}

export async function getPublicOrganizations() {
  const db = await getDb();
  if (!db) return [];
  const orgs = await db
    .select()
    .from(organizations)
    .where(and(eq(organizations.status, "Approved"), gte(organizations.expiryDate, new Date())))
    .orderBy(desc(organizations.createdAt));
  const orgIds = orgs.map(o => o.id);
  if (orgIds.length === 0) return [];
  const profiles = await db
    .select()
    .from(publicProfiles)
    .where(sql`${publicProfiles.organizationId} IN (${orgIds})`);
  const profileMap = new Map(profiles.map(p => [p.organizationId, p]));
  return orgs.map(o => ({
    ...o,
    profile: profileMap.get(o.id),
  }));
}

export async function getAllOrganizations(filters?: { status?: string; type?: string; keyword?: string }) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [];
  if (filters?.status) {
    conditions.push(eq(organizations.status, filters.status as "Pending" | "Approved" | "Rejected"));
  }
  if (filters?.type) {
    conditions.push(eq(organizations.type, filters.type as InsertOrganization["type"]));
  }
  if (filters?.keyword) {
    conditions.push(like(organizations.name, `%${filters.keyword}%`));
  }
  const orgs = conditions.length > 0
    ? await db.select().from(organizations).where(and(...conditions)).orderBy(desc(organizations.createdAt))
    : await db.select().from(organizations).orderBy(desc(organizations.createdAt));
  const orgIds = orgs.map(o => o.id);
  if (orgIds.length === 0) return orgs.map(o => ({ ...o, profile: null, privateData: null }));
  const profiles = await db.select().from(publicProfiles).where(sql`${publicProfiles.organizationId} IN (${orgIds})`);
  const privData = await db.select().from(privateData).where(sql`${privateData.organizationId} IN (${orgIds})`);
  const profileMap = new Map(profiles.map(p => [p.organizationId, p]));
  const privMap = new Map(privData.map(p => [p.organizationId, p]));
  return orgs.map(o => ({
    ...o,
    profile: profileMap.get(o.id) || null,
    privateData: privMap.get(o.id) || null,
  }));
}

export async function getOrganizationById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const orgs = await db.select().from(organizations).where(eq(organizations.id, id)).limit(1);
  const org = orgs[0];
  if (!org) return undefined;
  const profiles = await db.select().from(publicProfiles).where(eq(publicProfiles.organizationId, id)).limit(1);
  const privData = await db.select().from(privateData).where(eq(privateData.organizationId, id)).limit(1);
  return { ...org, profile: profiles[0] || null, privateData: privData[0] || null };
}

export async function updateOrganizationStatus(id: number, status: "Pending" | "Approved" | "Rejected") {
  const db = await getDb();
  if (!db) return false;
  await db.update(organizations)
    .set({ status, updatedAt: new Date() })
    .where(eq(organizations.id, id));
  return true;
}

export async function updateOrganization(id: number, data: Partial<InsertOrganization>) {
  const db = await getDb();
  if (!db) return false;
  await db.update(organizations)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(organizations.id, id));
  return true;
}

export async function updatePublicProfile(organizationId: number, data: Partial<InsertPublicProfile>) {
  const db = await getDb();
  if (!db) return false;
  await db.update(publicProfiles)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(publicProfiles.organizationId, organizationId));
  return true;
}

export async function updatePrivateDataField(organizationId: number, data: Partial<InsertPrivateDatum>) {
  const db = await getDb();
  if (!db) return false;
  await db.update(privateData)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(privateData.organizationId, organizationId));
  return true;
}

export async function deleteOrganization(id: number) {
  const db = await getDb();
  if (!db) return false;
  await db.delete(publicProfiles).where(eq(publicProfiles.organizationId, id));
  await db.delete(privateData).where(eq(privateData.organizationId, id));
  await db.delete(organizations).where(eq(organizations.id, id));
  return true;
}

export async function getOrganizationsDueForRenewal(beforeDate: Date) {
  const db = await getDb();
  if (!db) return [];
  return await db
    .select()
    .from(organizations)
    .where(and(
      eq(organizations.status, "Approved"),
      isNotNull(organizations.expiryDate),
      lte(organizations.expiryDate, beforeDate)
    ));
}

export async function renewOrganization(id: number) {
  const db = await getDb();
  if (!db) return false;
  const expiry = new Date();
  expiry.setFullYear(expiry.getFullYear() + 1);
  await db.update(organizations)
    .set({
      lastRenewed: new Date(),
      expiryDate: expiry,
      updatedAt: new Date(),
    })
    .where(eq(organizations.id, id));
  return true;
}

export async function getOrganizationByRenewalTaskUid(taskUid: string) {
  const db = await getDb();
  if (!db) return undefined;
  const orgs = await db.select().from(organizations)
    .where(eq(organizations.renewalTaskUid, taskUid)).limit(1);
  return orgs[0];
}

export async function updateRenewalTaskUid(id: number, taskUid: string) {
  const db = await getDb();
  if (!db) return false;
  await db.update(organizations)
    .set({ renewalTaskUid: taskUid })
    .where(eq(organizations.id, id));
  return true;
}

// ===================== ANALYTICS QUERIES =====================

export async function getOrganizationCounts() {
  const db = await getDb();
  if (!db) return { total: 0, byType: {}, byStatus: {}, byMonth: [] };
  const orgs = await db.select().from(organizations);
  const byType: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  const byMonth: Record<string, Record<string, number>> = {};
  for (const org of orgs) {
    byType[org.type] = (byType[org.type] || 0) + 1;
    byStatus[org.status] = (byStatus[org.status] || 0) + 1;
    const monthKey = `${org.createdAt.getFullYear()}-${String(org.createdAt.getMonth() + 1).padStart(2, "0")}`;
    if (!byMonth[monthKey]) byMonth[monthKey] = {};
    byMonth[monthKey][org.type] = (byMonth[monthKey][org.type] || 0) + 1;
  }
  const monthList = Object.entries(byMonth)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, types]) => ({ month, ...types }));
  return {
    total: orgs.length,
    byType,
    byStatus,
    byMonth: monthList,
  };
}

export async function getGovernorateCounts() {
  const db = await getDb();
  if (!db) return [];
  const orgs = await db.select().from(organizations)
    .where(eq(organizations.status, "Approved"));
  const counts: Record<string, number> = {};
  for (const org of orgs) {
    if (org.governorate) {
      counts[org.governorate] = (counts[org.governorate] || 0) + 1;
    }
  }
  return Object.entries(counts).map(([governorate, count]) => ({ governorate, count }));
}
