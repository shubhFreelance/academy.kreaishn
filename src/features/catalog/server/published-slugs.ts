import { listPublishedSlugs } from "./queries";

// Used by proxy.ts to send a real 404 status for unknown/draft course slugs
// (with Cache Components a notFound() during streaming can only send 200 + noindex).
// shortcut: per-process memo with a 60 s TTL, so a newly published course can 404 for up to a minute;
// move to a shared cache if we run more than one server process.
const TTL_MS = 60_000;
let cache: { slugs: Set<string>; at: number } | null = null;

export async function isPublishedSlug(slug: string): Promise<boolean> {
  if (!cache || Date.now() - cache.at > TTL_MS) {
    try {
      cache = { slugs: new Set(await listPublishedSlugs()), at: Date.now() };
    } catch {
      return true; // fail open: the page itself still renders not-found for bad slugs
    }
  }
  return cache.slugs.has(slug);
}

export function _resetPublishedSlugs() {
  cache = null;
}
