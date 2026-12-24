import "@testing-library/jest-dom/vitest";

// Public env so modules importing @/lib/env load in tests (tests override with vi.stubEnv as needed).
process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://127.0.0.1:54321";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= "test-anon-key";
process.env.NEXT_PUBLIC_SITE_URL ??= "http://localhost:3000";
