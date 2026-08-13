/**
 * Google Sheets-based data layer for the Egypt Eco Observatory.
 * This replaces the MySQL drizzle-based db.ts for organization data.
 * 
 * Architecture:
 * - MySQL still handles users/auth (via template)
 * - Google Sheets handles all organization/profile/private data
 * - Read operations: use gviz endpoint (fast, no auth needed for public sheets)
 * - Write operations: use Google Sheets API v4 (requires API key or service account)
 */

import {
  getOrganizations as gsGetOrgs,
  getProfiles as gsGetProfiles,
  getPrivateData as gsGetPrivate,
  appendToSheet,
  updateSheetRow,
  SHEET_ID,
} from "./googleSheets";

// ===================== TYPE DEFINITIONS =====================

export type EntityCategory = "NGO" | "Eco-Startup" | "Research & Academia" | "Government Body" | "Student Activity";
export type OrgStatus = "Pending" | "Approved" | "Rejected";

export interface SheetOrganization {
  id: number;
  name: string;
  type: EntityCategory;
  governorate: string;
  latitude: number;
  longitude: number;
  foundingYear: number;
  logoUrl: string;
  submitterName: string;
  submitterEmail: string;
  status: OrgStatus;
  createdAt: string;
  updatedAt: string;
  approvedAt: string;
  expiresAt: string;
}

export interface SheetProfile {
  id: number;
  description: string;
  latestAchievements: string;
  website: string;
  contactEmail: string;
  contactPhone: string;
  tags: string;
  challenges: string;
  needs: string;
  projects: string;
  internalNotes: string;
}

// ===================== READ OPERATIONS =====================

function parseNumber(val: string): number | undefined {
  if (!val || val === "") return undefined;
  const num = Number(val);
  return isNaN(num) ? undefined : num;
}

function rowToOrganization(row: Record<string, string>): SheetOrganization | null {
  const id = parseNumber(row.id);
  if (!id) return null;
  return {
    id,
    name: row.name || "",
    type: (row.type || "NGO") as EntityCategory,
    governorate: row.governorate || "",
    latitude: parseNumber(row.latitude) || 0,
    longitude: parseNumber(row.longitude) || 0,
    foundingYear: parseNumber(row.foundingYear) || 0,
    logoUrl: row.logoUrl || "",
    submitterName: row.submitterName || "",
    submitterEmail: row.submitterEmail || "",
    status: (row.status || "Pending") as OrgStatus,
    createdAt: row.createdAt || "",
    updatedAt: row.updatedAt || "",
    approvedAt: row.approvedAt || "",
    expiresAt: row.expiresAt || "",
  };
}

function rowToProfile(row: Record<string, string>): SheetProfile | null {
  const id = parseNumber(row.id);
  if (!id) return null;
  return {
    id,
    description: row.description || "",
    latestAchievements: row.latestAchievements || "",
    website: row.website || "",
    contactEmail: row.contactEmail || "",
    contactPhone: row.contactPhone || "",
    tags: row.tags || "",
    challenges: row.challenges || "",
    needs: row.needs || "",
    projects: row.projects || "",
    internalNotes: row.internalNotes || "",
  };
}

function buildProfileMap(profiles: Record<string, string>[]): Map<string, SheetProfile> {
  const map = new Map<string, SheetProfile>();
  for (const p of profiles) {
    const prof = rowToProfile(p);
    if (prof) {
      map.set(String(prof.id), prof);
    }
  }
  return map;
}

export async function getPublicOrganizations() {
  const orgs = await gsGetOrgs();
  const profiles = await gsGetProfiles();
  const profileMap = buildProfileMap(profiles);

  const now = new Date();
  return orgs
    .map(rowToOrganization)
    .filter((o): o is SheetOrganization =>
      o !== null && o.status === "Approved" && (!o.expiresAt || new Date(o.expiresAt) > now)
    )
    .map(o => ({
      ...o,
      profile: profileMap.get(String(o.id)) || null,
    }));
}

export async function getAllOrganizations(filters?: {
  status?: string;
  type?: string;
  keyword?: string;
}) {
  const orgs = await gsGetOrgs();
  const profiles = await gsGetProfiles();
  const privateData = await gsGetPrivate();
  const profileMap = buildProfileMap(profiles);
  const privateMap = buildProfileMap(privateData);

  let result = orgs
    .map(rowToOrganization)
    .filter((o): o is SheetOrganization => o !== null);

  if (filters?.status) {
    result = result.filter(o => o.status === filters.status);
  }
  if (filters?.type) {
    result = result.filter(o => o.type === filters.type);
  }
  if (filters?.keyword) {
    const kw = filters.keyword.toLowerCase();
    result = result.filter(o => o.name.toLowerCase().includes(kw));
  }

  result.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

  return result.map(o => ({
    ...o,
    profile: profileMap.get(String(o.id)) || null,
    privateData: privateMap.get(String(o.id)) || null,
  }));
}

export async function getOrganizationById(id: number) {
  const orgs = await gsGetOrgs();
  const profiles = await gsGetProfiles();
  const privateData = await gsGetPrivate();

  const orgRow = orgs.find(r => parseNumber(r.id) === id);
  if (!orgRow) return undefined;

  const org = rowToOrganization(orgRow);
  if (!org) return undefined;

  const profileRow = profiles.find(r => parseNumber(r.id) === id);
  const privateRow = privateData.find(r => parseNumber(r.id) === id);

  return {
    ...org,
    profile: profileRow ? rowToProfile(profileRow) || null : null,
    privateData: privateRow ? rowToProfile(privateRow) || null : null,
  };
}

export async function getOrganizationsDueForRenewal(beforeDate: Date) {
  const orgs = await gsGetOrgs();
  const result = orgs
    .map(rowToOrganization)
    .filter((o): o is SheetOrganization =>
      o !== null && o.status === "Approved" && o.expiresAt !== "" && new Date(o.expiresAt) <= beforeDate
    );
  return result;
}

// ===================== WRITE OPERATIONS =====================

async function getNextId(): Promise<number> {
  const orgs = await gsGetOrgs();
  const maxId = orgs.reduce((max, row) => {
    const id = parseNumber(row.id) || 0;
    return id > max ? id : max;
  }, 0);
  return maxId + 1;
}

function formatDate(date: Date): string {
  return date.toISOString().replace("T", " ").substring(0, 19);
}

export async function createOrganization(org: {
  name: string;
  type: EntityCategory;
  foundingYear?: number;
  latitude: number;
  longitude: number;
  governorate?: string;
  submitterName?: string;
  submitterEmail?: string;
}) {
  const id = await getNextId();
  const now = new Date();
  const expiry = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  const values = [
    String(id),
    org.name,
    org.type,
    org.governorate || "",
    String(org.latitude),
    String(org.longitude),
    String(org.foundingYear || ""),
    "",
    org.submitterName || "",
    org.submitterEmail || "",
    "Pending",
    formatDate(now),
    formatDate(now),
    "",
    formatDate(expiry),
  ];

  await appendToSheet("Organizations", values);
  return id;
}

export async function createProfile(organizationId: number, data: {
  description?: string;
  latestAchievements?: string;
  website?: string;
  contactEmail?: string;
  contactPhone?: string;
  tags?: string[];
  challenges?: string;
  needsSupport?: string;
  ongoingProjects?: string;
  internalNotes?: string;
}) {
  const values = [
    String(organizationId),
    data.description || "",
    data.latestAchievements || "",
    data.website || "",
    data.contactEmail || "",
    data.contactPhone || "",
    (data.tags || []).join(","),
    data.challenges || "",
    data.needsSupport || "",
    data.ongoingProjects || "",
    data.internalNotes || "",
  ];

  await appendToSheet("Profiles", values);
  return organizationId;
}

export async function updateOrganizationStatus(id: number, status: OrgStatus) {
  const orgs = await gsGetOrgs();
  const rowIndex = orgs.findIndex(r => parseNumber(r.id) === id);
  if (rowIndex === -1) return false;

  const row = orgs[rowIndex];
  const now = formatDate(new Date());

  const values = [
    row.id, row.name, row.type, row.governorate || "",
    row.latitude, row.longitude, row.foundingYear || "",
    row.logoUrl || "", row.submitterName || "", row.submitterEmail || "",
    status,
    row.createdAt, now,
    status === "Approved" ? now : row.approvedAt || "",
    row.expiresAt,
  ];

  await updateSheetRow("Organizations", rowIndex + 2, values);
  return true;
}

export async function renewOrganization(id: number) {
  const orgs = await gsGetOrgs();
  const rowIndex = orgs.findIndex(r => parseNumber(r.id) === id);
  if (rowIndex === -1) return false;

  const row = orgs[rowIndex];
  const now = new Date();
  const newExpiry = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  const values = [
    row.id, row.name, row.type, row.governorate || "",
    row.latitude, row.longitude, row.foundingYear || "",
    row.logoUrl || "", row.submitterName || "", row.submitterEmail || "",
    row.status,
    row.createdAt, formatDate(now),
    row.approvedAt || "",
    formatDate(newExpiry),
  ];

  await updateSheetRow("Organizations", rowIndex + 2, values);
  return true;
}

export async function deleteOrganization(id: number): Promise<boolean> {
  const result = await updateOrganizationStatus(id, "Rejected");
  return result;
}

export async function updateOrganization(id: number, data: Partial<{
  name: string;
  type: EntityCategory;
  foundingYear: number;
  latitude: number;
  longitude: number;
  governorate: string;
  status: OrgStatus;
  expiresAt: string;
}>) {
  const orgs = await gsGetOrgs();
  const rowIndex = orgs.findIndex(r => parseNumber(r.id) === id);
  if (rowIndex === -1) return false;

  const row = orgs[rowIndex];
  const now = formatDate(new Date());

  const values = [
    row.id,
    data.name ?? row.name,
    data.type ?? row.type,
    data.governorate ?? row.governorate ?? "",
    data.latitude !== undefined ? String(data.latitude) : row.latitude,
    data.longitude !== undefined ? String(data.longitude) : row.longitude,
    data.foundingYear !== undefined ? String(data.foundingYear) : row.foundingYear ?? "",
    row.logoUrl || "",
    row.submitterName || "",
    row.submitterEmail || "",
    data.status ?? row.status,
    row.createdAt, now,
    row.approvedAt || "",
    data.expiresAt ?? row.expiresAt,
  ];

  await updateSheetRow("Organizations", rowIndex + 2, values);
  return true;
}

// ===================== ANALYTICS =====================

export async function getOrganizationCounts() {
  const orgs = await gsGetOrgs();
  const parsed = orgs.map(rowToOrganization).filter((o): o is SheetOrganization => o !== null);

  const byType: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  const byMonth: Record<string, Record<string, number>> = {};

  for (const org of parsed) {
    byType[org.type] = (byType[org.type] || 0) + 1;
    byStatus[org.status] = (byStatus[org.status] || 0) + 1;
    if (org.createdAt) {
      const monthKey = org.createdAt.substring(0, 7);
      if (!byMonth[monthKey]) byMonth[monthKey] = {};
      byMonth[monthKey][org.type] = (byMonth[monthKey][org.type] || 0) + 1;
    }
  }

  const monthList = Object.entries(byMonth)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, types]) => ({ month, ...types }));

  return {
    total: parsed.length,
    byType,
    byStatus,
    byMonth: monthList,
  };
}

export async function getGovernorateCounts() {
  const orgs = await gsGetOrgs();
  const parsed = orgs
    .map(rowToOrganization)
    .filter((o): o is SheetOrganization => o !== null && o.status === "Approved");

  const counts: Record<string, number> = {};
  for (const org of parsed) {
    if (org.governorate) {
      counts[org.governorate] = (counts[org.governorate] || 0) + 1;
    }
  }
  return Object.entries(counts).map(([governorate, count]) => ({ governorate, count }));
}

export { SHEET_ID };
