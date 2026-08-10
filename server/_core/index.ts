import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // Scheduled renewal reminder route
  app.post("/api/scheduled/renewalReminder", async (req, res) => {
    try {
      const { sdk: authSdk } = await import("./sdk");
      const user = await authSdk.authenticateRequest(req);
      if (!user.isCron || !user.taskUid) {
        return res.status(403).json({ error: "cron-only" });
      }

      const db = await import("../db");
      const org = await db.getOrganizationByRenewalTaskUid(user.taskUid);
      if (!org) {
        return res.json({ ok: true, skipped: "orphan" });
      }

      // Send renewal reminder to submitter via email
      const { sendRenewalReminderEmail } = await import("../email");
      if (org.submitterEmail && org.expiryDate) {
        await sendRenewalReminderEmail(org.name, org.type, org.submitterEmail, org.expiryDate);
      }

      // Also notify owner for logging
      const { notifyOwner } = await import("./notification");
      await notifyOwner({
        title: `Annual Renewal Reminder: ${org.name}`,
        content: `The organization "${org.name}" (${org.type}) is due for annual renewal. Their listing expires on ${org.expiryDate?.toLocaleDateString() || "unknown"}. Submitter email: ${org.submitterEmail || "not provided"}.`,
      });

      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({
        error: String(error),
        stack: error instanceof Error ? error.stack : undefined,
        context: { url: req.originalUrl, taskUid: req.body?.taskUid },
        timestamp: new Date().toISOString(),
      });
    }
  });

  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
