import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { workerPushTokens } from "@/db/schema";
import { requireWorkerAuth } from "@/lib/security/mobile-auth";
import { registerPushTokenSchema } from "../schemas/mobile.schema";

export async function postPushToken(request: Request) {
  const auth = await requireWorkerAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const parsed = registerPushTokenSchema.parse(body);

    await db
      .insert(workerPushTokens)
      .values({
        workerId: auth.session.userId,
        expoPushToken: parsed.expoPushToken,
        platform: parsed.platform,
        deviceName: parsed.deviceName?.trim() || null,
        lastSeenAt: new Date(),
      })
      .onConflictDoUpdate({
        target: workerPushTokens.expoPushToken,
        set: {
          workerId: auth.session.userId,
          platform: parsed.platform,
          deviceName: parsed.deviceName?.trim() || null,
          lastSeenAt: new Date(),
        },
      });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Token push inválido." },
        { status: 400 }
      );
    }
    console.error("[POST /api/mobile/push-token]", err);
    return NextResponse.json({ error: "No se pudo registrar el dispositivo." }, { status: 500 });
  }
}
