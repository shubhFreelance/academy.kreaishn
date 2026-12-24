import { listPublishedSlugs } from "./queries";

// Used by proxy.ts to send a real 404 status for unknown/draft course slugs
// (with Cache Components a notFound() during streaming can only send 200 + noindex).
// Kept on globalThis because proxy.ts and server actions are separate bundles in the same process;
// admin course saves call invalidatePublishedSlugs() so a new course is reachable immediately.
// shortcut: per-process cache; move to a shared store if we ever run more than one server process.
const TTL_MS = 60_000;
const KEY = Symbol.for("kreaishn.publishedSlugs");
type Cache = { slugs: Set<string>; at: number } | null;
const store = globalThis as unknown as Record<symbol, Cache>;

export async function isPublishedSlug(slug: string): Promise<boolean> {
  const cache = store[KEY];
  if (!cache || Date.now() - cache.at > TTL_MS) {
    try {
      store[KEY] = { slugs: new Set(await listPublishedSlugs()), at: Date.now() };
    } catch {
      return true; // fail open: the page itself still renders not-found for bad slugs
    }
  }
  return store[KEY]!.slugs.has(slug);
}

export function invalidatePublishedSlugs() {
  store[KEY] = null;
}
