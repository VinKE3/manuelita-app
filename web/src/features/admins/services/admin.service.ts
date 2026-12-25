import { desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { hashPassword } from "@/lib/security/password";
import type { CreateAdminInput } from "../schemas/admin.schema";

export type AdminListItem = {
  id: string;
  fullName: string;
  email: string;
  role: "super_admin" | "admin";
  isActive: boolean;
  createdAt: Date;
};

export async function listAdmins(): Promise<AdminListItem[]> {
  return db
    .select({
      id: admins.id,
      fullName: admins.fullName,
      email: admins.email,
      role: admins.role,
      isActive: admins.isActive,
      createdAt: admins.createdAt,
    })
    .from(admins)
    .where(isNull(admins.deletedAt))
    .orderBy(desc(admins.createdAt));
}

export async function createAdmin(input: CreateAdminInput, createdByAdminId: string) {
  const normalizedEmail = input.email.trim().toLowerCase();

  const existing = await db
    .select({ id: admins.id })
    .from(admins)
    .where(eq(admins.email, normalizedEmail))
    .limit(1);

  if (existing.length > 0) {
    throw new Error("Ya existe un administrador registrado con ese correo.");
  }

  const passwordHash = await hashPassword(input.password);

  const [created] = await db
    .insert(admins)
    .values({
      fullName: input.fullName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: input.role,
      isActive: true,
      createdByAdminId,
    })
    .returning({
      id: admins.id,
      fullName: admins.fullName,
      email: admins.email,
      role: admins.role,
      isActive: admins.isActive,
      createdAt: admins.createdAt,
    });

  return created;
}

export async function toggleAdminStatus(id: string, isActive: boolean, currentAdminId: string) {
  if (id === currentAdminId && !isActive) {
    throw new Error("No puedes desactivar tu propia cuenta de Super Admin.");
  }

  const [updated] = await db
    .update(admins)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(admins.id, id))
    .returning({
      id: admins.id,
      isActive: admins.isActive,
    });

  if (!updated) {
    throw new Error("Administrador no encontrado.");
  }

  return updated;
}
