import express from "express";
import http from "http";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import apiRouter from "./server/routes.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";
const disableHmr = process.env.DISABLE_HMR === "true";

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "1mb" }));

  // Basic security headers appropriate for iframe preview
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
  });

  // Backend API Gateway
  app.use("/api", apiRouter);

  // Explicit http.Server so Vite HMR WebSocket attaches directly to the same
  // server and port in middlewareMode (avoids orphan port 24678 failures behind proxies).
  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const appUrl = process.env.APP_URL || "";
    const isRemoteHttps = appUrl.startsWith("https://");

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr
          ? false
          : {
              server: httpServer,
              ...(isRemoteHttps ? { protocol: "wss", clientPort: 443 } : {}),
            },
        watch: disableHmr ? null : {},
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.resolve(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: "server",
        event: "listening",
        port: PORT,
        mode: isProduction ? "production" : "development",
        hmr: isProduction || disableHmr ? "disabled" : "attached-to-http-server",
      })
    );
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
