import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  convocatoriaConfirmations,
  convocatorias,
  workerPushTokens,
  workers,
} from "@/db/schema";
import { sendExpoPushBatch } from "@/lib/notifications/expo-push";
import { deleteFlyerImage } from "@/lib/supabase/server";
import type {
  CreateConvocatoriaInput,
  UpdateConvocatoriaInput,
} from "../schemas/convocatoria.schema";

export type ConvocatoriaListItem = {
  id: string;
  title: string;
  crop: string;
  modality: string;
  description: string;
  startDate: Date;
  meetingPoint: string | null;
  maxCapacity: number;
  confirmedCount: number;
  hideWhenFull: boolean;
  status: "open" | "full" | "closed";
  flyerImageUrl: string | null;
  flyerStoragePath: string | null;
  createdAt: Date;
};

export type ConvocatoriaConfirmationItem = {
  id: string;
  workerId: string;
  dni: string;
  fullName: string;
  phone: string | null;
  crops: string[];
  confirmedAt: Date;
};

export type AttendanceErrorCode = "NOT_FOUND" | "ALREADY_CONFIRMED" | "FULL" | "CLOSED";

export class AttendanceError extends Error {
  code: AttendanceErrorCode;

  constructor(code: AttendanceErrorCode, message: string) {
    super(message);
    this.name = "AttendanceError";
    this.code = code;
  }
}

export async function listConvocatorias(): Promise<ConvocatoriaListItem[]> {
  return db
    .select({
      id: convocatorias.id,
      title: convocatorias.title,
      crop: convocatorias.crop,
      modality: convocatorias.modality,
      description: convocatorias.description,
      startDate: convocatorias.startDate,
      meetingPoint: convocatorias.meetingPoint,
      maxCapacity: convocatorias.maxCapacity,
      confirmedCount: convocatorias.confirmedCount,
      hideWhenFull: convocatorias.hideWhenFull,
      status: convocatorias.status,
      flyerImageUrl: convocatorias.flyerImageUrl,
      flyerStoragePath: convocatorias.flyerStoragePath,
      createdAt: convocatorias.createdAt,
    })
    .from(convocatorias)
    .where(isNull(convocatorias.deletedAt))
    .orderBy(desc(convocatorias.startDate), desc(convocatorias.createdAt));
}

export async function listConvocatoriasForWorker(workerId: string) {
  const rows = await db
    .select({
      id: convocatorias.id,
      title: convocatorias.title,
      crop: convocatorias.crop,
      modality: convocatorias.modality,
      description: convocatorias.description,
      startDate: convocatorias.startDate,
      meetingPoint: convocatorias.meetingPoint,
      maxCapacity: convocatorias.maxCapacity,
      confirmedCount: convocatorias.confirmedCount,
      hideWhenFull: convocatorias.hideWhenFull,
      status: convocatorias.status,
      flyerImageUrl: convocatorias.flyerImageUrl,
      confirmationId: convocatoriaConfirmations.id,
    })
    .from(convocatorias)
    .leftJoin(
      convocatoriaConfirmations,
      and(
        eq(convocatoriaConfirmations.convocatoriaId, convocatorias.id),
        eq(convocatoriaConfirmations.workerId, workerId)
      )
    )
    .where(and(isNull(convocatorias.deletedAt), sql`${convocatorias.status} <> 'closed'`))
    .orderBy(desc(convocatorias.startDate));

  return rows
    .map((row) => {
      const isConfirmedByMe = Boolean(row.confirmationId);
      const isFull = row.status === "full" || row.confirmedCount >= row.maxCapacity;
      const spotsRemaining = Math.max(row.maxCapacity - row.confirmedCount, 0);
      return {
        id: row.id,
        title: row.title,
        crop: row.crop,
        modality: row.modality,
        description: row.description,
        startDate: row.startDate.toISOString(),
        meetingPoint: row.meetingPoint,
        maxCapacity: row.maxCapacity,
        confirmedCount: row.confirmedCount,
        hideWhenFull: row.hideWhenFull,
        status: row.status,
        flyerImageUrl: row.flyerImageUrl,
        isConfirmedByMe,
        isFull,
        spotsRemaining,
      };
    })
    .filter((item) => !(item.hideWhenFull && item.isFull && !item.isConfirmedByMe));
}

export async function createConvocatoria(input: CreateConvocatoriaInput, adminId: string) {
  const parsedDate = new Date(input.startDate);
  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error("Fecha de inicio inválida.");
  }

  const [created] = await db
    .insert(convocatorias)
    .values({
      title: input.title,
      crop: input.crop,
      modality: input.modality,
      description: input.description,
      startDate: parsedDate,
      meetingPoint: input.meetingPoint?.trim() || null,
      maxCapacity: input.maxCapacity,
      confirmedCount: 0,
      hideWhenFull: input.hideWhenFull,
      status: "open",
      flyerImageUrl: input.flyerImageUrl || null,
      flyerStoragePath: input.flyerStoragePath || null,
      createdByAdminId: adminId,
    })
    .returning();

  return created;
}

export async function updateConvocatoria(input: UpdateConvocatoriaInput) {
  const parsedDate = new Date(input.startDate);
  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error("Fecha de inicio inválida.");
  }

  const [current] = await db
    .select()
    .from(convocatorias)
    .where(and(eq(convocatorias.id, input.id), isNull(convocatorias.deletedAt)))
    .limit(1);

  if (!current) {
    throw new Error("Convocatoria no encontrada.");
  }

  let nextStatus = current.status;
  if (current.status !== "closed") {
    nextStatus = current.confirmedCount >= input.maxCapacity ? "full" : "open";
  }

  const [updated] = await db
    .update(convocatorias)
    .set({
      title: input.title,
      crop: input.crop,
      modality: input.modality,
      description: input.description,
      startDate: parsedDate,
      meetingPoint: input.meetingPoint?.trim() || null,
      maxCapacity: input.maxCapacity,
      hideWhenFull: input.hideWhenFull,
      status: nextStatus,
      flyerImageUrl: input.flyerImageUrl || null,
      flyerStoragePath: input.flyerStoragePath || null,
      updatedAt: new Date(),
    })
    .where(eq(convocatorias.id, input.id))
    .returning();

  return updated;
}

export async function updateConvocatoriaStatus(id: string, status: "open" | "closed") {
  const [current] = await db
    .select({
      id: convocatorias.id,
      confirmedCount: convocatorias.confirmedCount,
      maxCapacity: convocatorias.maxCapacity,
    })
    .from(convocatorias)
    .where(and(eq(convocatorias.id, id), isNull(convocatorias.deletedAt)))
    .limit(1);

  if (!current) {
    throw new Error("Convocatoria no encontrada.");
  }

  const effectiveStatus =
    status === "open" && current.confirmedCount >= current.maxCapacity ? "full" : status;

  const [updated] = await db
    .update(convocatorias)
    .set({ status: effectiveStatus, updatedAt: new Date() })
    .where(eq(convocatorias.id, id))
    .returning();

  return updated;
}

export async function softDeleteConvocatoria(id: string) {
  const [deleted] = await db
    .update(convocatorias)
    .set({ deletedAt: new Date(), status: "closed", updatedAt: new Date() })
    .where(and(eq(convocatorias.id, id), isNull(convocatorias.deletedAt)))
    .returning({
      id: convocatorias.id,
      flyerStoragePath: convocatorias.flyerStoragePath,
    });

  if (!deleted) {
    throw new Error("Convocatoria no encontrada.");
  }

  if (deleted.flyerStoragePath) {
    await deleteFlyerImage(deleted.flyerStoragePath);
  }

  return { id: deleted.id };
}

export async function listConfirmationsForConvocatoria(
  convocatoriaId: string
): Promise<ConvocatoriaConfirmationItem[]> {
  return db
    .select({
      id: convocatoriaConfirmations.id,
      workerId: workers.id,
      dni: workers.dni,
      fullName: workers.fullName,
      phone: workers.phone,
      crops: workers.crops,
      confirmedAt: convocatoriaConfirmations.confirmedAt,
    })
    .from(convocatoriaConfirmations)
    .innerJoin(workers, eq(workers.id, convocatoriaConfirmations.workerId))
    .where(eq(convocatoriaConfirmations.convocatoriaId, convocatoriaId))
    .orderBy(desc(convocatoriaConfirmations.confirmedAt));
}

export async function confirmWorkerAttendance(convocatoriaId: string, workerId: string) {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: convocatoriaConfirmations.id })
      .from(convocatoriaConfirmations)
      .where(
        and(
          eq(convocatoriaConfirmations.convocatoriaId, convocatoriaId),
          eq(convocatoriaConfirmations.workerId, workerId)
        )
      )
      .limit(1);

    if (existing) {
      throw new AttendanceError(
        "ALREADY_CONFIRMED",
        "Ya confirmaste tu asistencia a esta convocatoria."
      );
    }

    // Actualización condicional atómica para evitar sobrecupo en confirmaciones simultáneas
    const [updated] = await tx
      .update(convocatorias)
      .set({
        confirmedCount: sql`${convocatorias.confirmedCount} + 1`,
        status: sql`CASE WHEN ${convocatorias.confirmedCount} + 1 >= ${convocatorias.maxCapacity} THEN 'full'::convocatoria_status ELSE ${convocatorias.status} END`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(convocatorias.id, convocatoriaId),
          isNull(convocatorias.deletedAt),
          eq(convocatorias.status, "open"),
          sql`${convocatorias.confirmedCount} < ${convocatorias.maxCapacity}`
        )
      )
      .returning({
        id: convocatorias.id,
        confirmedCount: convocatorias.confirmedCount,
        maxCapacity: convocatorias.maxCapacity,
        status: convocatorias.status,
      });

    if (!updated) {
      const [current] = await tx
        .select({
          status: convocatorias.status,
          confirmedCount: convocatorias.confirmedCount,
          maxCapacity: convocatorias.maxCapacity,
          deletedAt: convocatorias.deletedAt,
        })
        .from(convocatorias)
        .where(eq(convocatorias.id, convocatoriaId))
        .limit(1);

      if (!current || current.deletedAt) {
        throw new AttendanceError("NOT_FOUND", "La convocatoria no existe o fue eliminada.");
      }
      if (current.status === "closed") {
        throw new AttendanceError("CLOSED", "Esta convocatoria ya fue cerrada por RR.HH.");
      }
      throw new AttendanceError("FULL", "El aforo máximo de esta convocatoria ya se completó.");
    }

    await tx.insert(convocatoriaConfirmations).values({
      convocatoriaId,
      workerId,
    });

    return {
      confirmed: true,
      confirmedCount: updated.confirmedCount,
      maxCapacity: updated.maxCapacity,
      spotsRemaining: Math.max(updated.maxCapacity - updated.confirmedCount, 0),
      status: updated.status,
    };
  });
}

export async function cancelWorkerAttendance(convocatoriaId: string, workerId: string) {
  return db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(convocatoriaConfirmations)
      .where(
        and(
          eq(convocatoriaConfirmations.convocatoriaId, convocatoriaId),
          eq(convocatoriaConfirmations.workerId, workerId)
        )
      )
      .returning({ id: convocatoriaConfirmations.id });

    if (!deleted) {
      const [current] = await tx
        .select({
          confirmedCount: convocatorias.confirmedCount,
          maxCapacity: convocatorias.maxCapacity,
          status: convocatorias.status,
        })
        .from(convocatorias)
        .where(and(eq(convocatorias.id, convocatoriaId), isNull(convocatorias.deletedAt)))
        .limit(1);

      if (!current) {
        throw new AttendanceError("NOT_FOUND", "La convocatoria no existe.");
      }

      return {
        confirmed: false,
        confirmedCount: current.confirmedCount,
        maxCapacity: current.maxCapacity,
        spotsRemaining: Math.max(current.maxCapacity - current.confirmedCount, 0),
        status: current.status,
      };
    }

    const [updated] = await tx
      .update(convocatorias)
      .set({
        confirmedCount: sql`GREATEST(${convocatorias.confirmedCount} - 1, 0)`,
        status: sql`CASE WHEN ${convocatorias.status} = 'full' AND GREATEST(${convocatorias.confirmedCount} - 1, 0) < ${convocatorias.maxCapacity} THEN 'open'::convocatoria_status ELSE ${convocatorias.status} END`,
        updatedAt: new Date(),
      })
      .where(eq(convocatorias.id, convocatoriaId))
      .returning({
        confirmedCount: convocatorias.confirmedCount,
        maxCapacity: convocatorias.maxCapacity,
        status: convocatorias.status,
      });

    return {
      confirmed: false,
      confirmedCount: updated.confirmedCount,
      maxCapacity: updated.maxCapacity,
      spotsRemaining: Math.max(updated.maxCapacity - updated.confirmedCount, 0),
      status: updated.status,
    };
  });
}

export async function broadcastConvocatoriaPush(convocatoriaId: string, targetCropOnly = false) {
  const [conv] = await db
    .select()
    .from(convocatorias)
    .where(and(eq(convocatorias.id, convocatoriaId), isNull(convocatorias.deletedAt)))
    .limit(1);

  if (!conv) {
    throw new Error("Convocatoria no encontrada.");
  }

  const tokenRows = await db
    .select({
      expoPushToken: workerPushTokens.expoPushToken,
      crops: workers.crops,
    })
    .from(workerPushTokens)
    .innerJoin(workers, eq(workers.id, workerPushTokens.workerId))
    .where(and(isNull(workers.deletedAt), eq(workers.isActive, true)));

  const normalizedCrop = conv.crop.trim().toLowerCase();
  const filteredTokens = targetCropOnly
    ? tokenRows.filter((row) =>
        row.crops.some((c) => c.trim().toLowerCase() === normalizedCrop)
      )
    : tokenRows;

  if (filteredTokens.length === 0) {
    return { sentCount: 0, totalTargets: 0, removedInvalid: 0, errors: [] as string[] };
  }

  const dateText = conv.startDate.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    timeZone: "America/Lima",
  });

  const result = await sendExpoPushBatch(
    filteredTokens.map((row) => ({
      to: row.expoPushToken,
      title: `Nueva convocatoria: ${conv.crop}`,
      body: `${conv.title} • Inicio ${dateText} • Aforo: ${conv.maxCapacity} cupos`,
      data: {
        type: "convocatoria",
        convocatoriaId: conv.id,
      },
    }))
  );

  if (result.invalidTokens.length > 0) {
    await db
      .delete(workerPushTokens)
      .where(inArray(workerPushTokens.expoPushToken, result.invalidTokens));
  }

  return {
    sentCount: result.sentCount,
    totalTargets: filteredTokens.length,
    removedInvalid: result.invalidTokens.length,
    errors: result.errors,
  };
}
