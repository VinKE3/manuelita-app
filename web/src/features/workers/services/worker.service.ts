import { and, count, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { workerPushTokens, workers } from "@/db/schema";
import type {
  BulkImportRowInput,
  CreateWorkerInput,
  UpdateWorkerInput,
} from "../schemas/worker.schema";

export type WorkerListItem = {
  id: string;
  dni: string;
  fullName: string;
  phone: string | null;
  labor: string | null;
  source: string;
  referredByDni: string | null;
  referredByName: string | null;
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
  selfRegistered: number;
  laborBreakdown: Record<string, number>;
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

  const [selfRow] = await db
    .select({ value: count() })
    .from(workers)
    .where(and(isNull(workers.deletedAt), eq(workers.source, "self_registered")));

  const [pushRow] = await db
    .select({
      value: sql<number>`count(distinct ${workerPushTokens.workerId})::int`,
    })
    .from(workerPushTokens)
    .innerJoin(workers, eq(workers.id, workerPushTokens.workerId))
    .where(and(isNull(workers.deletedAt), eq(workers.isActive, true)));

  const laborRows = await db
    .select({
      labor: workers.labor,
      value: count(),
    })
    .from(workers)
    .where(and(isNull(workers.deletedAt), eq(workers.isActive, true)))
    .groupBy(workers.labor);

  const laborBreakdown: Record<string, number> = {};
  for (const row of laborRows) {
    const key = row.labor?.trim() || "Sin asignar";
    laborBreakdown[key] = Number(row.value ?? 0);
  }

  return {
    total: Number(totalRow?.value ?? 0),
    active: Number(activeRow?.value ?? 0),
    withPush: Number(pushRow?.value ?? 0),
    selfRegistered: Number(selfRow?.value ?? 0),
    laborBreakdown,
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
    const searchCond = or(
      ilike(workers.dni, pattern),
      ilike(workers.fullName, pattern),
      ilike(workers.labor, pattern)
    );
    if (searchCond) conditions.push(searchCond);
  }

  const rows = await db
    .select({
      id: workers.id,
      dni: workers.dni,
      fullName: workers.fullName,
      phone: workers.phone,
      labor: workers.labor,
      source: workers.source,
      referredByDni: workers.referredByDni,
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

  // Mapa rápido DNI -> nombre para resolver "Referido por" sin join extra pesado
  const dniToName = new Map<string, string>();
  for (const row of rows) {
    dniToName.set(row.dni, row.fullName);
  }

  return rows.map((row) => ({
    ...row,
    referredByName: row.referredByDni ? (dniToName.get(row.referredByDni) ?? null) : null,
    pushDevicesCount: Number(row.pushDevicesCount ?? 0),
  }));
}

export async function findAnyWorkerByDni(dni: string) {
  const [worker] = await db
    .select({
      id: workers.id,
      dni: workers.dni,
      fullName: workers.fullName,
      phone: workers.phone,
      labor: workers.labor,
      source: workers.source,
      crops: workers.crops,
      isActive: workers.isActive,
    })
    .from(workers)
    .where(and(eq(workers.dni, dni.trim()), isNull(workers.deletedAt)))
    .limit(1);

  return worker ?? null;
}

export async function findActiveWorkerByDni(dni: string) {
  const worker = await findAnyWorkerByDni(dni);
  if (!worker || !worker.isActive) return null;
  return worker;
}

export async function findActiveWorkerById(workerId: string) {
  const [worker] = await db
    .select({
      id: workers.id,
      dni: workers.dni,
      fullName: workers.fullName,
      phone: workers.phone,
      labor: workers.labor,
      source: workers.source,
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

export type SelfRegisterErrorCode = "ALREADY_EXISTS" | "BLOCKED";

export class SelfRegisterError extends Error {
  code: SelfRegisterErrorCode;

  constructor(code: SelfRegisterErrorCode, message: string) {
    super(message);
    this.name = "SelfRegisterError";
    this.code = code;
  }
}

export async function selfRegisterWorker(input: {
  dni: string;
  fullName: string;
  phone: string;
  labor: string;
  referredByDni?: string | null;
}) {
  const cleanDni = input.dni.trim();
  const cleanRef =
    input.referredByDni && input.referredByDni.trim() && input.referredByDni.trim() !== cleanDni
      ? input.referredByDni.trim()
      : null;

  const [existing] = await db
    .select({
      id: workers.id,
      isActive: workers.isActive,
      deletedAt: workers.deletedAt,
    })
    .from(workers)
    .where(eq(workers.dni, cleanDni))
    .limit(1);

  if (existing && !existing.deletedAt) {
    if (!existing.isActive) {
      throw new SelfRegisterError(
        "BLOCKED",
        "Tu DNI se encuentra observado o inactivo. Comunícate con Recursos Humanos."
      );
    }
    throw new SelfRegisterError(
      "ALREADY_EXISTS",
      "Este DNI ya está registrado. Ingresa directamente con tu número de DNI."
    );
  }

  if (existing && existing.deletedAt) {
    const [restored] = await db
      .update(workers)
      .set({
        fullName: input.fullName.trim(),
        phone: input.phone.trim(),
        labor: input.labor,
        source: "self_registered",
        referredByDni: cleanRef,
        crops: [],
        notes: "Re-registrado desde la app móvil",
        isActive: true,
        deletedAt: null,
        lastLoginAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(workers.id, existing.id))
      .returning({
        id: workers.id,
        dni: workers.dni,
        fullName: workers.fullName,
        phone: workers.phone,
        labor: workers.labor,
        source: workers.source,
        crops: workers.crops,
      });
    return restored;
  }

  const [created] = await db
    .insert(workers)
    .values({
      dni: cleanDni,
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      labor: input.labor,
      source: "self_registered",
      referredByDni: cleanRef,
      crops: [],
      notes: cleanRef ? `Registrado desde la app (Ref. DNI ${cleanRef})` : "Registrado desde la app móvil",
      isActive: true,
      lastLoginAt: new Date(),
    })
    .returning({
      id: workers.id,
      dni: workers.dni,
      fullName: workers.fullName,
      phone: workers.phone,
      labor: workers.labor,
      source: workers.source,
      crops: workers.crops,
    });

  return created;
}

export async function bulkImportWorkers(rows: BulkImportRowInput[]) {
  // Deduplicar por DNI manteniendo la última aparición del archivo
  const deduped = new Map<string, BulkImportRowInput>();
  for (const row of rows) {
    deduped.set(row.dni.trim(), row);
  }

  const uniqueRows = Array.from(deduped.values());

  return db.transaction(async (tx) => {
    const existingRows = await tx
      .select({ id: workers.id, dni: workers.dni, deletedAt: workers.deletedAt })
      .from(workers);

    const existingMap = new Map(existingRows.map((r) => [r.dni, r]));
    let inserted = 0;
    let updated = 0;

    for (const row of uniqueRows) {
      const normalizedCrops = Array.from(
        new Set(row.crops.map((c) => c.trim()).filter(Boolean))
      );
      const found = existingMap.get(row.dni);

      if (found) {
        await tx
          .update(workers)
          .set({
            fullName: row.fullName.trim(),
            phone: row.phone?.trim() || null,
            labor: row.labor?.trim() || null,
            crops: normalizedCrops,
            isActive: true,
            deletedAt: null,
            updatedAt: new Date(),
          })
          .where(eq(workers.id, found.id));
        updated += 1;
      } else {
        await tx.insert(workers).values({
          dni: row.dni.trim(),
          fullName: row.fullName.trim(),
          phone: row.phone?.trim() || null,
          labor: row.labor?.trim() || null,
          source: "admin",
          crops: normalizedCrops,
          notes: "Importado desde Excel",
          isActive: true,
        });
        inserted += 1;
      }
    }

    return {
      totalProcessed: uniqueRows.length,
      inserted,
      updated,
    };
  });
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
  const cleanRef =
    input.referredByDni && input.referredByDni.trim() && input.referredByDni.trim() !== input.dni
      ? input.referredByDni.trim()
      : null;

  if (existing.length > 0 && existing[0].deletedAt) {
    const [restored] = await db
      .update(workers)
      .set({
        fullName: input.fullName,
        phone: input.phone?.trim() || null,
        labor: input.labor?.trim() || null,
        source: "admin",
        referredByDni: cleanRef,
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
      labor: input.labor?.trim() || null,
      source: "admin",
      referredByDni: cleanRef,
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
  const cleanRef =
    input.referredByDni && input.referredByDni.trim() && input.referredByDni.trim() !== input.dni
      ? input.referredByDni.trim()
      : null;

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
      labor: input.labor?.trim() || null,
      referredByDni: cleanRef,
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
