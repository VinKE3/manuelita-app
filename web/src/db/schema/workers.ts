import { sql } from "drizzle-orm";
import { boolean, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { auditColumns } from "./_helpers";

export const workers = pgTable("workers", {
  id: uuid("id").defaultRandom().primaryKey(),
  dni: varchar("dni", { length: 8 }).notNull().unique(),
  fullName: varchar("full_name", { length: 150 }).notNull(),
  phone: varchar("phone", { length: 20 }),
  labor: varchar("labor", { length: 60 }),
  source: varchar("source", { length: 30 }).default("admin").notNull(),
  referredByDni: varchar("referred_by_dni", { length: 8 }),
  crops: text("crops")
    .array()
    .default(sql`'{}'::text[]`)
    .notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  notes: text("notes"),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  ...auditColumns,
});

export type Worker = typeof workers.$inferSelect;
export type NewWorker = typeof workers.$inferInsert;
