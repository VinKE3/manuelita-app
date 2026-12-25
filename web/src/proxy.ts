import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySignedPayload, type SessionPayload } from "@/lib/security/crypto";

const AUTH_PAGES = ["/login"];
const PUBLIC_PAGES = ["/descargar"];
const PUBLIC_API_ROUTES = ["/api/public", "/api/health"];
const MOBILE_API_PREFIX = "/api/mobile";
const SUPER_ADMIN_PAGES = ["/dashboard/admins"];

function isAdmin(role?: SessionPayload["role"]): boolean {
  return role === "admin" || role === "super_admin";
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon.ico") ||
    pathname.match(/\.(png|jpg|jpeg|svg|webp|ico)$/)
  ) {
    return NextResponse.next();
  }

  const isPublicPage = PUBLIC_PAGES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
  const isPublicApi = PUBLIC_API_ROUTES.some((route) => pathname.startsWith(route));
  const isMobileApi = pathname.startsWith(MOBILE_API_PREFIX);
  const isAuthPage = AUTH_PAGES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
  const isApiRoute = pathname.startsWith("/api/");
  const isSuperAdminPage = SUPER_ADMIN_PAGES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  // 1. Páginas públicas (/descargar), APIs públicas y móviles no requieren sesión admin
  if (isPublicPage || isPublicApi || isMobileApi) {
    return NextResponse.next();
  }

  const sessionCookie = request.cookies.get("session_token")?.value;
  const session = sessionCookie
    ? await verifySignedPayload<SessionPayload>(sessionCookie)
    : { valid: false, data: undefined };

  const hasValidAdminSession = session.valid && isAdmin(session.data?.role);

  // 2. Raíz del sitio: redirigir según sesión
  if (pathname === "/") {
    return NextResponse.redirect(
      new URL(hasValidAdminSession ? "/dashboard/trabajadores" : "/login", request.url)
    );
  }

  // 3. Bloquear acceso sin sesión admin válida a rutas privadas
  if (!hasValidAdminSession && !isAuthPage) {
    if (isApiRoute) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    if (pathname.startsWith("/dashboard")) {
      loginUrl.searchParams.set("redirect", pathname);
    }
    const response = NextResponse.redirect(loginUrl);
    if (sessionCookie) response.cookies.delete("session_token");
    return response;
  }

  // 4. Redirigir administradores autenticados fuera de /login
  if (hasValidAdminSession && isAuthPage) {
    return NextResponse.redirect(new URL("/dashboard/trabajadores", request.url));
  }

  // 5. Restringir /dashboard/admins solo a super_admin
  if (isSuperAdminPage && session.data?.role !== "super_admin") {
    return NextResponse.redirect(new URL("/dashboard/trabajadores", request.url));
  }

  // 6. Restringir /api/admin a roles admin / super_admin
  if (pathname.startsWith("/api/admin") && !hasValidAdminSession) {
    return NextResponse.json({ error: "Acceso denegado: permisos insuficientes" }, { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
