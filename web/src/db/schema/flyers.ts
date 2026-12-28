import { boolean, integer, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { auditColumns } from "./_helpers";
import { admins } from "./admins";
import { convocatorias } from "./convocatorias";

export const flyers = pgTable("flyers", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description"),
  imageUrl: text("image_url").notNull(),
  storagePath: text("storage_path").notNull(),
  convocatoriaId: uuid("convocatoria_id").references(() => convocatorias.id, {
    onDelete: "set null",
  }),
  isActive: boolean("is_active").default(true).notNull(),
  priority: integer("priority").default(0).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  lastPushSentAt: timestamp("last_push_sent_at", { withTimezone: true }),
  lastPushSentCount: integer("last_push_sent_count").default(0).notNull(),
  createdByAdminId: uuid("created_by_admin_id")
    .notNull()
    .references(() => admins.id),
  ...auditColumns,
});

export type Flyer = typeof flyers.$inferSelect;
export type NewFlyer = typeof flyers.$inferInsert;
