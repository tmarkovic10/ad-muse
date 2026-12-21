import { clerkMiddleware } from "@clerk/nextjs/server";

// The optimistic gate (prompts/03-auth.md). Every page except these sends a signed-out
// visitor to /sign-in with a real 307, before anything renders. requireWorkspace() in
// lib/auth.ts is still the check that data access relies on.
const PUBLIC_PATHS = ["/sign-in", "/sign-up", "/pricing"];

function isPublic(pathname: string) {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export default clerkMiddleware(async (auth, request) => {
  if (!isPublic(request.nextUrl.pathname)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
