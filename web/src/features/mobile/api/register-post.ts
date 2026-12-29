import { NextResponse } from "next/server";
import { z } from "zod";
import { signPayload } from "@/lib/security/crypto";
import { authLimiter } from "@/lib/security/rate-limit";
import {
  SelfRegisterError,
  selfRegisterWorker,
} from "@/features/workers/services/worker.service";
import { recordAdminNotification } from "@/features/notifications/services/notification.service";
import { mobileRegisterSchema } from "../schemas/mobile.schema";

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

export async function postMobileRegister(request: Request) {
  try {
    const ip = extractIpFromRequest(request);
    const limit = authLimiter.check(`mobile-register:${ip}`);
    if (!limit.success) {
      return NextResponse.json(
        { error: `Demasiados intentos. Espera ${limit.resetInSeconds} segundos.` },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = mobileRegisterSchema.parse(body);

    const worker = await selfRegisterWorker({
      dni: parsed.dni,
      fullName: parsed.fullName,
      phone: parsed.phone,
      labor: parsed.labor,
      referredByDni: parsed.referredByDni || null,
    });

    const refSuffix = parsed.referredByDni ? ` (referido por DNI ${parsed.referredByDni})` : "";
    await recordAdminNotification({
      type: "worker_registered",
      title: "Nuevo trabajador registrado (App)",
      message: `${worker.fullName} (DNI ${worker.dni} • ${worker.labor ?? "Sin labor"}) se registró desde la app móvil${refSuffix}.`,
      href: "/dashboard/trabajadores",
      workerId: worker.id,
    });

    const token = await signPayload(
      {
        userId: worker.id,
        role: "worker",
        dni: worker.dni,
        fullName: worker.fullName,
      },
      { expiresInSeconds: 60 * 60 * 24 * 30 }
    );

    return NextResponse.json(
      {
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
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    if (err instanceof SelfRegisterError) {
      const status = err.code === "BLOCKED" ? 403 : 409;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Datos de registro inválidos." },
        { status: 400 }
      );
    }
    console.error("[POST /api/mobile/auth/register]", err);
    return NextResponse.json({ error: "No se pudo completar el registro." }, { status: 500 });
  }
}
