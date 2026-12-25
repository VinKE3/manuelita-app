"use server";

import { revalidatePath } from "next/cache";
import { guardedAction } from "@/lib/security/action-guard";
import { createAdminSchema, toggleAdminStatusSchema } from "../schemas/admin.schema";
import { createAdmin, toggleAdminStatus } from "../services/admin.service";

export async function createAdminAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: createAdminSchema,
    requiredRole: "super_admin",
    action: async (data, ctx) => {
      const created = await createAdmin(data, ctx.userId);
      revalidatePath("/dashboard/admins");
      return created;
    },
  });
  return runner(rawData);
}

export async function toggleAdminStatusAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: toggleAdminStatusSchema,
    requiredRole: "super_admin",
    action: async (data, ctx) => {
      const updated = await toggleAdminStatus(data.id, data.isActive, ctx.userId);
      revalidatePath("/dashboard/admins");
      return updated;
    },
  });
  return runner(rawData);
}
