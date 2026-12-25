import { pgTable, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { workers } from "./workers";

export const workerPushTokens = pgTable("worker_push_tokens", {
  id: uuid("id").defaultRandom().primaryKey(),
  workerId: uuid("worker_id")
    .notNull()
    .references(() => workers.id, { onDelete: "cascade" }),
  expoPushToken: varchar("expo_push_token", { length: 255 }).notNull().unique(),
  platform: varchar("platform", { length: 20 }).default("android").notNull(),
  deviceName: varchar("device_name", { length: 120 }),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type WorkerPushToken = typeof workerPushTokens.$inferSelect;
