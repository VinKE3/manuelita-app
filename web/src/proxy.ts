import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySignedPayload, type SessionPayload } from "@/lib/security/crypto";

const AUTH_PAGES = ["/login", "/register", "/forgot-password"];
const PUBLIC_API_ROUTES = ["/api/public", "/api/health"];
const MOBILE_API_PREFIX = "/api/mobile";
const ADMIN_ROUTES = ["/admin", "/api/admin"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon.ico") ||
    pathname.match(/\.(png|jpg|jpeg|svg|webp|ico)$/)
  ) {
    return NextResponse.next();
  }

  const isPublicApi = PUBLIC_API_ROUTES.some((route) => pathname.startsWith(route));
  const isMobileApi = pathname.startsWith(MOBILE_API_PREFIX);
  const isAuthPage = AUTH_PAGES.some((route) => pathname.startsWith(route));
  const isAdminRoute = ADMIN_ROUTES.some((route) => pathname.startsWith(route));
  const isApiRoute = pathname.startsWith("/api/");

  // 1. APIs públicas y móviles no usan cookies de redirección HTML (móvil autentica con Bearer)
  if (isPublicApi || isMobileApi) {
    return NextResponse.next();
  }

  const sessionCookie = request.cookies.get("session_token")?.value;
  const session = sessionCookie
    ? await verifySignedPayload<SessionPayload>(sessionCookie)
    : { valid: false, data: undefined };

  // 2. Bloquear acceso sin sesión válida a rutas privadas
  if (!session.valid && !isAuthPage) {
    if (isApiRoute) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    const response = NextResponse.redirect(loginUrl);
    if (sessionCookie) response.cookies.delete("session_token");
    return response;
  }

  // 3. Redirigir usuarios autenticados fuera de páginas de autenticación (nunca en rutas API)
  if (session.valid && isAuthPage) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // 4. Verificar rol extraído del payload firmado criptográficamente
  if (isAdminRoute && session.data?.role !== "admin") {
    return NextResponse.json({ error: "Acceso denegado: permisos insuficientes" }, { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
