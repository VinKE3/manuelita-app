import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { admins } from "./schema/admins";
import { hashPassword } from "../lib/security/password";

async function seed() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("Falta DATABASE_URL en web/.env.local");
  }

  const email = (process.env.SEED_SUPER_ADMIN_EMAIL ?? "superadmin@manuelita.pe")
    .trim()
    .toLowerCase();
  const password = process.env.SEED_SUPER_ADMIN_PASSWORD ?? "Manuelita2026!";
  const fullName = process.env.SEED_SUPER_ADMIN_NAME ?? "Super Admin RR.HH.";

  const client = postgres(databaseUrl, { prepare: false, max: 1 });
  const db = drizzle(client);

  try {
    const existing = await db
      .select({ id: admins.id, email: admins.email, role: admins.role })
      .from(admins)
      .where(eq(admins.email, email))
      .limit(1);

    if (existing.length > 0) {
      console.log(`ℹ️ Super Admin ya existe: ${existing[0].email} (${existing[0].role})`);
      return;
    }

    const passwordHash = await hashPassword(password);
    const [created] = await db
      .insert(admins)
      .values({
        fullName,
        email,
        passwordHash,
        role: "super_admin",
        isActive: true,
      })
      .returning({ id: admins.id, email: admins.email, role: admins.role });

    console.log(`✅ Super Admin creado correctamente: ${created.email} (${created.role})`);
  } finally {
    await client.end();
  }
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Error ejecutando seed:", err);
    process.exit(1);
  });
