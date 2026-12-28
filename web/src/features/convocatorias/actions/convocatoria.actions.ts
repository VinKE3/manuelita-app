"use server";

import { revalidatePath } from "next/cache";
import { guardedAction } from "@/lib/security/action-guard";
import {
  convocatoriaIdSchema,
  createConvocatoriaSchema,
  sendConvocatoriaPushSchema,
  updateConvocatoriaStatusSchema,
} from "../schemas/convocatoria.schema";
import {
  broadcastConvocatoriaPush,
  createConvocatoria,
  listConfirmationsForConvocatoria,
  softDeleteConvocatoria,
  updateConvocatoriaStatus,
} from "../services/convocatoria.service";

export async function createConvocatoriaAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: createConvocatoriaSchema,
    requiredRole: "admin",
    action: async (data, ctx) => {
      const created = await createConvocatoria(data, ctx.userId);
      let pushResult = null;
      if (data.sendPush) {
        pushResult = await broadcastConvocatoriaPush(created.id, data.targetCropOnly);
      }
      revalidatePath("/dashboard/convocatorias");
      return { convocatoria: created, pushResult };
    },
  });
  return runner(rawData);
}

export async function updateConvocatoriaStatusAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: updateConvocatoriaStatusSchema,
    requiredRole: "admin",
    action: async (data) => {
      const updated = await updateConvocatoriaStatus(data.id, data.status);
      revalidatePath("/dashboard/convocatorias");
      return updated;
    },
  });
  return runner(rawData);
}

export async function deleteConvocatoriaAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: convocatoriaIdSchema,
    requiredRole: "admin",
    action: async (data) => {
      const deleted = await softDeleteConvocatoria(data.id);
      revalidatePath("/dashboard/convocatorias");
      return deleted;
    },
  });
  return runner(rawData);
}

export async function sendConvocatoriaPushAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: sendConvocatoriaPushSchema,
    requiredRole: "admin",
    action: async (data) => {
      const res = await broadcastConvocatoriaPush(data.id, data.targetCropOnly);
      revalidatePath("/dashboard/convocatorias");
      return res;
    },
  });
  return runner(rawData);
}

export async function getConvocatoriaConfirmationsAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: convocatoriaIdSchema,
    requiredRole: "admin",
    action: async (data) => {
      return listConfirmationsForConvocatoria(data.id);
    },
  });
  return runner(rawData);
}
