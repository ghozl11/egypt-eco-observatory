import { Hono } from "hono";
import { serveStatic } from "hono/cloudflare-pages";
import { apiApp } from "./worker-api";

const app = new Hono();

// Mount API routes
app.route("/", apiApp);

// Serve static files for all other routes
app.use("/*", serveStatic({ root: "./" }));

export default app;
