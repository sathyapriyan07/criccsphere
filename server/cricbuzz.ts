import {
  isEndpointSupported,
  recordEndpointOutcome,
  resolveEndpointIdFromPath,
} from "./endpointRegistry.js";

const DEFAULT_BASE_URL = "https://cricbuzz-scraper-3nwo.onrender.com";

function getValidatedBaseUrl(): string {
  const raw = process.env.CRICBUZZ_API_URL || DEFAULT_BASE_URL;
  const parsed = new URL(raw);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Invalid CRICBUZZ_API_URL protocol");
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

function clampInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

const BASE_URL = getValidatedBaseUrl();
const BASE_HOST = new URL(BASE_URL).host;

const DEFAULT_TIMEOUT_MS = clampInt(process.env.CRICBUZZ_TIMEOUT_MS, 12_000, 2_000, 45_000);
const DEFAULT_MAX_RETRIES = clampInt(process.env.CRICBUZZ_MAX_RETRIES, 2, 0, 4);
const BREAKER_THRESHOLD = clampInt(process.env.CRICBUZZ_BREAKER_THRESHOLD, 6, 2, 16);
const BREAKER_COOLDOWN_MS = clampInt(process.env.CRICBUZZ_BREAKER_COOLDOWN_MS, 25_000, 5_000, 180_000);
const MAX_CONCURRENT_UPSTREAM = clampInt(process.env.CRICBUZZ_MAX_CONCURRENCY, 2, 1, 8);

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

// Lightweight FIFO semaphore so parallel discovery sweeps do not overwhelm the upstream scraper
let activeUpstreamCount = 0;
const upstreamQueue: (() => void)[] = [];

async function withUpstreamSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeUpstreamCount >= MAX_CONCURRENT_UPSTREAM) {
    await new Promise<void>((resolve) => {
      upstreamQueue.push(resolve);
    });
  }
  activeUpstreamCount += 1;
  try {
    return await fn();
  } finally {
    activeUpstreamCount -= 1;
    const next = upstreamQueue.shift();
    if (next) next();
  }
}

export type UpstreamErrorCode =
  | "UPSTREAM_BAD_REQUEST"
  | "UPSTREAM_UNAUTHORIZED"
  | "UPSTREAM_FORBIDDEN"
  | "UPSTREAM_NOT_FOUND"
  | "UPSTREAM_RATE_LIMITED"
  | "UPSTREAM_INTERNAL_ERROR"
  | "UPSTREAM_BAD_GATEWAY"
  | "UPSTREAM_UNAVAILABLE"
  | "UPSTREAM_TIMEOUT"
  | "UPSTREAM_NETWORK"
  | "UPSTREAM_HTTP"
  | "INVALID_RESPONSE"
  | "ENDPOINT_UNSUPPORTED"
  | "CIRCUIT_OPEN";

function classifyHttpStatus(status: number): {
  code: UpstreamErrorCode;
  message: string;
  responseStatus: number;
  retryable: boolean;
  countsTowardBreaker: boolean;
} {
  switch (status) {
    case 400:
      return {
        code: "UPSTREAM_BAD_REQUEST",
        message: "Invalid request sent to cricket data provider",
        responseStatus: 400,
        retryable: false,
        countsTowardBreaker: false,
      };
    case 401:
      return {
        code: "UPSTREAM_UNAUTHORIZED",
        message: "Unauthorized request to cricket data provider",
        responseStatus: 401,
        retryable: false,
        countsTowardBreaker: false,
      };
    case 403:
      return {
        code: "UPSTREAM_FORBIDDEN",
        message: "Access forbidden by cricket data provider",
        responseStatus: 403,
        retryable: false,
        countsTowardBreaker: false,
      };
    case 404:
      return {
        code: "UPSTREAM_NOT_FOUND",
        message: "Requested cricket resource or endpoint was not found",
        responseStatus: 404,
        retryable: false,
        countsTowardBreaker: false,
      };
    case 429:
      return {
        code: "UPSTREAM_RATE_LIMITED",
        message: "Cricket data provider rate limit reached",
        responseStatus: 429,
        retryable: true,
        countsTowardBreaker: true,
      };
    case 500:
      return {
        code: "UPSTREAM_INTERNAL_ERROR",
        message: "Cricket data provider encountered an internal error",
        responseStatus: 502,
        retryable: true,
        countsTowardBreaker: true,
      };
    case 502:
      return {
        code: "UPSTREAM_BAD_GATEWAY",
        message: "Cricket data provider returned 502 (Bad Gateway)",
        responseStatus: 502,
        retryable: true,
        countsTowardBreaker: true,
      };
    case 503:
      return {
        code: "UPSTREAM_UNAVAILABLE",
        message: "Cricket data provider is temporarily unavailable",
        responseStatus: 503,
        retryable: true,
        countsTowardBreaker: true,
      };
    case 504:
      return {
        code: "UPSTREAM_TIMEOUT",
        message: "Cricket data provider timed out (504)",
        responseStatus: 504,
        retryable: true,
        countsTowardBreaker: true,
      };
    default:
      return {
        code: status >= 500 ? "UPSTREAM_HTTP" : "UPSTREAM_BAD_REQUEST",
        message: `Cricket data provider returned ${status}`,
        responseStatus: status >= 500 ? 502 : status,
        retryable: status >= 500,
        countsTowardBreaker: status >= 500,
      };
  }
}

export class UpstreamError extends Error {
  status: number;
  code: UpstreamErrorCode;
  retryable: boolean;
  retryAfterSeconds?: number;
  upstreamStatus?: number;

  constructor(
    message: string,
    status = 502,
    code: UpstreamErrorCode = "UPSTREAM_HTTP",
    options?: {
      retryable?: boolean;
      retryAfterSeconds?: number;
      upstreamStatus?: number;
    }
  ) {
    super(message);
    this.name = "UpstreamError";
    this.status = status;
    this.code = code;
    this.retryable = options?.retryable ?? status >= 500;
    this.retryAfterSeconds = options?.retryAfterSeconds;
    this.upstreamStatus = options?.upstreamStatus;
  }
}

type CircuitState = "closed" | "open" | "half-open";

interface ProviderTelemetry {
  circuitState: CircuitState;
  consecutiveFailures: number;
  openedAt: number | null;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastStatusCode: number | null;
  lastErrorCode: UpstreamErrorCode | null;
  lastLatencyMs: number | null;
  totalRequests: number;
  totalFailures: number;
  totalRetries: number;
}

const telemetry: ProviderTelemetry = {
  circuitState: "closed",
  consecutiveFailures: 0,
  openedAt: null,
  lastSuccessAt: null,
  lastFailureAt: null,
  lastStatusCode: null,
  lastErrorCode: null,
  lastLatencyMs: null,
  totalRequests: 0,
  totalFailures: 0,
  totalRetries: 0,
};

// Coalesce identical concurrent upstream HTTP requests
const inflightUpstream = new Map<string, Promise<unknown>>();

function logUpstream(
  level: "info" | "warn" | "error",
  event: string,
  meta: Record<string, unknown>
) {
  const entry = {
    ts: new Date().toISOString(),
    scope: "cricbuzz-upstream",
    event,
    providerHost: BASE_HOST,
    ...meta,
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

function recordSuccess(status: number, latencyMs: number) {
  if (telemetry.circuitState !== "closed") {
    logUpstream("info", "circuit_closed", {
      previousState: telemetry.circuitState,
      previousFailures: telemetry.consecutiveFailures,
    });
  }
  telemetry.circuitState = "closed";
  telemetry.consecutiveFailures = 0;
  telemetry.openedAt = null;
  telemetry.lastSuccessAt = new Date().toISOString();
  telemetry.lastStatusCode = status;
  telemetry.lastErrorCode = null;
  telemetry.lastLatencyMs = latencyMs;
}

function recordFailure(
  code: UpstreamErrorCode,
  status: number | null,
  latencyMs: number,
  countsTowardBreaker: boolean
) {
  telemetry.totalFailures += 1;
  telemetry.lastFailureAt = new Date().toISOString();
  telemetry.lastStatusCode = status;
  telemetry.lastErrorCode = code;
  telemetry.lastLatencyMs = latencyMs;

  if (!countsTowardBreaker) return;

  telemetry.consecutiveFailures += 1;
  if (
    telemetry.circuitState === "half-open" ||
    telemetry.consecutiveFailures >= BREAKER_THRESHOLD
  ) {
    telemetry.circuitState = "open";
    telemetry.openedAt = Date.now();
    logUpstream("warn", "circuit_opened", {
      consecutiveFailures: telemetry.consecutiveFailures,
      cooldownMs: BREAKER_COOLDOWN_MS,
      reason: code,
      upstreamStatus: status,
    });
  }
}

function checkCircuit(): { allowed: boolean; retryAfterSeconds: number } {
  if (telemetry.circuitState === "closed") {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (telemetry.circuitState === "open" && telemetry.openedAt !== null) {
    const elapsed = Date.now() - telemetry.openedAt;
    if (elapsed < BREAKER_COOLDOWN_MS) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((BREAKER_COOLDOWN_MS - elapsed) / 1000)),
      };
    }
    telemetry.circuitState = "half-open";
    logUpstream("info", "circuit_half_open", { elapsedMs: elapsed });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function getProviderStatus() {
  let retryAfterSeconds = 0;
  if (telemetry.circuitState === "open" && telemetry.openedAt !== null) {
    retryAfterSeconds = Math.max(
      0,
      Math.ceil((BREAKER_COOLDOWN_MS - (Date.now() - telemetry.openedAt)) / 1000)
    );
  }
  const status: "operational" | "degraded" | "unavailable" =
    telemetry.circuitState === "open"
      ? "unavailable"
      : telemetry.consecutiveFailures > 0 || telemetry.circuitState === "half-open"
        ? "degraded"
        : "operational";

  return {
    status,
    baseHost: BASE_HOST,
    circuitState: telemetry.circuitState,
    consecutiveFailures: telemetry.consecutiveFailures,
    retryAfterSeconds,
    lastSuccessAt: telemetry.lastSuccessAt,
    lastFailureAt: telemetry.lastFailureAt,
    lastStatusCode: telemetry.lastStatusCode,
    lastErrorCode: telemetry.lastErrorCode,
    lastLatencyMs: telemetry.lastLatencyMs,
    totalRequests: telemetry.totalRequests,
    totalFailures: telemetry.totalFailures,
    totalRetries: telemetry.totalRetries,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(headerVal: string | null): number | null {
  if (!headerVal) return null;
  const secs = Number(headerVal);
  if (Number.isFinite(secs) && secs >= 0) {
    return Math.min(secs * 1000, 10_000);
  }
  return null;
}

export interface FetchCricbuzzOptions {
  timeoutMs?: number;
  maxRetries?: number;
  bypassCircuitBreaker?: boolean;
}

async function executeWithRetry<T>(
  url: URL,
  endpointPath: string,
  options?: FetchCricbuzzOptions
): Promise<T> {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRetries = options?.maxRetries ?? DEFAULT_MAX_RETRIES;

  if (!options?.bypassCircuitBreaker) {
    const circuit = checkCircuit();
    if (!circuit.allowed) {
      logUpstream("warn", "request_blocked_circuit_open", {
        endpoint: endpointPath,
        retryAfterSeconds: circuit.retryAfterSeconds,
      });
      throw new UpstreamError(
        `Cricket data provider is temporarily unavailable. Retrying in ${circuit.retryAfterSeconds}s.`,
        503,
        "CIRCUIT_OPEN",
        { retryable: true, retryAfterSeconds: circuit.retryAfterSeconds }
      );
    }
  }

  let lastError: UpstreamError | null = null;
  const safePathWithQuery = `${url.pathname}${url.search}`;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    telemetry.totalRequests += 1;
    if (attempt > 0) telemetry.totalRetries += 1;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const start = Date.now();

    try {
      const response = await fetch(url.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      const durationMs = Date.now() - start;
      clearTimeout(timer);

      if (!response.ok) {
        const status = response.status;
        const info = classifyHttpStatus(status);
        const isRetryable = info.retryable && RETRYABLE_STATUSES.has(status);

        logUpstream(info.countsTowardBreaker ? "error" : "warn", "upstream_http_error", {
          endpoint: endpointPath,
          path: safePathWithQuery,
          status,
          code: info.code,
          durationMs,
          attempt: attempt + 1,
          maxAttempts: maxRetries + 1,
          retryable: isRetryable,
        });

        if (!info.countsTowardBreaker) {
          recordFailure(info.code, status, durationMs, false);
          recordEndpointOutcome(endpointPath, {
            status,
            ok: false,
            durationMs,
            retries: attempt,
            errorMessage: info.message,
            errorCode: info.code,
          });
          throw new UpstreamError(info.message, info.responseStatus, info.code, {
            retryable: false,
            upstreamStatus: status,
          });
        }

        const retryAfterMs = parseRetryAfterMs(response.headers.get("retry-after"));
        lastError = new UpstreamError(info.message, info.responseStatus, info.code, {
          retryable: isRetryable,
          retryAfterSeconds: retryAfterMs ? Math.ceil(retryAfterMs / 1000) : undefined,
          upstreamStatus: status,
        });

        if (isRetryable && attempt < maxRetries) {
          const backoffMs =
            retryAfterMs ??
            Math.min(4_000, 400 * 2 ** attempt) + Math.floor(Math.random() * 180);
          logUpstream("info", "upstream_retry_scheduled", {
            endpoint: endpointPath,
            attempt: attempt + 1,
            delayMs: backoffMs,
            reason: info.code,
          });
          await sleep(backoffMs);
          continue;
        }

        recordFailure(info.code, status, durationMs, info.countsTowardBreaker);
        recordEndpointOutcome(endpointPath, {
          status,
          ok: false,
          durationMs,
          retries: attempt,
          errorMessage: info.message,
          errorCode: info.code,
        });
        throw lastError;
      }

      const contentType = response.headers.get("content-type") || "";
      if (!contentType.toLowerCase().includes("json")) {
        const bodyPreview = (await response.text()).slice(0, 120);
        logUpstream("error", "upstream_invalid_content_type", {
          endpoint: endpointPath,
          status: response.status,
          contentType,
          durationMs,
          preview: bodyPreview,
        });
        recordFailure("INVALID_RESPONSE", response.status, durationMs, true);
        throw new UpstreamError(
          "Cricket data provider returned an unexpected response format",
          502,
          "INVALID_RESPONSE",
          { retryable: true, upstreamStatus: response.status }
        );
      }

      let data: T;
      try {
        data = (await response.json()) as T;
      } catch {
        logUpstream("error", "upstream_json_parse_error", {
          endpoint: endpointPath,
          status: response.status,
          durationMs,
        });
        recordFailure("INVALID_RESPONSE", response.status, durationMs, true);
        throw new UpstreamError(
          "Cricket data provider returned unreadable data",
          502,
          "INVALID_RESPONSE",
          { retryable: true, upstreamStatus: response.status }
        );
      }

      recordSuccess(response.status, durationMs);
      recordEndpointOutcome(endpointPath, {
        status: response.status,
        ok: true,
        durationMs,
        retries: attempt,
      });
      logUpstream("info", "upstream_ok", {
        endpoint: endpointPath,
        status: response.status,
        durationMs,
        attempt: attempt + 1,
      });
      return data;
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof UpstreamError) {
        throw err;
      }
      const durationMs = Date.now() - start;
      const isTimeout = err instanceof Error && err.name === "AbortError";
      const errCode: UpstreamErrorCode = isTimeout ? "UPSTREAM_TIMEOUT" : "UPSTREAM_NETWORK";

      logUpstream("error", isTimeout ? "upstream_timeout" : "upstream_network_error", {
        endpoint: endpointPath,
        path: safePathWithQuery,
        durationMs,
        timeoutMs,
        attempt: attempt + 1,
        maxAttempts: maxRetries + 1,
      });

      lastError = new UpstreamError(
        isTimeout
          ? "Cricket data provider timed out"
          : "Unable to reach cricket data provider",
        isTimeout ? 504 : 502,
        errCode,
        { retryable: true }
      );

      if (attempt < maxRetries) {
        const backoffMs =
          Math.min(4_000, 450 * 2 ** attempt) + Math.floor(Math.random() * 180);
        logUpstream("info", "upstream_retry_scheduled", {
          endpoint: endpointPath,
          attempt: attempt + 1,
          delayMs: backoffMs,
          reason: errCode,
        });
        await sleep(backoffMs);
        continue;
      }

      recordFailure(errCode, null, durationMs, true);
      throw lastError;
    }
  }

  throw (
    lastError ??
    new UpstreamError("Unable to reach cricket data provider", 502, "UPSTREAM_NETWORK", {
      retryable: true,
    })
  );
}

export async function fetchCricbuzz<T = Record<string, unknown>>(
  endpointPath: string,
  params?: Record<string, string | number | undefined | null>,
  options?: FetchCricbuzzOptions
): Promise<T> {
  if (!endpointPath.startsWith("/")) {
    throw new Error("Upstream endpoint path must start with '/'");
  }
  const registeredId = resolveEndpointIdFromPath(endpointPath);
  if (registeredId && !isEndpointSupported(registeredId)) {
    throw new UpstreamError(
      `Endpoint ${endpointPath} is not supported by the cricket data provider`,
      404,
      "ENDPOINT_UNSUPPORTED",
      { retryable: false }
    );
  }
  const url = new URL(`${BASE_URL}${endpointPath}`);
  if (params) {
    for (const [key, val] of Object.entries(params)) {
      if (val !== undefined && val !== null && String(val).trim() !== "") {
        url.searchParams.set(key, String(val));
      }
    }
  }

  const dedupeKey = url.toString();
  const existingInflight = inflightUpstream.get(dedupeKey) as Promise<T> | undefined;
  if (existingInflight) {
    logUpstream("info", "upstream_dedupe_hit", { endpoint: endpointPath });
    return existingInflight;
  }

  const task = withUpstreamSlot(() => executeWithRetry<T>(url, endpointPath, options)).finally(
    () => {
      inflightUpstream.delete(dedupeKey);
    }
  );
  inflightUpstream.set(dedupeKey, task);
  return task;
}

/**
 * Lightweight provider probe used by /api/health?probe=true.
 */
export async function probeProviderHealth(): Promise<{
  reachable: boolean;
  statusCode: number | null;
  latencyMs: number;
  error?: string;
}> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);
  try {
    const res = await fetch(`${BASE_URL}/`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timer);
    const latencyMs = Date.now() - start;
    if (res.ok) {
      recordSuccess(res.status, latencyMs);
      return { reachable: true, statusCode: res.status, latencyMs };
    }
    return {
      reachable: false,
      statusCode: res.status,
      latencyMs,
      error: `HTTP ${res.status}`,
    };
  } catch (err) {
    clearTimeout(timer);
    const latencyMs = Date.now() - start;
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return {
      reachable: false,
      statusCode: null,
      latencyMs,
      error: isTimeout ? "timeout" : "unreachable",
    };
  }
}
