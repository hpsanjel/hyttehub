/**
 * Sliding-window in-memory rate limiter for auth-sensitive endpoints.
 * Note: In multi-instance serverless deployments (Vercel), each warm instance
 * enforces this limit locally. For distributed strict limits, upgrade to Redis.
 */
interface RateEntry {
  timestamps: number[];
}

const globalStore = globalThis as typeof globalThis & {
  __hyttehubRateLimit?: Map<string, RateEntry>;
};

const store = globalStore.__hyttehubRateLimit ?? new Map<string, RateEntry>();
globalStore.__hyttehubRateLimit = store;

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const entry = store.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    store.set(key, entry);
    return { allowed: false, retryAfterSeconds };
  }

  entry.timestamps.push(now);
  store.set(key, entry);

  // Prune stale keys periodically
  if (store.size > 5000) {
    for (const [k, v] of store.entries()) {
      if (v.timestamps.every((t) => now - t >= windowMs)) {
        store.delete(k);
      }
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}
