import { z } from "zod";
import { cookies } from "next/headers";
import { verifySignedPayload, type SessionPayload, type UserRole } from "./crypto";

export type { SessionPayload, UserRole };

export const SESSION_COOKIE_NAME = "session_token";

export function isAdminRole(role?: UserRole): boolean {
  return role === "admin" || role === "super_admin";
}

export async function getAdminSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) return null;

  const verified = await verifySignedPayload<SessionPayload>(token);
  if (!verified.valid || !verified.data?.userId || !isAdminRole(verified.data.role)) {
    return null;
  }

  return verified.data;
}

export type GuardedResult<TOutput> =
  | { success: true; data: TOutput }
  | { success: false; error: string; details?: unknown };

export async function guardedAction<TInput, TOutput>(options: {
  schema: z.ZodType<TInput>;
  requiredRole?: "admin" | "super_admin";
  action: (data: TInput, ctx: SessionPayload) => Promise<TOutput>;
}): Promise<(rawData: unknown) => Promise<GuardedResult<TOutput>>> {
  return async (rawData: unknown) => {
    try {
      const ctx = await getAdminSession();
      if (!ctx) {
        return { success: false, error: "Sesión inválida o expirada. Inicie sesión nuevamente." };
      }

      if (options.requiredRole === "super_admin" && ctx.role !== "super_admin") {
        return {
          success: false,
          error: "Acceso denegado: esta acción requiere permisos de Super Admin.",
        };
      }

      if (options.requiredRole === "admin" && !isAdminRole(ctx.role)) {
        return { success: false, error: "Permisos insuficientes para realizar esta acción." };
      }

      const parsedData = options.schema.parse(rawData);
      const result = await options.action(parsedData, ctx);
      return { success: true, data: result };
    } catch (err: unknown) {
      if (err instanceof z.ZodError) {
        return {
          success: false,
          error: "Datos de entrada inválidos.",
          details: z.flattenError(err),
        };
      }
      const message =
        err instanceof Error ? err.message : "Error interno al procesar la solicitud.";
      console.error("[Guarded Action Error]:", err);
      return { success: false, error: message };
    }
  };
}
