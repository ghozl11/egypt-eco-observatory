import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, float, json } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// Entity type taxonomy
export type EntityCategory = "NGO" | "Eco-Startup" | "Research & Academia" | "Government Body" | "Student Activity";

/**
 * Organizations table - core entity with location and status
 */
export const organizations = mysqlTable("organizations", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  type: mysqlEnum("type", [
    "NGO",
    "Eco-Startup",
    "Research & Academia",
    "Government Body",
    "Student Activity",
  ]).notNull(),
  foundingYear: int("foundingYear"),
  latitude: float("latitude"),
  longitude: float("longitude"),
  governorate: varchar("governorate", { length: 100 }),
  status: mysqlEnum("status", ["Pending", "Approved", "Rejected"]).default("Pending").notNull(),
  lastRenewed: timestamp("lastRenewed").defaultNow().notNull(),
  expiryDate: timestamp("expiryDate"),
  renewalTaskUid: varchar("renewalTaskUid", { length: 65 }),
  submitterName: varchar("submitterName", { length: 255 }),
  submitterEmail: varchar("submitterEmail", { length: 320 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Organization = typeof organizations.$inferSelect;
export type InsertOrganization = typeof organizations.$inferInsert;

/**
 * Public profiles - displayed on the website
 */
export const publicProfiles = mysqlTable("publicProfiles", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull().references(() => organizations.id),
  description: text("description"),
  latestAchievements: text("latestAchievements"),
  website: varchar("website", { length: 500 }),
  contactEmail: varchar("contactEmail", { length: 320 }),
  contactPhone: varchar("contactPhone", { length: 50 }),
  socialLinks: json("socialLinks"),
  logoUrl: text("logoUrl"),
  tags: json("tags"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PublicProfile = typeof publicProfiles.$inferSelect;
export type InsertPublicProfile = typeof publicProfiles.$inferInsert;

/**
 * Private data - admin access only
 */
export const privateData = mysqlTable("privateData", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull().references(() => organizations.id),
  challenges: text("challenges"),
  needsSupport: text("needsSupport"),
  ongoingProjects: text("ongoingProjects"),
  internalNotes: text("internalNotes"),
  adminReviewNotes: text("adminReviewNotes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PrivateDatum = typeof privateData.$inferSelect;
export type InsertPrivateDatum = typeof privateData.$inferInsert;