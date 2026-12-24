import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// The real guard throws outside a React Server environment; Next enforces it at build time.
vi.mock("server-only", () => ({}));

// RTL only auto-cleans with Vitest globals on; unmount between tests explicitly.
afterEach(cleanup);

// Public env so modules importing @/lib/env load in tests (tests override with vi.stubEnv as needed).
process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://127.0.0.1:54321";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= "test-anon-key";
process.env.NEXT_PUBLIC_SITE_URL ??= "http://localhost:3000";
