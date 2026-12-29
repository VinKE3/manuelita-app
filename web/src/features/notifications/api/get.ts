import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/security/action-guard";
import { listAdminNotifications } from "../services/notification.service";

export async function getAdminNotifications() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  try {
    const payload = await listAdminNotifications(40);
    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err) {
    console.error("[GET /api/admin/notifications]", err);
    return NextResponse.json(
      { error: "No se pudieron obtener las notificaciones." },
      { status: 500 }
    );
  }
}
