import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Next.js 16 deprecated the `middleware.ts` convention (the runbook's name) in
// favor of `proxy.ts`. clerkMiddleware() returns a default-exported handler,
// which is exactly what the proxy convention expects, so it drops in unchanged.
//
// The ingestion endpoint is public: it authenticates via the URL token
// (lead_sources.token -> org_id), never via a Clerk session. Everything else
// requires a signed-in user.
const isPublicRoute = createRouteMatcher(["/api/lead/(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Run on all routes except Next.js internals and static files...
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpg|jpeg|gif|png|svg|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // ...and always run on API routes.
    "/(api|trpc)(.*)",
  ],
};
