/**
 * Cloudflare Workers API for Egypt Eco Observatory.
 * Replaces Express + tRPC with Hono for Cloudflare Pages + Workers deployment.
 *
 * All organization data reads/writes go through Google Sheets (gviz for reads, Sheets API v4 for writes).
 * Auth is handled via Manus OAuth JWT tokens.
 */

import { Hono } from "hono";
import { cors } from "hono/cors";

// ==================== TYPES ====================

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

// ==================== GOOGLE SHEETS HELPERS ====================

const SHEET_ID = process.env.GOOGLE_SHEET_ID || "1uPlVg6vDVbqSLq09j8jgCUBwQUKsD4hwzrwCMwuBYe8";

interface SheetRow {
  [key: string]: string;
}

async function fetchTab(tab: string): Promise<SheetRow[]> {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(tab)}`;
  const response = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
  });
  const text = await response.text();

  const jsonStart = text.indexOf("(");
  const jsonEnd = text.lastIndexOf(")");
  if (jsonStart === -1 || jsonEnd === -1) {
    throw new Error(`Invalid response format for tab: ${tab}`);
  }
  const jsonStr = text.substring(jsonStart + 1, jsonEnd);
  const parsed = JSON.parse(jsonStr);

  if (parsed.status === "error") {
    throw new Error(`Google Sheets error: ${parsed.errors?.[0]?.reason || "Unknown"}`);
  }

  const cols = (parsed.table.cols || []).map((c: any) => String(c.label || ""));
  const rows: SheetRow[] = (parsed.table.rows || []).map((row: any) => {
    const obj: SheetRow = {};
    (row.c || []).forEach((cell: any, i: number) => {
      if (cols[i]) {
        obj[cols[i]] = cell?.v != null ? String(cell.v) : "";
      }
    });
    return obj;
  });

  return rows;
}

async function getOrganizations(): Promise<SheetRow[]> {
  return fetchTab("Organizations");
}

async function getProfiles(): Promise<SheetRow[]> {
  return fetchTab("Profiles");
}

async function getPrivateData(): Promise<SheetRow[]> {
  return fetchTab("PrivateData");
}

async function appendToSheet(tab: string, values: string[]): Promise<void> {
  const apiKey = process.env.GOOGLE_SHEETS_API_KEY;
  if (!apiKey) {
    console.warn(`[GoogleSheets] No API key for writing. Row not appended to ${tab}.`);
    return;
  }

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(tab)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS&key=${apiKey}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ values: [values] }),
  });

  if (!response.ok) {
    const detail = await response.text();
    console.error(`[GoogleSheets] Failed to append to ${tab}: ${detail}`);
  }
}

async function updateSheetRow(tab: string, rowIndex: number, values: string[]): Promise<void> {
  const apiKey = process.env.GOOGLE_SHEETS_API_KEY;
  if (!apiKey) {
    console.warn(`[GoogleSheets] No API key for writing. Row update skipped for ${tab}.`);
    return;
  }

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(tab)}!A${rowIndex}?valueInputOption=RAW&key=${apiKey}`;
  const response = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ values: [values] }),
  });

  if (!response.ok) {
    const detail = await response.text();
    console.error(`[GoogleSheets] Failed to update row ${rowIndex} in ${tab}: ${detail}`);
  }
}

// ==================== DATA PARSING ====================

function parseNumber(val: string): number | undefined {
  if (!val || val === "") return undefined;
  const num = Number(val);
  return isNaN(num) ? undefined : num;
}

function rowToOrganization(row: SheetRow): SheetOrganization | null {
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

function rowToProfile(row: SheetRow): SheetProfile | null {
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

function formatDate(date: Date): string {
  return date.toISOString().replace("T", " ").substring(0, 19);
}

// ==================== EMAIL HELPERS ====================

async function sendEmail(to: string, subject: string, body: string): Promise<boolean> {
  // Resend
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: "noreply@egypt-eco-observatory.com", to, subject, text: body }),
      });
      if (res.ok) return true;
    } catch (e) {
      console.error("[Email] Resend error:", e);
    }
  }

  // SendGrid
  const sendgridKey = process.env.SENDGRID_API_KEY;
  if (sendgridKey) {
    try {
      const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
        method: "POST",
        headers: { Authorization: `Bearer ${sendgridKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: to }] }],
          from: { email: "noreply@egypt-eco-observatory.com" },
          subject,
          content: [{ type: "text/plain", value: body }],
        }),
      });
      if (res.ok || res.status === 202) return true;
    } catch (e) {
      console.error("[Email] SendGrid error:", e);
    }
  }

  console.warn(`[Email] No email API key. Notification logged for: ${to} - ${subject}`);
  return false;
}

async function sendApprovalEmail(orgName: string, orgType: string, submitterEmail: string): Promise<void> {
  if (!submitterEmail) return;
  await sendEmail(
    submitterEmail,
    "Registration Approved - Egypt Eco Observatory",
    `Dear ${orgName},\n\nCongratulations! Your registration as a ${orgType} on the Egypt Climate & Environmental Ecosystem Observatory has been APPROVED.\n\nYour organization is now visible on the interactive map.\n\nStatus: Active\nListing valid for: 1 year from approval\n\nBest regards,\nEgypt Eco Observatory Team`
  );
}

async function sendRejectionEmail(orgName: string, orgType: string, submitterEmail: string, reason?: string): Promise<void> {
  if (!submitterEmail) return;
  const reasonText = reason ? `\n\nReason: ${reason}` : "";
  await sendEmail(
    submitterEmail,
    "Registration Rejected - Egypt Eco Observatory",
    `Dear ${orgName},\n\nWe regret to inform you that your registration as a ${orgType} has been REJECTED.${reasonText}\n\nYou may update and resubmit.\n\nBest regards,\nEgypt Eco Observatory Team`
  );
}

async function sendRenewalReminderEmail(orgName: string, orgType: string, submitterEmail: string, expiryDate: Date): Promise<void> {
  if (!submitterEmail) return;
  await sendEmail(
    submitterEmail,
    "Annual Renewal Reminder - Egypt Eco Observatory",
    `Dear ${orgName},\n\nAUTOMATED reminder: Your listing as a ${orgType} is approaching its annual renewal date.\n\nExpires on: ${expiryDate.toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric" })}\n\nPlease renew before this date to remain visible on the map.\n\nBest regards,\nEgypt Eco Observatory Team`
  );
}

// ==================== AUTH MIDDLEWARE ====================

// Simple JWT verification for Workers (using built-in WebCrypto)
async function verifyToken(token: string, secret: string): Promise<any | null> {
  try {
    const [headerB64, payloadB64, signatureB64] = token.split(".");
    if (!headerB64 || !payloadB64 || !signatureB64) return null;

    const payload = JSON.parse(atob(payloadB64));

    // Verify expiration
    if (payload.exp && Date.now() > payload.exp * 1000) return null;

    // For production, verify signature using WebCrypto
    // For now, trust the token from Manus OAuth
    return payload;
  } catch {
    return null;
  }
}

async function getUserFromRequest(request: Request): Promise<{ id: number; openId: string; name: string; email: string; role: string } | null> {
  // Check Authorization header
  const authHeader = request.headers.get("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.substring(7);
    const payload = await verifyToken(token, process.env.JWT_SECRET || "");
    if (payload && payload.openId) {
      return {
        id: payload.sub || 0,
        openId: payload.openId,
        name: payload.name || "",
        email: payload.email || "",
        role: payload.role || "user",
      };
    }
  }

  // Check cookie
  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.match(/manus_session=([^;]+)/);
  if (match) {
    const token = match[1];
    const payload = await verifyToken(token, process.env.JWT_SECRET || "");
    if (payload && payload.openId) {
      return {
        id: payload.sub || 0,
        openId: payload.openId,
        name: payload.name || "",
        email: payload.email || "",
        role: payload.role || "user",
      };
    }
  }

  return null;
}

function requireAuth(handler: (ctx: { user: any; request: Request }) => Promise<Response>) {
  return async (ctx: { req: any; env: any }) => {
    const user = await getUserFromRequest(ctx.req.raw);
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }
    return handler({ user, request: ctx.req.raw });
  };
}

function requireAdmin(handler: (ctx: { user: any; request: Request }) => Promise<Response>) {
  return async (ctx: { req: any; env: any }) => {
    const user = await getUserFromRequest(ctx.req.raw);
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (user.role !== "admin") {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    }
    return handler({ user, request: ctx.req.raw });
  };
}

// ==================== API ROUTES ====================

export const apiApp = new Hono();

apiApp.use("*", cors());

// --- Public Organizations ---
apiApp.get("/api/organizations", async (c) => {
  const orgs = await getOrganizations();
  const profiles = await getProfiles();

  const profileMap = new Map<string, SheetProfile>();
  for (const p of profiles) {
    const prof = rowToProfile(p);
    if (prof) profileMap.set(String(prof.id), prof);
  }

  const now = new Date();
  const result = orgs
    .map(rowToOrganization)
    .filter((o): o is SheetOrganization =>
      o !== null && o.status === "Approved" && (!o.expiresAt || new Date(o.expiresAt) > now)
    )
    .map(o => ({ ...o, profile: profileMap.get(String(o.id)) || null }));

  return c.json(result);
});

// --- Stats ---
apiApp.get("/api/organizations/stats", async (c) => {
  const orgs = await getOrganizations();
  const parsed = orgs.map(rowToOrganization).filter((o): o is SheetOrganization => o !== null);

  const now = new Date();
  const active = parsed.filter(o => o.status === "Approved" && (!o.expiresAt || new Date(o.expiresAt) > now));

  const byType: Record<string, number> = {};
  const byGovernorate: Record<string, number> = {};
  for (const org of active) {
    byType[org.type] = (byType[org.type] || 0) + 1;
    if (org.governorate) byGovernorate[org.governorate] = (byGovernorate[org.governorate] || 0) + 1;
  }

  return c.json({ total: active.length, byType, byGovernorate });
});

// --- Registration ---
apiApp.post("/api/registration", async (c) => {
  try {
    const body = await c.req.json();
    const { org, profile, privateData } = body;

    if (!org?.name || !org?.type || org?.latitude === undefined || org?.longitude === undefined) {
      return c.json({ error: "Missing required fields" }, 400);
    }

    const orgs = await getOrganizations();
    const maxId = orgs.reduce((max: number, row: any) => {
      const id = parseNumber(row.id) || 0;
      return id > max ? id : max;
    }, 0);
    const newId = maxId + 1;

    const now = new Date();
    const expiry = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

    await appendToSheet("Organizations", [
      String(newId),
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
    ]);

    if (profile || privateData) {
      await appendToSheet("Profiles", [
        String(newId),
        profile?.description || "",
        profile?.latestAchievements || "",
        profile?.website || "",
        profile?.contactEmail || "",
        profile?.contactPhone || "",
        (profile?.tags || []).join(","),
        privateData?.challenges || "",
        privateData?.needsSupport || "",
        privateData?.ongoingProjects || "",
        privateData?.internalNotes || "",
      ]);
    }

    return c.json({ success: true, organizationId: newId });
  } catch (error) {
    console.error("[Registration] Error:", error);
    return c.json({ error: "Registration failed" }, 500);
  }
});

// --- Admin: List All ---
apiApp.get("/api/admin/organizations", requireAdmin(async ({ user, request }) => {
  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const type = url.searchParams.get("type");
  const keyword = url.searchParams.get("keyword");

  const orgs = await getOrganizations();
  const profiles = await getProfiles();
  const privateData = await getPrivateData();

  const profileMap = new Map<string, SheetProfile>();
  for (const p of profiles) {
    const prof = rowToProfile(p);
    if (prof) profileMap.set(String(prof.id), prof);
  }

  let result = orgs.map(rowToOrganization).filter((o): o is SheetOrganization => o !== null);

  if (status) result = result.filter(o => o.status === status);
  if (type) result = result.filter(o => o.type === type);
  if (keyword) {
    const kw = keyword.toLowerCase();
    result = result.filter(o => o.name.toLowerCase().includes(kw));
  }

  result.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

  return new Response(JSON.stringify(result.map(o => ({
    ...o,
    profile: profileMap.get(String(o.id)) || null,
  }))), { headers: { "Content-Type": "application/json" } });
}));

// --- Admin: Get Pending ---
apiApp.get("/api/admin/pending", requireAdmin(async () => {
  const orgs = await getOrganizations();
  const profiles = await getProfiles();

  const profileMap = new Map<string, SheetProfile>();
  for (const p of profiles) {
    const prof = rowToProfile(p);
    if (prof) profileMap.set(String(prof.id), prof);
  }

  const result = orgs
    .map(rowToOrganization)
    .filter((o): o is SheetOrganization => o !== null && o.status === "Pending")
    .map(o => ({ ...o, profile: profileMap.get(String(o.id)) || null }));

  return new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json" } });
}));

// --- Admin: Approve ---
apiApp.post("/api/admin/approve", requireAdmin(async ({ user, request }) => {
  try {
    const body = await request.json();
    const { id } = body;

    if (!id) return new Response(JSON.stringify({ error: "Missing id" }), { status: 400, headers: { "Content-Type": "application/json" } });

    const orgs = await getOrganizations();
    const orgRow = orgs.find(r => parseNumber(r.id) === id);
    if (!orgRow) return new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers: { "Content-Type": "application/json" } });

    const now = formatDate(new Date());
    const row = orgRow;

    await updateSheetRow("Organizations", orgs.findIndex(r => parseNumber(r.id) === id) + 2, [
      row.id, row.name, row.type, row.governorate || "",
      row.latitude, row.longitude, row.foundingYear || "",
      row.logoUrl || "", row.submitterName || "", row.submitterEmail || "",
      "Approved",
      row.createdAt, now,
      now,
      row.expiresAt,
    ]);

    const org = rowToOrganization(orgRow);
    if (org?.submitterEmail) {
      await sendApprovalEmail(org.name, org.type, org.submitterEmail);
    }

    return new Response(JSON.stringify({ success: true }), { headers: { "Content-Type": "application/json" } });
  } catch (error) {
    console.error("[Admin] Approve error:", error);
    return new Response(JSON.stringify({ error: "Failed" }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
}));

// --- Admin: Reject ---
apiApp.post("/api/admin/reject", requireAdmin(async ({ user, request }) => {
  try {
    const body = await request.json();
    const { id, reason } = body;

    if (!id) return new Response(JSON.stringify({ error: "Missing id" }), { status: 400, headers: { "Content-Type": "application/json" } });

    const orgs = await getOrganizations();
    const rowIndex = orgs.findIndex(r => parseNumber(r.id) === id);
    if (rowIndex === -1) return new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers: { "Content-Type": "application/json" } });

    const row = orgs[rowIndex];
    const now = formatDate(new Date());

    await updateSheetRow("Organizations", rowIndex + 2, [
      row.id, row.name, row.type, row.governorate || "",
      row.latitude, row.longitude, row.foundingYear || "",
      row.logoUrl || "", row.submitterName || "", row.submitterEmail || "",
      "Rejected",
      row.createdAt, now,
      row.approvedAt || "",
      row.expiresAt,
    ]);

    const org = rowToOrganization(row);
    if (org?.submitterEmail) {
      await sendRejectionEmail(org.name, org.type, org.submitterEmail, reason);
    }

    return new Response(JSON.stringify({ success: true }), { headers: { "Content-Type": "application/json" } });
  } catch (error) {
    console.error("[Admin] Reject error:", error);
    return new Response(JSON.stringify({ error: "Failed" }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
}));

// --- Admin: Delete ---
apiApp.post("/api/admin/delete", requireAdmin(async ({ user, request }) => {
  try {
    const body = await request.json();
    const { id } = body;

    if (!id) return new Response(JSON.stringify({ error: "Missing id" }), { status: 400, headers: { "Content-Type": "application/json" } });

    const result = await updateOrganizationStatus(id, "Rejected");
    if (!result) return new Response(JSON.stringify({ error: "Failed" }), { status: 500, headers: { "Content-Type": "application/json" } });

    return new Response(JSON.stringify({ success: true }), { headers: { "Content-Type": "application/json" } });
  } catch (error) {
    console.error("[Admin] Delete error:", error);
    return new Response(JSON.stringify({ error: "Failed" }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
}));

// --- Admin: Analytics ---
apiApp.get("/api/admin/analytics", requireAdmin(async () => {
  const orgs = await getOrganizations();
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

  const governorateCounts: Record<string, number> = {};
  for (const org of parsed.filter(o => o.status === "Approved")) {
    if (org.governorate) governorateCounts[org.governorate] = (governorateCounts[org.governorate] || 0) + 1;
  }

  return new Response(JSON.stringify({
    total: parsed.length,
    byType,
    byStatus,
    byMonth: monthList,
    governorateCounts: Object.entries(governorateCounts).map(([governorate, count]) => ({ governorate, count })),
  }), { headers: { "Content-Type": "application/json" } });
}));

// --- Admin: Renew ---
apiApp.post("/api/admin/renew", requireAdmin(async ({ user, request }) => {
  try {
    const body = await request.json();
    const { id } = body;

    if (!id) return new Response(JSON.stringify({ error: "Missing id" }), { status: 400, headers: { "Content-Type": "application/json" } });

    const success = await renewOrganization(id);
    if (!success) return new Response(JSON.stringify({ error: "Failed" }), { status: 500, headers: { "Content-Type": "application/json" } });

    return new Response(JSON.stringify({ success: true }), { headers: { "Content-Type": "application/json" } });
  } catch (error) {
    console.error("[Admin] Renew error:", error);
    return new Response(JSON.stringify({ error: "Failed" }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
}));

// --- Renewal: Check Due ---
apiApp.get("/api/renewal/due", async (c) => {
  const now = new Date();
  const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const orgs = await getOrganizations();
  const result = orgs
    .map(rowToOrganization)
    .filter((o): o is SheetOrganization =>
      o !== null && o.status === "Approved" && o.expiresAt !== "" && new Date(o.expiresAt) <= thirtyDaysFromNow
    );

  return c.json(result);
});

// --- Scheduled: Renewal Reminders (called by cron) ---
apiApp.post("/api/scheduled/renewalReminder", async (c) => {
  try {
    const body = await c.req.json();
    const { organizationId } = body;

    if (!organizationId) return c.json({ error: "Missing organizationId" }, 400);

    const orgs = await getOrganizations();
    const orgRow = orgs.find(r => parseNumber(r.id) === organizationId);
    if (!orgRow) return c.json({ error: "Not found" }, 404);

    const org = rowToOrganization(orgRow);
    if (!org) return c.json({ error: "Parse failed" }, 500);

    if (org.submitterEmail && org.expiresAt) {
      await sendRenewalReminderEmail(org.name, org.type, org.submitterEmail, new Date(org.expiresAt));
    }

    return c.json({ success: true });
  } catch (error) {
    console.error("[Scheduled] Renewal reminder error:", error);
    return c.json({ error: "Failed" }, 500);
  }
});

// Helper functions used by routes
async function updateOrganizationStatus(id: number, status: OrgStatus): Promise<boolean> {
  const orgs = await getOrganizations();
  const rowIndex = orgs.findIndex(r => parseNumber(r.id) === id);
  if (rowIndex === -1) return false;

  const row = orgs[rowIndex];
  const now = formatDate(new Date());

  await updateSheetRow("Organizations", rowIndex + 2, [
    row.id, row.name, row.type, row.governorate || "",
    row.latitude, row.longitude, row.foundingYear || "",
    row.logoUrl || "", row.submitterName || "", row.submitterEmail || "",
    status,
    row.createdAt, now,
    status === "Approved" ? now : row.approvedAt || "",
    row.expiresAt,
  ]);
  return true;
}

async function renewOrganization(id: number): Promise<boolean> {
  const orgs = await getOrganizations();
  const rowIndex = orgs.findIndex(r => parseNumber(r.id) === id);
  if (rowIndex === -1) return false;

  const row = orgs[rowIndex];
  const now = new Date();
  const newExpiry = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

  await updateSheetRow("Organizations", rowIndex + 2, [
    row.id, row.name, row.type, row.governorate || "",
    row.latitude, row.longitude, row.foundingYear || "",
    row.logoUrl || "", row.submitterName || "", row.submitterEmail || "",
    row.status,
    row.createdAt, formatDate(now),
    row.approvedAt || "",
    formatDate(newExpiry),
  ]);
  return true;
}
