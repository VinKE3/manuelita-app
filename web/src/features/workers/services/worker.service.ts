import { and, count, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { workerPushTokens, workers } from "@/db/schema";
import type { CreateWorkerInput, UpdateWorkerInput } from "../schemas/worker.schema";

export type WorkerListItem = {
  id: string;
  dni: string;
  fullName: string;
  phone: string | null;
  crops: string[];
  isActive: boolean;
  notes: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  pushDevicesCount: number;
};

export type WorkerStats = {
  total: number;
  active: number;
  withPush: number;
};

export async function getWorkerStats(): Promise<WorkerStats> {
  const [totalRow] = await db
    .select({ value: count() })
    .from(workers)
    .where(isNull(workers.deletedAt));

  const [activeRow] = await db
    .select({ value: count() })
    .from(workers)
    .where(and(isNull(workers.deletedAt), eq(workers.isActive, true)));

  const [pushRow] = await db
    .select({
      value: sql<number>`count(distinct ${workerPushTokens.workerId})::int`,
    })
    .from(workerPushTokens)
    .innerJoin(workers, eq(workers.id, workerPushTokens.workerId))
    .where(and(isNull(workers.deletedAt), eq(workers.isActive, true)));

  return {
    total: Number(totalRow?.value ?? 0),
    active: Number(activeRow?.value ?? 0),
    withPush: Number(pushRow?.value ?? 0),
  };
}

export async function listWorkersWithPushCount(
  search?: string,
  status?: "all" | "active" | "inactive"
): Promise<WorkerListItem[]> {
  const conditions = [isNull(workers.deletedAt)];

  if (status === "active") conditions.push(eq(workers.isActive, true));
  if (status === "inactive") conditions.push(eq(workers.isActive, false));

  const trimmed = search?.trim();
  if (trimmed) {
    const pattern = `%${trimmed}%`;
    const searchCond = or(ilike(workers.dni, pattern), ilike(workers.fullName, pattern));
    if (searchCond) conditions.push(searchCond);
  }

  const rows = await db
    .select({
      id: workers.id,
      dni: workers.dni,
      fullName: workers.fullName,
      phone: workers.phone,
      crops: workers.crops,
      isActive: workers.isActive,
      notes: workers.notes,
      lastLoginAt: workers.lastLoginAt,
      createdAt: workers.createdAt,
      pushDevicesCount: sql<number>`count(${workerPushTokens.id})::int`,
    })
    .from(workers)
    .leftJoin(workerPushTokens, eq(workerPushTokens.workerId, workers.id))
    .where(and(...conditions))
    .groupBy(workers.id)
    .orderBy(desc(workers.createdAt));

  return rows.map((row) => ({
    ...row,
    pushDevicesCount: Number(row.pushDevicesCount ?? 0),
  }));
}

export async function findActiveWorkerByDni(dni: string) {
  const [worker] = await db
    .select({
      id: workers.id,
      dni: workers.dni,
      fullName: workers.fullName,
      phone: workers.phone,
      crops: workers.crops,
      isActive: workers.isActive,
    })
    .from(workers)
    .where(and(eq(workers.dni, dni.trim()), isNull(workers.deletedAt), eq(workers.isActive, true)))
    .limit(1);

  return worker ?? null;
}

export async function findActiveWorkerById(workerId: string) {
  const [worker] = await db
    .select({
      id: workers.id,
      dni: workers.dni,
      fullName: workers.fullName,
      phone: workers.phone,
      crops: workers.crops,
      isActive: workers.isActive,
    })
    .from(workers)
    .where(and(eq(workers.id, workerId), isNull(workers.deletedAt), eq(workers.isActive, true)))
    .limit(1);

  return worker ?? null;
}

export async function touchWorkerLastLogin(workerId: string) {
  await db
    .update(workers)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(workers.id, workerId));
}

export async function createWorker(input: CreateWorkerInput) {
  const existing = await db
    .select({ id: workers.id, deletedAt: workers.deletedAt })
    .from(workers)
    .where(eq(workers.dni, input.dni))
    .limit(1);

  if (existing.length > 0 && !existing[0].deletedAt) {
    throw new Error(`Ya existe un trabajador activo con el DNI ${input.dni}.`);
  }

  const normalizedCrops = Array.from(
    new Set(input.crops.map((c) => c.trim()).filter(Boolean))
  );

  if (existing.length > 0 && existing[0].deletedAt) {
    const [restored] = await db
      .update(workers)
      .set({
        fullName: input.fullName,
        phone: input.phone?.trim() || null,
        crops: normalizedCrops,
        notes: input.notes?.trim() || null,
        isActive: input.isActive,
        deletedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(workers.id, existing[0].id))
      .returning();
    return restored;
  }

  const [created] = await db
    .insert(workers)
    .values({
      dni: input.dni,
      fullName: input.fullName,
      phone: input.phone?.trim() || null,
      crops: normalizedCrops,
      notes: input.notes?.trim() || null,
      isActive: input.isActive,
    })
    .returning();

  return created;
}

export async function updateWorker(input: UpdateWorkerInput) {
  const normalizedCrops = Array.from(
    new Set(input.crops.map((c) => c.trim()).filter(Boolean))
  );

  const duplicate = await db
    .select({ id: workers.id })
    .from(workers)
    .where(and(eq(workers.dni, input.dni), sql`${workers.id} <> ${input.id}`))
    .limit(1);

  if (duplicate.length > 0) {
    throw new Error(`El DNI ${input.dni} ya pertenece a otro trabajador.`);
  }

  const [updated] = await db
    .update(workers)
    .set({
      dni: input.dni,
      fullName: input.fullName,
      phone: input.phone?.trim() || null,
      crops: normalizedCrops,
      notes: input.notes?.trim() || null,
      isActive: input.isActive,
      updatedAt: new Date(),
    })
    .where(and(eq(workers.id, input.id), isNull(workers.deletedAt)))
    .returning();

  if (!updated) {
    throw new Error("Trabajador no encontrado.");
  }

  return updated;
}

export async function toggleWorkerStatus(id: string, isActive: boolean) {
  const [updated] = await db
    .update(workers)
    .set({ isActive, updatedAt: new Date() })
    .where(and(eq(workers.id, id), isNull(workers.deletedAt)))
    .returning({ id: workers.id, isActive: workers.isActive });

  if (!updated) {
    throw new Error("Trabajador no encontrado.");
  }

  return updated;
}

export async function softDeleteWorker(id: string) {
  const [deleted] = await db
    .update(workers)
    .set({ deletedAt: new Date(), isActive: false, updatedAt: new Date() })
    .where(and(eq(workers.id, id), isNull(workers.deletedAt)))
    .returning({ id: workers.id });

  if (!deleted) {
    throw new Error("Trabajador no encontrado.");
  }

  return deleted;
}
