import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Routes that don't require authentication
const publicRoutes = ["/login", "/login/mfa", "/unauthorized", "/verify-email"];

// Onboarding routes for staff setup
const onboardingRoutes = ["/verify-email", "/change-password", "/setup-mfa"];

// Dashboard routes that require authentication
const dashboardRoutes = [
  "/",
  "/users",
  "/orders",
  "/products",
  "/treatments",
  "/pharmacy",
  "/consultations",
  "/questionnaires",
  "/categories",
  "/inventory",
  "/waitlist",
  "/support-tickets",
  "/audit-logs",
  "/feature-flags",
  "/health",
  "/blog",
  ...onboardingRoutes,
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip middleware for static assets, images, and API routes
  if (
    pathname.startsWith("/_next/static") ||
    pathname.startsWith("/_next/image") ||
    pathname.startsWith("/favicon.ico") ||
    pathname.startsWith("/api")
  ) {
    return NextResponse.next();
  }

  // Check if the route is a public route
  const isPublicRoute = publicRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  // If it's a public route, allow access
  if (isPublicRoute) {
    return NextResponse.next();
  }

  // Check if the route is a dashboard route
  const isDashboardRoute = dashboardRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  // If it's not a dashboard route, allow access (e.g., custom 404)
  if (!isDashboardRoute) {
    return NextResponse.next();
  }

  // Check for the API-managed HttpOnly refresh cookie. Role enforcement happens
  // through the API and AuthGuard after the opaque refresh token is exchanged.
  const hasSession = request.cookies.has("refresh_token");

  // If not authenticated, redirect to login
  if (!hasSession) {
    // basePath must be included manually in middleware redirects
    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // If authenticated, allow access
  return NextResponse.next();
}

// Configure which routes the middleware should run on
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!api|_next/static|_next/image|favicon.ico).*)",
  ],
};
