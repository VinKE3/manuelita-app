import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { verifyPassword } from "@/lib/security/password";

export async function authenticateAdmin(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();

  const [admin] = await db
    .select({
      id: admins.id,
      fullName: admins.fullName,
      email: admins.email,
      passwordHash: admins.passwordHash,
      role: admins.role,
      isActive: admins.isActive,
    })
    .from(admins)
    .where(and(eq(admins.email, normalizedEmail), isNull(admins.deletedAt)))
    .limit(1);

  if (!admin || !admin.isActive) {
    return null;
  }

  const isValid = await verifyPassword(password, admin.passwordHash);
  if (!isValid) {
    return null;
  }

  return {
    id: admin.id,
    fullName: admin.fullName,
    email: admin.email,
    role: admin.role,
  };
}
