"use server";

import { revalidatePath } from "next/cache";
import { listConfirmationsForConvocatoria } from "@/features/convocatorias/services/convocatoria.service";
import { guardedAction } from "@/lib/security/action-guard";
import {
  checkInRequestSchema,
  getAttendanceListSchema,
  undoCheckInSchema,
} from "../schemas/checkin.schema";
import { processWorkerCheckIn, undoWorkerCheckIn } from "../services/checkin.service";

export async function checkInWorkerAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: checkInRequestSchema,
    requiredRole: "admin",
    action: async (data, ctx) => {
      const result = await processWorkerCheckIn(data, ctx.userId);
      revalidatePath("/dashboard/ingreso");
      revalidatePath("/dashboard/convocatorias");
      return result;
    },
  });
  return runner(rawData);
}

export async function undoCheckInAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: undoCheckInSchema,
    requiredRole: "admin",
    action: async (data) => {
      const updated = await undoWorkerCheckIn(data.confirmationId);
      revalidatePath("/dashboard/ingreso");
      revalidatePath("/dashboard/convocatorias");
      return updated;
    },
  });
  return runner(rawData);
}

export async function getAttendanceListAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: getAttendanceListSchema,
    requiredRole: "admin",
    action: async (data) => {
      return listConfirmationsForConvocatoria(data.convocatoriaId);
    },
  });
  return runner(rawData);
}
