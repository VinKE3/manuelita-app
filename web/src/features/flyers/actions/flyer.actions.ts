"use server";

import { revalidatePath } from "next/cache";
import { guardedAction } from "@/lib/security/action-guard";
import { createSignedFlyerUploadUrl } from "@/lib/supabase/server";
import {
  createFlyerSchema,
  flyerIdSchema,
  requestFlyerUploadSchema,
  toggleFlyerSchema,
} from "../schemas/flyer.schema";
import {
  broadcastFlyerPush,
  createFlyer,
  deleteFlyer,
  toggleFlyerActive,
} from "../services/flyer.service";

export async function requestFlyerUploadAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: requestFlyerUploadSchema,
    requiredRole: "admin",
    action: async (data) => {
      return createSignedFlyerUploadUrl(data.fileName, data.contentType);
    },
  });
  return runner(rawData);
}

export async function createFlyerAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: createFlyerSchema,
    requiredRole: "admin",
    action: async (data, ctx) => {
      const created = await createFlyer(data, ctx.userId);
      let pushResult = null;
      if (data.sendPush) {
        pushResult = await broadcastFlyerPush(created.id);
      }
      revalidatePath("/dashboard/convocatorias");
      return { flyer: created, pushResult };
    },
  });
  return runner(rawData);
}

export async function toggleFlyerActiveAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: toggleFlyerSchema,
    requiredRole: "admin",
    action: async (data) => {
      const updated = await toggleFlyerActive(data.id, data.isActive);
      revalidatePath("/dashboard/convocatorias");
      return updated;
    },
  });
  return runner(rawData);
}

export async function deleteFlyerAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: flyerIdSchema,
    requiredRole: "admin",
    action: async (data) => {
      const deleted = await deleteFlyer(data.id);
      revalidatePath("/dashboard/convocatorias");
      return deleted;
    },
  });
  return runner(rawData);
}

export async function sendFlyerPushAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: flyerIdSchema,
    requiredRole: "admin",
    action: async (data) => {
      const res = await broadcastFlyerPush(data.id);
      revalidatePath("/dashboard/convocatorias");
      return res;
    },
  });
  return runner(rawData);
}
