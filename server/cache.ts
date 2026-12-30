interface CacheEntry<T> {
  data: T;
  cachedAt: string;
  expiresAt: number;
  staleUntil: number;
}

const MAX_ENTRIES = 2500;

export class MemoryTtlCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private inflight = new Map<string, Promise<unknown>>();
  private stats = {
    hits: 0,
    misses: 0,
    staleServes: 0,
  };

  private prune() {
    if (this.store.size <= MAX_ENTRIES) return;
    const now = Date.now();
    for (const [k, v] of this.store.entries()) {
      if (v.staleUntil < now) {
        this.store.delete(k);
      }
    }
    while (this.store.size > MAX_ENTRIES) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }
  }

  get<T>(key: string): { value: T; isFresh: boolean; cachedAt: string } | null {
    const entry = this.store.get(key) as CacheEntry<T> | undefined;
    if (!entry) return null;
    const now = Date.now();
    if (now > entry.staleUntil) {
      this.store.delete(key);
      return null;
    }
    return {
      value: entry.data,
      isFresh: now <= entry.expiresAt,
      cachedAt: entry.cachedAt,
    };
  }

  set<T>(key: string, data: T, ttlMs: number, staleExtraMs = 30 * 60 * 1000) {
    this.prune();
    const now = Date.now();
    this.store.set(key, {
      data,
      cachedAt: new Date(now).toISOString(),
      expiresAt: now + ttlMs,
      staleUntil: now + ttlMs + staleExtraMs,
    });
  }

  getStats() {
    return {
      available: this.store.size > 0,
      entryCount: this.store.size,
      inflightCount: this.inflight.size,
      hits: this.stats.hits,
      misses: this.stats.misses,
      staleServes: this.stats.staleServes,
    };
  }

  /**
   * Fetch with TTL cache, in-flight request coalescing, and extended stale fallback on upstream failure.
   */
  async getOrLoad<T>(
    key: string,
    ttlMs: number,
    loader: () => Promise<T>,
    staleExtraMs = 30 * 60 * 1000
  ): Promise<{ data: T; cached: boolean; stale: boolean; cachedAt: string }> {
    const existing = this.get<T>(key);
    if (existing?.isFresh) {
      this.stats.hits += 1;
      return {
        data: existing.value,
        cached: true,
        stale: false,
        cachedAt: existing.cachedAt,
      };
    }

    const pending = this.inflight.get(key) as Promise<T> | undefined;
    if (pending) {
      try {
        const data = await pending;
        this.stats.hits += 1;
        const fresh = this.get<T>(key);
        return {
          data,
          cached: true,
          stale: false,
          cachedAt: fresh?.cachedAt ?? new Date().toISOString(),
        };
      } catch (err) {
        if (existing) {
          this.stats.staleServes += 1;
          return {
            data: existing.value,
            cached: true,
            stale: true,
            cachedAt: existing.cachedAt,
          };
        }
        throw err;
      }
    }

    this.stats.misses += 1;
    const task = loader();
    this.inflight.set(key, task);
    try {
      const data = await task;
      const cachedAt = new Date().toISOString();
      this.set(key, data, ttlMs, staleExtraMs);
      return { data, cached: false, stale: false, cachedAt };
    } catch (err) {
      if (existing) {
        this.stats.staleServes += 1;
        console.warn(
          JSON.stringify({
            ts: new Date().toISOString(),
            scope: "api-cache",
            event: "stale_fallback_served",
            key,
            cachedAt: existing.cachedAt,
          })
        );
        return {
          data: existing.value,
          cached: true,
          stale: true,
          cachedAt: existing.cachedAt,
        };
      }
      throw err;
    } finally {
      this.inflight.delete(key);
    }
  }
}

export const apiCache = new MemoryTtlCache();
