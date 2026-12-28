import { pgTable, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { admins } from "./admins";
import { convocatorias } from "./convocatorias";
import { workers } from "./workers";

export const convocatoriaConfirmations = pgTable(
  "convocatoria_confirmations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    convocatoriaId: uuid("convocatoria_id")
      .notNull()
      .references(() => convocatorias.id, { onDelete: "cascade" }),
    workerId: uuid("worker_id")
      .notNull()
      .references(() => workers.id, { onDelete: "cascade" }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }).defaultNow().notNull(),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
    checkedInByAdminId: uuid("checked_in_by_admin_id").references(() => admins.id, {
      onDelete: "set null",
    }),
  },
  (table) => [
    uniqueIndex("convocatoria_worker_unique_idx").on(table.convocatoriaId, table.workerId),
  ]
);

export type ConvocatoriaConfirmation = typeof convocatoriaConfirmations.$inferSelect;
