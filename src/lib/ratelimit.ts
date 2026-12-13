// Limiteur en mémoire (fenêtre fixe). Suffisant pour une instance unique ;
// en serverless multi-instances, remplacer par Upstash Redis (@upstash/ratelimit).
const hits = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  h.count++;
  return h.count <= limit;
}
