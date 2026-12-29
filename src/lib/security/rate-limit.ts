const buckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 40,
  windowMs = 60_000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const prev = (buckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (prev.length >= maxRequests) {
    buckets.set(key, prev);
    return { allowed: false, remaining: 0 };
  }
  prev.push(now);
  buckets.set(key, prev);
  return { allowed: true, remaining: maxRequests - prev.length };
}
