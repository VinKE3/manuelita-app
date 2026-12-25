import { NextResponse } from "next/server";
import { z } from "zod";
import { signPayload } from "@/lib/security/crypto";
import { authLimiter } from "@/lib/security/rate-limit";
import {
  findAnyWorkerByDni,
  touchWorkerLastLogin,
} from "@/features/workers/services/worker.service";
import { mobileLoginSchema } from "../schemas/mobile.schema";

function extractIpFromRequest(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  if (vercelIp) return vercelIp.split(",")[0].trim();
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const ips = forwardedFor.split(",").map((ip) => ip.trim()).filter(Boolean);
    if (ips.length > 0) return ips[ips.length - 1];
  }
  return "127.0.0.1";
}

export async function postMobileLogin(request: Request) {
  try {
    const ip = extractIpFromRequest(request);
    const limit = authLimiter.check(`mobile-login:${ip}`);
    if (!limit.success) {
      return NextResponse.json(
        { error: `Demasiados intentos. Espera ${limit.resetInSeconds} segundos.` },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = mobileLoginSchema.parse(body);

    const worker = await findAnyWorkerByDni(parsed.dni);
    if (!worker) {
      return NextResponse.json(
        {
          code: "NEEDS_REGISTRATION",
          needsRegistration: true,
          error: "Tu DNI aún no está registrado. Completa tus datos para ingresar.",
        },
        { status: 404 }
      );
    }

    if (!worker.isActive) {
      return NextResponse.json(
        {
          code: "WORKER_INACTIVE",
          error: "Tu DNI se encuentra observado o inactivo. Comunícate con Recursos Humanos.",
        },
        { status: 403 }
      );
    }

    await touchWorkerLastLogin(worker.id);

    const token = await signPayload(
      {
        userId: worker.id,
        role: "worker",
        dni: worker.dni,
        fullName: worker.fullName,
      },
      { expiresInSeconds: 60 * 60 * 24 * 30 } // 30 días para app móvil
    );

    return NextResponse.json({
      token,
      worker: {
        id: worker.id,
        dni: worker.dni,
        fullName: worker.fullName,
        phone: worker.phone,
        labor: worker.labor,
        source: worker.source,
        crops: worker.crops,
      },
    });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "DNI inválido." },
        { status: 400 }
      );
    }
    console.error("[POST /api/mobile/auth/login]", err);
    return NextResponse.json({ error: "Error interno del servidor." }, { status: 500 });
  }
}
