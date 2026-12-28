import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { auditColumns } from "./_helpers";
import { admins } from "./admins";

export const convocatoriaStatusEnum = pgEnum("convocatoria_status", ["open", "full", "closed"]);

export const convocatorias = pgTable("convocatorias", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: varchar("title", { length: 160 }).notNull(),
  crop: varchar("crop", { length: 80 }).notNull(),
  modality: varchar("modality", { length: 60 }).default("Destajo").notNull(),
  description: text("description").notNull(),
  startDate: timestamp("start_date", { withTimezone: true }).notNull(),
  endDate: timestamp("end_date", { withTimezone: true }),
  meetingPoint: varchar("meeting_point", { length: 200 }),
  maxCapacity: integer("max_capacity").notNull(),
  confirmedCount: integer("confirmed_count").default(0).notNull(),
  hideWhenFull: boolean("hide_when_full").default(false).notNull(),
  status: convocatoriaStatusEnum("status").default("open").notNull(),
  flyerImageUrl: text("flyer_image_url"),
  flyerStoragePath: text("flyer_storage_path"),
  lastPushSentAt: timestamp("last_push_sent_at", { withTimezone: true }),
  lastPushSentCount: integer("last_push_sent_count").default(0).notNull(),
  createdByAdminId: uuid("created_by_admin_id")
    .notNull()
    .references(() => admins.id),
  ...auditColumns,
});

export type Convocatoria = typeof convocatorias.$inferSelect;
export type NewConvocatoria = typeof convocatorias.$inferInsert;
export type ConvocatoriaStatus = (typeof convocatoriaStatusEnum.enumValues)[number];
