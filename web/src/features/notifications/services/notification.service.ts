import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { adminNotifications, type AdminNotificationType } from "@/db/schema";

export type AdminNotificationItem = {
  id: string;
  type: AdminNotificationType;
  title: string;
  message: string;
  href: string | null;
  convocatoriaId: string | null;
  workerId: string | null;
  readAt: string | null;
  createdAt: string;
};

export type AdminNotificationsPayload = {
  items: AdminNotificationItem[];
  unreadCount: number;
  serverTime: string;
};

export type RecordNotificationInput = {
  type: AdminNotificationType;
  title: string;
  message: string;
  href?: string | null;
  convocatoriaId?: string | null;
  workerId?: string | null;
};

export async function recordAdminNotification(input: RecordNotificationInput): Promise<void> {
  try {
    await db.insert(adminNotifications).values({
      type: input.type,
      title: input.title.slice(0, 160),
      message: input.message,
      href: input.href ? input.href.slice(0, 200) : null,
      convocatoriaId: input.convocatoriaId ?? null,
      workerId: input.workerId ?? null,
    });
  } catch (err) {
    // Nunca interrumpir el flujo principal del trabajador/admin por un fallo de notificación
    console.error("[Notification Error]:", err);
  }
}

export async function listAdminNotifications(limit = 40): Promise<AdminNotificationsPayload> {
  const safeLimit = Math.max(1, Math.min(limit, 100));

  const [rows, countRows] = await Promise.all([
    db
      .select({
        id: adminNotifications.id,
        type: adminNotifications.type,
        title: adminNotifications.title,
        message: adminNotifications.message,
        href: adminNotifications.href,
        convocatoriaId: adminNotifications.convocatoriaId,
        workerId: adminNotifications.workerId,
        readAt: adminNotifications.readAt,
        createdAt: adminNotifications.createdAt,
      })
      .from(adminNotifications)
      .orderBy(desc(adminNotifications.createdAt))
      .limit(safeLimit),
    db
      .select({
        count: sql<number>`COUNT(*)::int`,
      })
      .from(adminNotifications)
      .where(isNull(adminNotifications.readAt)),
  ]);

  return {
    items: rows.map((row) => ({
      ...row,
      readAt: row.readAt ? row.readAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    })),
    unreadCount: countRows[0]?.count ?? 0,
    serverTime: new Date().toISOString(),
  };
}

export async function markNotificationRead(id: string): Promise<void> {
  await db
    .update(adminNotifications)
    .set({ readAt: new Date() })
    .where(and(eq(adminNotifications.id, id), isNull(adminNotifications.readAt)));
}

export async function markAllNotificationsRead(): Promise<void> {
  await db
    .update(adminNotifications)
    .set({ readAt: new Date() })
    .where(isNull(adminNotifications.readAt));
}

export async function clearReadNotifications(): Promise<void> {
  await db.delete(adminNotifications).where(isNotNull(adminNotifications.readAt));
}
