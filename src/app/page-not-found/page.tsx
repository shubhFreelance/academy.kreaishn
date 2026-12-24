import { notFound } from "next/navigation";

// Static 404 target for proxy.ts rewrites. notFound() runs during the build-time prerender,
// so the response keeps a real 404 status (a request-time notFound() can only send 200).
export default function PageNotFound() {
  notFound();
}
