"use server";

import { revalidatePath } from "next/cache";
import { guardedAction } from "@/lib/security/action-guard";
import {
  createWorkerSchema,
  deleteWorkerSchema,
  toggleWorkerStatusSchema,
  updateWorkerSchema,
} from "../schemas/worker.schema";
import {
  createWorker,
  softDeleteWorker,
  toggleWorkerStatus,
  updateWorker,
} from "../services/worker.service";

export async function createWorkerAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: createWorkerSchema,
    requiredRole: "admin",
    action: async (data) => {
      const created = await createWorker(data);
      revalidatePath("/dashboard/trabajadores");
      return created;
    },
  });
  return runner(rawData);
}

export async function updateWorkerAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: updateWorkerSchema,
    requiredRole: "admin",
    action: async (data) => {
      const updated = await updateWorker(data);
      revalidatePath("/dashboard/trabajadores");
      return updated;
    },
  });
  return runner(rawData);
}

export async function toggleWorkerStatusAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: toggleWorkerStatusSchema,
    requiredRole: "admin",
    action: async (data) => {
      const updated = await toggleWorkerStatus(data.id, data.isActive);
      revalidatePath("/dashboard/trabajadores");
      return updated;
    },
  });
  return runner(rawData);
}

export async function deleteWorkerAction(rawData: unknown) {
  const runner = await guardedAction({
    schema: deleteWorkerSchema,
    requiredRole: "admin",
    action: async (data) => {
      const deleted = await softDeleteWorker(data.id);
      revalidatePath("/dashboard/trabajadores");
      return deleted;
    },
  });
  return runner(rawData);
}
