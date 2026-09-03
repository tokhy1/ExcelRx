import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export const allowedDuringComingSoon = [
  '/',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/waitlist-verify',
];

export function isAllowedDuringComingSoon(pathname: string) {
  return allowedDuringComingSoon.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

// This function can be marked `async` if using `await` inside
export function middleware(request: NextRequest) {
  const isPublicLaunch = process.env.FEATURE_PUBLIC_LAUNCH !== 'false';

  // If public launch is false, redirect everything to the coming soon page (which is currently the home page "/")
  if (!isPublicLaunch && !isAllowedDuringComingSoon(request.nextUrl.pathname)) {
    // Only redirect if it's not a static asset or api call
    if (!request.nextUrl.pathname.startsWith('/_next') && 
        !request.nextUrl.pathname.startsWith('/api') &&
        !request.nextUrl.pathname.startsWith('/favicon')) {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  return NextResponse.next();
}

// See "Matching Paths" below to learn more
export const config = {
  matcher: '/((?!api|_next/static|_next/image|favicon.ico).*)',
}
