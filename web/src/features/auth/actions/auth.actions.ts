"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/env";
import { signPayload } from "@/lib/security/crypto";
import { getClientIp } from "@/lib/security/get-client-ip";
import { authLimiter } from "@/lib/security/rate-limit";
import { SESSION_COOKIE_NAME } from "@/lib/security/action-guard";
import { adminLoginSchema } from "../schemas/login.schema";
import { authenticateAdmin } from "../services/auth.service";

export type LoginActionResult =
  | { success: true; redirectTo: string }
  | { success: false; error: string };

export async function loginAdminAction(rawData: unknown): Promise<LoginActionResult> {
  try {
    const ip = await getClientIp();
    const limit = authLimiter.check(`admin-login:${ip}`);
    if (!limit.success) {
      return {
        success: false,
        error: `Demasiados intentos. Espera ${limit.resetInSeconds} segundos.`,
      };
    }

    const parsed = adminLoginSchema.parse(rawData);
    const admin = await authenticateAdmin(parsed.email, parsed.password);

    if (!admin) {
      return { success: false, error: "Correo o contraseña incorrectos, o cuenta inactiva." };
    }

    const token = await signPayload(
      {
        userId: admin.id,
        role: admin.role,
        email: admin.email,
        fullName: admin.fullName,
      },
      { expiresInSeconds: 60 * 60 * 24 * 7 }
    );

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return { success: true, redirectTo: "/dashboard/trabajadores" };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return { success: false, error: err.issues[0]?.message ?? "Datos inválidos." };
    }
    console.error("[loginAdminAction]", err);
    return {
      success: false,
      error: "No se pudo iniciar sesión. Verifica la conexión con la base de datos.",
    };
  }
}

export async function logoutAdminAction() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  redirect("/login");
}
