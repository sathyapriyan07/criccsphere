import express from "express";
import apiRouter from "../server/routes.js";

const app = express();

app.set("trust proxy", 1);
app.use(express.json({ limit: "1mb" }));

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");

  const url = new URL(req.url || "/", "http://localhost");
  const apiPath = url.searchParams.get("__path");
  if (apiPath) {
    url.searchParams.delete("__path");
    req.url = `/api/${apiPath}${url.search}`;
  }

  next();
});

app.use("/api", apiRouter);

export default app;
