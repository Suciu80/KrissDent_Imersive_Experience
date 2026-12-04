export type RateBucket = {
  limit: number;
  windowMs: number;
  hits: Map<string, number[]>;
};

export function createRateBucket(limit: number, windowMs: number): RateBucket {
  return { limit, windowMs, hits: new Map() };
}

export function clientAddressFromHeaders(headerList: { get(name: string): string | null }): string {
  const cloudflare = headerList.get("cf-connecting-ip")?.trim() ?? "";
  const real = headerList.get("x-real-ip")?.trim() ?? "";
  const forwarded = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  return (cloudflare || real || forwarded || "local").slice(0, 80);
}

export function takeRateAttempt(bucket: RateBucket, key: string, now: Date): { allowed: boolean } {
  const cutoff = now.getTime() - bucket.windowMs;
  const recent = (bucket.hits.get(key) ?? []).filter((time) => time > cutoff);
  if (recent.length >= bucket.limit) {
    bucket.hits.set(key, recent);
    return { allowed: false };
  }
  recent.push(now.getTime());
  bucket.hits.set(key, recent);
  return { allowed: true };
}
