import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/security/action-guard";
import { patchNotificationSchema } from "../schemas/notification.schema";
import {
  clearReadNotifications,
  listAdminNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../services/notification.service";

export async function patchAdminNotifications(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = patchNotificationSchema.parse(body);

    if (parsed.action === "mark_all_read") {
      await markAllNotificationsRead();
    } else if (parsed.action === "mark_read") {
      await markNotificationRead(parsed.id);
    } else if (parsed.action === "clear_read") {
      await clearReadNotifications();
    }

    const payload = await listAdminNotifications(40);
    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Solicitud inválida." },
        { status: 400 }
      );
    }
    console.error("[PATCH /api/admin/notifications]", err);
    return NextResponse.json(
      { error: "No se pudo actualizar las notificaciones." },
      { status: 500 }
    );
  }
}
