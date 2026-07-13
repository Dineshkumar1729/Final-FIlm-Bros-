import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { UserRole } from "@/types";

// ── Routes that require auth ──────────────────────────────────
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/leads",
  "/appointments",
  "/calls",
  "/customers",
  "/analytics",
  "/campaigns",
  "/voice",
  "/approvals",
  "/settings",
];

// ── Routes that are always public ─────────────────────────────
const PUBLIC_ROUTES = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/invite",
];

// ── Role-based route guards ───────────────────────────────────
const ROLE_GUARDS: Record<string, UserRole[]> = {
  "/analytics":  ["admin", "manager"],
  "/approvals":  ["admin", "manager"],
  "/settings":   ["admin"],
  "/campaigns":  ["admin", "manager"],
  "/voice":      ["admin", "manager"],
};

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const pathname = request.nextUrl.pathname;

  // ── Skip middleware for static files & API routes ─────────
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/api/webhook") // Webhooks are publicly accessible
  ) {
    return supabaseResponse;
  }

  // ── Refresh session ───────────────────────────────────────
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix),
  );
  const isPublic = PUBLIC_ROUTES.some((route) => pathname.startsWith(route));

  // ── Redirect unauthenticated users ───────────────────────
  if (isProtected && !user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // ── Redirect authenticated users away from auth pages ────
  if (isPublic && user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/dashboard";
    return NextResponse.redirect(redirectUrl);
  }

  // ── Role-based access control ─────────────────────────────
  if (user && isProtected) {
    const userRole = user.user_metadata?.role as UserRole | undefined;

    for (const [routePrefix, allowedRoles] of Object.entries(ROLE_GUARDS)) {
      if (
        pathname.startsWith(routePrefix) &&
        (!userRole || !allowedRoles.includes(userRole))
      ) {
        const redirectUrl = request.nextUrl.clone();
        redirectUrl.pathname = "/dashboard";
        redirectUrl.searchParams.set("error", "insufficient_permissions");
        return NextResponse.redirect(redirectUrl);
      }
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico, images, fonts
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
