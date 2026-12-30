import type { RequestHandler } from "express";
import { getSupabaseAdminClient } from "../database/supabase.js";

export const requireAdmin: RequestHandler = async (_req, res, next) => {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    res.status(503).json({
      error: "Admin authentication is not configured.",
      code: "SUPABASE_NOT_CONFIGURED",
      retryable: false,
    });
    return;
  }

  const authorization = _req.get("authorization") || "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) {
    res.status(401).json({ error: "Sign in is required.", code: "AUTH_REQUIRED", retryable: false });
    return;
  }

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: "Your session is invalid or expired.", code: "AUTH_INVALID", retryable: false });
      return;
    }

    const isBanned = data.user.banned_until && new Date(data.user.banned_until).getTime() > Date.now();
    if (isBanned) {
      res.status(403).json({ error: "This account is disabled.", code: "ACCOUNT_DISABLED", retryable: false });
      return;
    }

    const { data: adminUser, error: roleError } = await supabase
      .from("admin_users")
      .select("role,created_at")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (roleError) {
      res.status(503).json({ error: "Could not verify administrator access.", code: "ADMIN_LOOKUP_FAILED", retryable: true });
      return;
    }
    if (!adminUser || !["admin", "operator"].includes(adminUser.role)) {
      res.status(403).json({ error: "Administrator access is required.", code: "ADMIN_REQUIRED", retryable: false });
      return;
    }

    const metadataName =
      data.user.user_metadata?.full_name ||
      data.user.user_metadata?.name ||
      data.user.email?.split("@")[0] ||
      "Administrator";
    res.locals.adminUser = {
      id: data.user.id,
      email: data.user.email || "",
      name: String(metadataName),
      role: adminUser.role,
      createdAt: adminUser.created_at || null,
      lastSignInAt: data.user.last_sign_in_at || null,
    };
    next();
  } catch (error) {
    next(error);
  }
};
