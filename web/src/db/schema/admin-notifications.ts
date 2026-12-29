import { index, pgEnum, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { convocatorias } from "./convocatorias";
import { workers } from "./workers";

export const adminNotificationTypeEnum = pgEnum("admin_notification_type", [
  "attendance_confirmed",
  "attendance_cancelled",
  "capacity_reached",
  "worker_registered",
  "worker_checked_in",
]);

export type AdminNotificationType = (typeof adminNotificationTypeEnum.enumValues)[number];

export const adminNotifications = pgTable(
  "admin_notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    type: adminNotificationTypeEnum("type").notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    message: text("message").notNull(),
    href: varchar("href", { length: 200 }),
    convocatoriaId: uuid("convocatoria_id").references(() => convocatorias.id, {
      onDelete: "set null",
    }),
    workerId: uuid("worker_id").references(() => workers.id, {
      onDelete: "set null",
    }),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("admin_notifications_created_at_idx").on(table.createdAt),
    index("admin_notifications_read_at_idx").on(table.readAt),
  ]
);

export type AdminNotification = typeof adminNotifications.$inferSelect;
