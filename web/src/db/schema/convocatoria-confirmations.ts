import { pgTable, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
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
  },
  (table) => [
    uniqueIndex("convocatoria_worker_unique_idx").on(table.convocatoriaId, table.workerId),
  ]
);

export type ConvocatoriaConfirmation = typeof convocatoriaConfirmations.$inferSelect;
