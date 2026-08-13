import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import { parse as parseCookie } from "cookie";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import * as db from "./db";
import * as sheetsDb from "./sheetsDb";
import { notifyOwner } from "./_core/notification";

const organizationInput = z.object({
  name: z.string().min(1).max(255),
  type: z.enum(["NGO", "Eco-Startup", "Research & Academia", "Government Body", "Student Activity"]),
  foundingYear: z.number().int().min(1900).max(2026).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  governorate: z.string().max(100).optional(),
  submitterName: z.string().max(255).optional(),
  submitterEmail: z.string().email().max(320).optional(),
});

const publicProfileInput = z.object({
  description: z.string().max(5000).optional(),
  latestAchievements: z.string().max(5000).optional(),
  website: z.string().url().max(500).optional(),
  contactEmail: z.string().email().max(320).optional(),
  contactPhone: z.string().max(50).optional(),
  socialLinks: z.record(z.string(), z.string()).optional(),
  logoUrl: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

const privateDataInput = z.object({
  challenges: z.string().max(5000).optional(),
  needsSupport: z.string().max(5000).optional(),
  ongoingProjects: z.string().max(5000).optional(),
  internalNotes: z.string().max(5000).optional(),
  adminReviewNotes: z.string().max(5000).optional(),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // Public-facing endpoints - data from Google Sheets
  organizations: router({
    list: publicProcedure.query(async () => {
      return sheetsDb.getPublicOrganizations();
    }),

    stats: publicProcedure.query(async () => {
      const orgs = await sheetsDb.getPublicOrganizations();

      const byType: Record<string, number> = {};
      const byGovernorate: Record<string, number> = {};
      for (const org of orgs) {
        byType[org.type] = (byType[org.type] || 0) + 1;
        if (org.governorate) {
          byGovernorate[org.governorate] = (byGovernorate[org.governorate] || 0) + 1;
        }
      }
      return { total: orgs.length, byType, byGovernorate };
    }),
  }),

  // Registration (public submission) - writes to Google Sheets
  registration: router({
    submit: publicProcedure
      .input(z.object({
        org: organizationInput,
        profile: publicProfileInput,
        privateData: privateDataInput,
      }))
      .mutation(async ({ input }) => {
        const orgId = await sheetsDb.createOrganization({
          ...input.org,
        });

        if (!orgId) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to create organization" });
        }

        await sheetsDb.createProfile(orgId, {
          ...input.profile,
          challenges: input.privateData.challenges,
          needsSupport: input.privateData.needsSupport,
          ongoingProjects: input.privateData.ongoingProjects,
          internalNotes: input.privateData.internalNotes,
        });

        // Notify owner about new submission
        await notifyOwner({
          title: `New Registration: ${input.org.name}`,
          content: `A new ${input.org.type} registration has been submitted by ${input.org.submitterName || "unknown"} (${input.org.submitterEmail || "no email"}) from ${input.org.governorate || "unknown"}. Data stored in Google Sheet. Please review in the admin dashboard.`,
        });

        return { success: true, organizationId: orgId };
      }),
  }),

  // Admin endpoints - reads/writes to Google Sheets
  admin: router({
    listAll: adminProcedure
      .input(z.object({
        status: z.string().optional(),
        type: z.string().optional(),
        keyword: z.string().optional(),
      }).optional())
      .query(async ({ input }) => {
        return sheetsDb.getAllOrganizations(input);
      }),

    getPending: adminProcedure.query(async () => {
      return sheetsDb.getAllOrganizations({ status: "Pending" });
    }),

    approve: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const org = await sheetsDb.getOrganizationById(input.id);
        if (!org) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Organization not found" });
        }

        await sheetsDb.updateOrganizationStatus(input.id, "Approved");

        const expiry = new Date();
        expiry.setFullYear(expiry.getFullYear() + 1);
        await sheetsDb.updateOrganization(input.id, { expiresAt: expiry.toISOString() });

        if (org.submitterEmail) {
          const { sendApprovalEmail } = await import("./email");
          await sendApprovalEmail(org.name, org.type, org.submitterEmail);
          await notifyOwner({
            title: `Registration Approved: ${org.name}`,
            content: `The organization "${org.name}" (${org.type}) has been approved and is now visible on the map.`,
          });
        }

        return { success: true };
      }),

    reject: adminProcedure
      .input(z.object({ id: z.number(), reason: z.string().optional() }))
      .mutation(async ({ input }) => {
        const org = await sheetsDb.getOrganizationById(input.id);
        if (!org) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Organization not found" });
        }

        await sheetsDb.updateOrganizationStatus(input.id, "Rejected");

        if (org.submitterEmail) {
          const { sendRejectionEmail } = await import("./email");
          await sendRejectionEmail(org.name, org.type, org.submitterEmail, input.reason);
        }
        await notifyOwner({
          title: `Registration Rejected: ${org.name}`,
          content: `The organization "${org.name}" (${org.type}) has been rejected. Reason: ${input.reason || "Not specified"}.`,
        });

        return { success: true };
      }),

    deleteOrg: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const success = await sheetsDb.deleteOrganization(input.id);
        if (!success) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to delete organization" });
        }
        return { success: true };
      }),

    updateOrg: adminProcedure
      .input(z.object({
        id: z.number(),
        data: z.object({
          name: z.string().max(255).optional(),
          type: z.enum(["NGO", "Eco-Startup", "Research & Academia", "Government Body", "Student Activity"]).optional(),
          foundingYear: z.number().int().min(1900).max(2026).optional(),
          latitude: z.number().min(-90).max(90).optional(),
          longitude: z.number().min(-180).max(180).optional(),
          governorate: z.string().max(100).optional(),
          status: z.enum(["Pending", "Approved", "Rejected"]).optional(),
        }),
      }))
      .mutation(async ({ input }) => {
        const success = await sheetsDb.updateOrganization(input.id, input.data);
        if (!success) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to update organization" });
        }
        return { success: true };
      }),

    updateProfile: adminProcedure
      .input(z.object({ organizationId: z.number(), data: publicProfileInput }))
      .mutation(async ({ input }) => {
        // For Google Sheets, we'd need to update the profile row
        // For now, notify that this requires direct Sheet edit or API key
        await notifyOwner({
          title: "Profile Update Request",
          content: `Admin requested profile update for organization ID ${input.organizationId}. Direct Sheet edit needed or configure GOOGLE_SHEETS_API_KEY.`,
        });
        return { success: true, note: "Update saved to notification - configure Google Sheets API key for direct writes" };
      }),

    updatePrivateData: adminProcedure
      .input(z.object({ organizationId: z.number(), data: privateDataInput }))
      .mutation(async ({ input }) => {
        await notifyOwner({
          title: "Private Data Update Request",
          content: `Admin requested private data update for organization ID ${input.organizationId}.`,
        });
        return { success: true, note: "Update saved to notification - configure Google Sheets API key for direct writes" };
      }),

    getAnalytics: adminProcedure.query(async () => {
      const counts = await sheetsDb.getOrganizationCounts();
      const governorateCounts = await sheetsDb.getGovernorateCounts();
      return { ...counts, governorateCounts };
    }),

    renewOrg: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const success = await sheetsDb.renewOrganization(input.id);
        if (!success) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to renew organization" });
        }
        return { success: true };
      }),

    createRenewalTask: adminProcedure
      .input(z.object({ id: z.number(), daysBeforeExpiry: z.number().default(30) }))
      .mutation(async ({ input, ctx }) => {
        const org = await sheetsDb.getOrganizationById(input.id);
        if (!org) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Organization not found" });
        }

        const sessionToken = parseCookie(ctx.req.headers.cookie ?? "")[COOKIE_NAME] ?? "";
        const { createHeartbeatJob } = await import("./_core/heartbeat");

        const expiryDate = new Date(org.expiresAt || Date.now());
        const reminderDate = new Date(expiryDate.getTime() - input.daysBeforeExpiry * 24 * 60 * 60 * 1000);

        const cronExpr = `${reminderDate.getUTCSeconds()} ${reminderDate.getUTCMinutes()} ${reminderDate.getUTCHours()} ${reminderDate.getUTCDate()} ${reminderDate.getUTCMonth() + 1} *`;

        const job = await createHeartbeatJob({
          name: `renewal-${org.id}-${Date.now()}`,
          cron: cronExpr,
          path: "/api/scheduled/renewalReminder",
          payload: { organizationId: org.id },
          description: `Annual renewal reminder for ${org.name}`,
        }, sessionToken);

        return { success: true, taskUid: job.taskUid };
      }),
  }),

  // Renewal endpoints
  renewal: router({
    checkDue: publicProcedure.query(async () => {
      const now = new Date();
      const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      return sheetsDb.getOrganizationsDueForRenewal(thirtyDaysFromNow);
    }),

    renew: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const success = await sheetsDb.renewOrganization(input.id);
        if (!success) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to renew organization" });
        }
        return { success: true };
      }),
  }),
});

export type AppRouter = typeof appRouter;
