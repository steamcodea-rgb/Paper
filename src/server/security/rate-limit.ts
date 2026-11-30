type Entry = { count: number; resetAt: number };

// Temporary per-instance guard. Replace with a shared atomic store before
// enabling public production traffic; serverless instances do not share memory.
const buckets = new Map<string, Entry>();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 8;
const MAX_BUCKETS = 5_000;

export function checkRateLimit(key: string, now = Date.now()) {
  let entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    if (buckets.size >= MAX_BUCKETS) {
      for (const [id, value] of buckets) if (value.resetAt <= now) buckets.delete(id);
      if (buckets.size >= MAX_BUCKETS) buckets.clear();
    }
    entry = { count: 0, resetAt: now + WINDOW_MS };
    buckets.set(key, entry);
  }
  entry.count += 1;
  return { allowed: entry.count <= MAX_REQUESTS, retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
}
