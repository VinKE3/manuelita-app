import { boolean, pgEnum, pgTable, text, uuid, varchar } from "drizzle-orm/pg-core";
import { auditColumns } from "./_helpers";

export const adminRoleEnum = pgEnum("admin_role", ["super_admin", "admin"]);

export const admins = pgTable("admins", {
  id: uuid("id").defaultRandom().primaryKey(),
  fullName: varchar("full_name", { length: 120 }).notNull(),
  email: varchar("email", { length: 160 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: adminRoleEnum("role").default("admin").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdByAdminId: uuid("created_by_admin_id"),
  ...auditColumns,
});

export type Admin = typeof admins.$inferSelect;
export type NewAdmin = typeof admins.$inferInsert;
