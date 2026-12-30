import axios from "axios";

const envBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
const API_BASE_URL = envBase ? envBase.replace(/\/+$/, "") : "/api";

export interface DataFreshness {
  cacheState: "hit" | "miss" | "stale" | null;
  stale: boolean;
  cachedAt: string | null;
  providerState: "operational" | "degraded" | "unavailable" | null;
}

export class ApiError extends Error {
  status?: number;
  code?: string;
  retryable: boolean;
  providerState?: string;
  retryAfterSeconds?: number | null;

  constructor(
    message: string,
    options?: {
      status?: number;
      code?: string;
      retryable?: boolean;
      providerState?: string;
      retryAfterSeconds?: number | null;
    }
  ) {
    super(message);
    this.name = "ApiError";
    this.status = options?.status;
    this.code = options?.code;
    this.retryable = options?.retryable ?? true;
    this.providerState = options?.providerState;
    this.retryAfterSeconds = options?.retryAfterSeconds ?? null;
  }
}

const freshnessMap = new Map<string, DataFreshness>();

function buildKey(url?: string, params?: Record<string, unknown>): string {
  const path = (url || "").split("?")[0];
  if (!params || Object.keys(params).length === 0) return path;
  const qs = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && String(v) !== "")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${String(v)}`)
    .join("&");
  return qs ? `${path}?${qs}` : path;
}

export function getDataFreshness(
  url: string,
  params?: Record<string, unknown>
): DataFreshness | null {
  return freshnessMap.get(buildKey(url, params)) ?? null;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20_000,
  headers: {
    Accept: "application/json",
  },
});

apiClient.interceptors.response.use(
  (response) => {
    const cacheHeader = String(response.headers?.["x-cache-state"] || "").toLowerCase();
    const cachedAt = response.headers?.["x-cache-timestamp"]
      ? String(response.headers["x-cache-timestamp"])
      : null;
    const providerRaw = String(response.headers?.["x-provider-state"] || "").toLowerCase();

    const cacheState =
      cacheHeader === "stale" || cacheHeader === "hit" || cacheHeader === "miss"
        ? cacheHeader
        : null;
    const providerState =
      providerRaw === "operational" ||
      providerRaw === "degraded" ||
      providerRaw === "unavailable"
        ? providerRaw
        : null;

    const key = buildKey(response.config.url, response.config.params as Record<string, unknown> | undefined);
    if (key) {
      freshnessMap.set(key, {
        cacheState,
        stale: cacheState === "stale",
        cachedAt,
        providerState,
      });
    }

    return response.data;
  },
  (error) => {
    const data = error.response?.data;
    const status = error.response?.status as number | undefined;
    const serverMessage = data?.error ?? data?.message;
    const message =
      (typeof serverMessage === "string" && serverMessage) ||
      (typeof serverMessage?.message === "string" && serverMessage.message) ||
      (error.code === "ECONNABORTED"
        ? "Request timed out while loading cricket data."
        : error.message) ||
      "Unable to load cricket data";

    return Promise.reject(
      new ApiError(message, {
        status,
        code: typeof data?.code === "string" ? data.code : undefined,
        retryable: typeof data?.retryable === "boolean" ? data.retryable : status === undefined || status >= 500 || status === 429,
        providerState: typeof data?.providerState === "string" ? data.providerState : undefined,
        retryAfterSeconds:
          typeof data?.retryAfterSeconds === "number" ? data.retryAfterSeconds : null,
      })
    );
  }
);
