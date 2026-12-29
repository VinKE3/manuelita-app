import { and, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  convocatoriaConfirmations,
  convocatorias,
  workerPushTokens,
  workers,
} from "@/db/schema";
import { sendExpoPushBatch } from "@/lib/notifications/expo-push";
import { deleteFlyerImage } from "@/lib/supabase/server";
import { recordAdminNotification } from "@/features/notifications/services/notification.service";
import type {
  CreateConvocatoriaInput,
  UpdateConvocatoriaInput,
} from "../schemas/convocatoria.schema";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function getEffectiveEndDate(startDate: Date, endDate: Date | null): Date {
  return endDate ?? new Date(startDate.getTime() + SEVEN_DAYS_MS);
}

export function rangesOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export type ConvocatoriaListItem = {
  id: string;
  title: string;
  crop: string;
  modality: string;
  description: string;
  startDate: Date;
  endDate: Date;
  meetingPoint: string | null;
  maxCapacity: number;
  confirmedCount: number;
  checkedInCount: number;
  hideWhenFull: boolean;
  status: "open" | "full" | "closed";
  flyerImageUrl: string | null;
  flyerStoragePath: string | null;
  lastPushSentAt: Date | null;
  lastPushSentCount: number;
  createdAt: Date;
};

export type ConvocatoriaConfirmationItem = {
  id: string;
  workerId: string;
  dni: string;
  fullName: string;
  phone: string | null;
  labor: string | null;
  crops: string[];
  confirmedAt: Date;
  checkedInAt: Date | null;
};

export type AttendanceErrorCode =
  | "NOT_FOUND"
  | "ALREADY_CONFIRMED"
  | "WEEKLY_CONFLICT"
  | "FULL"
  | "CLOSED";

export class AttendanceError extends Error {
  code: AttendanceErrorCode;

  constructor(code: AttendanceErrorCode, message: string) {
    super(message);
    this.name = "AttendanceError";
    this.code = code;
  }
}

export async function listConvocatorias(): Promise<ConvocatoriaListItem[]> {
  const rows = await db
    .select({
      id: convocatorias.id,
      title: convocatorias.title,
      crop: convocatorias.crop,
      modality: convocatorias.modality,
      description: convocatorias.description,
      startDate: convocatorias.startDate,
      endDate: convocatorias.endDate,
      meetingPoint: convocatorias.meetingPoint,
      maxCapacity: convocatorias.maxCapacity,
      confirmedCount: convocatorias.confirmedCount,
      checkedInCount: sql<number>`COALESCE((SELECT COUNT(*)::int FROM convocatoria_confirmations cc WHERE cc.convocatoria_id = ${convocatorias.id} AND cc.checked_in_at IS NOT NULL), 0)`,
      hideWhenFull: convocatorias.hideWhenFull,
      status: convocatorias.status,
      flyerImageUrl: convocatorias.flyerImageUrl,
      flyerStoragePath: convocatorias.flyerStoragePath,
      lastPushSentAt: convocatorias.lastPushSentAt,
      lastPushSentCount: convocatorias.lastPushSentCount,
      createdAt: convocatorias.createdAt,
    })
    .from(convocatorias)
    .where(isNull(convocatorias.deletedAt))
    .orderBy(desc(convocatorias.startDate), desc(convocatorias.createdAt));

  return rows.map((row) => ({
    ...row,
    endDate: getEffectiveEndDate(row.startDate, row.endDate),
  }));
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
      endDate: convocatorias.endDate,
      meetingPoint: convocatorias.meetingPoint,
      maxCapacity: convocatorias.maxCapacity,
      confirmedCount: convocatorias.confirmedCount,
      checkedInCount: sql<number>`COALESCE((SELECT COUNT(*)::int FROM convocatoria_confirmations cc WHERE cc.convocatoria_id = ${convocatorias.id} AND cc.checked_in_at IS NOT NULL), 0)`,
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

  const confirmedWindows = rows
    .filter((r) => Boolean(r.confirmationId))
    .map((r) => ({
      id: r.id,
      title: r.title,
      start: r.startDate,
      end: getEffectiveEndDate(r.startDate, r.endDate),
    }));

  return rows
    .map((row) => {
      const effectiveEnd = getEffectiveEndDate(row.startDate, row.endDate);
      const isConfirmedByMe = Boolean(row.confirmationId);
      const isFull = row.status === "full" || row.confirmedCount >= row.maxCapacity;
      const spotsRemaining = Math.max(row.maxCapacity - row.confirmedCount, 0);

      const conflict = !isConfirmedByMe
        ? confirmedWindows.find(
            (w) => w.id !== row.id && rangesOverlap(row.startDate, effectiveEnd, w.start, w.end)
          )
        : undefined;

      return {
        id: row.id,
        title: row.title,
        crop: row.crop,
        modality: row.modality,
        description: row.description,
        startDate: row.startDate.toISOString(),
        endDate: effectiveEnd.toISOString(),
        meetingPoint: row.meetingPoint,
        maxCapacity: row.maxCapacity,
        confirmedCount: row.confirmedCount,
        hideWhenFull: row.hideWhenFull,
        status: row.status,
        flyerImageUrl: row.flyerImageUrl,
        isConfirmedByMe,
        isFull,
        spotsRemaining,
        conflictingConvocatoriaTitle: conflict?.title ?? null,
      };
    })
    .filter((item) => !(item.hideWhenFull && item.isFull && !item.isConfirmedByMe));
}

export async function createConvocatoria(input: CreateConvocatoriaInput, adminId: string) {
  const parsedStart = new Date(input.startDate);
  if (Number.isNaN(parsedStart.getTime())) {
    throw new Error("Fecha de inicio inválida.");
  }

  let parsedEnd: Date;
  if (input.endDate) {
    parsedEnd = new Date(input.endDate);
    if (Number.isNaN(parsedEnd.getTime()) || parsedEnd <= parsedStart) {
      throw new Error("La fecha de fin debe ser posterior a la fecha de inicio.");
    }
  } else {
    parsedEnd = new Date(parsedStart.getTime() + SEVEN_DAYS_MS);
  }

  const [created] = await db
    .insert(convocatorias)
    .values({
      title: input.title,
      crop: input.crop,
      modality: input.modality,
      description: input.description,
      startDate: parsedStart,
      endDate: parsedEnd,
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
  const parsedStart = new Date(input.startDate);
  if (Number.isNaN(parsedStart.getTime())) {
    throw new Error("Fecha de inicio inválida.");
  }

  let parsedEnd: Date;
  if (input.endDate) {
    parsedEnd = new Date(input.endDate);
    if (Number.isNaN(parsedEnd.getTime()) || parsedEnd <= parsedStart) {
      throw new Error("La fecha de fin debe ser posterior a la fecha de inicio.");
    }
  } else {
    parsedEnd = new Date(parsedStart.getTime() + SEVEN_DAYS_MS);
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
      startDate: parsedStart,
      endDate: parsedEnd,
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
      labor: workers.labor,
      crops: workers.crops,
      confirmedAt: convocatoriaConfirmations.confirmedAt,
      checkedInAt: convocatoriaConfirmations.checkedInAt,
    })
    .from(convocatoriaConfirmations)
    .innerJoin(workers, eq(workers.id, convocatoriaConfirmations.workerId))
    .where(eq(convocatoriaConfirmations.convocatoriaId, convocatoriaId))
    .orderBy(desc(convocatoriaConfirmations.confirmedAt));
}

export async function confirmWorkerAttendance(convocatoriaId: string, workerId: string) {
  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({
        id: convocatorias.id,
        title: convocatorias.title,
        startDate: convocatorias.startDate,
        endDate: convocatorias.endDate,
        status: convocatorias.status,
        deletedAt: convocatorias.deletedAt,
      })
      .from(convocatorias)
      .where(eq(convocatorias.id, convocatoriaId))
      .limit(1);

    if (!target || target.deletedAt) {
      throw new AttendanceError("NOT_FOUND", "La convocatoria no existe o fue eliminada.");
    }

    if (target.status === "closed") {
      throw new AttendanceError("CLOSED", "Esta convocatoria ya fue cerrada por RR.HH.");
    }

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

    // Regla semanal: impedir doble confirmación en convocatorias que se cruzan en la misma semana (7 días)
    const targetEnd = getEffectiveEndDate(target.startDate, target.endDate);
    const otherConfirmed = await tx
      .select({
        title: convocatorias.title,
        startDate: convocatorias.startDate,
        endDate: convocatorias.endDate,
      })
      .from(convocatoriaConfirmations)
      .innerJoin(convocatorias, eq(convocatorias.id, convocatoriaConfirmations.convocatoriaId))
      .where(
        and(
          eq(convocatoriaConfirmations.workerId, workerId),
          ne(convocatorias.id, convocatoriaId),
          isNull(convocatorias.deletedAt),
          sql`${convocatorias.status} <> 'closed'`
        )
      );

    const conflict = otherConfirmed.find((row) =>
      rangesOverlap(
        target.startDate,
        targetEnd,
        row.startDate,
        getEffectiveEndDate(row.startDate, row.endDate)
      )
    );

    if (conflict) {
      throw new AttendanceError(
        "WEEKLY_CONFLICT",
        `Ya confirmaste asistencia esta semana en "${conflict.title}". Comparte esta vacante con un amigo.`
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
      throw new AttendanceError("FULL", "El aforo máximo de esta convocatoria ya se completó.");
    }

    await tx.insert(convocatoriaConfirmations).values({
      convocatoriaId,
      workerId,
    });

    const [workerInfo] = await tx
      .select({
        fullName: workers.fullName,
        dni: workers.dni,
        labor: workers.labor,
      })
      .from(workers)
      .where(eq(workers.id, workerId))
      .limit(1);

    return {
      confirmed: true,
      confirmedCount: updated.confirmedCount,
      maxCapacity: updated.maxCapacity,
      spotsRemaining: Math.max(updated.maxCapacity - updated.confirmedCount, 0),
      status: updated.status,
      convTitle: target.title,
      workerInfo,
    };
  }).then(async (res) => {
    const workerName = res.workerInfo?.fullName ?? "Un trabajador";
    const workerDni = res.workerInfo?.dni ?? "—";
    const laborSuffix = res.workerInfo?.labor ? ` • ${res.workerInfo.labor}` : "";

    await recordAdminNotification({
      type: "attendance_confirmed",
      title: "Nueva confirmación de asistencia",
      message: `${workerName} (DNI ${workerDni}${laborSuffix}) confirmó cupo en "${res.convTitle}" (${res.confirmedCount}/${res.maxCapacity}).`,
      href: "/dashboard/convocatorias",
      convocatoriaId,
      workerId,
    });

    if (res.status === "full") {
      await recordAdminNotification({
        type: "capacity_reached",
        title: "¡Aforo completo alcanzado!",
        message: `"${res.convTitle}" completó sus ${res.maxCapacity} cupos disponibles.`,
        href: "/dashboard/convocatorias",
        convocatoriaId,
      });
    }

    return {
      confirmed: res.confirmed,
      confirmedCount: res.confirmedCount,
      maxCapacity: res.maxCapacity,
      spotsRemaining: res.spotsRemaining,
      status: res.status,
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
        title: convocatorias.title,
        confirmedCount: convocatorias.confirmedCount,
        maxCapacity: convocatorias.maxCapacity,
        status: convocatorias.status,
      });

    const [workerInfo] = await tx
      .select({
        fullName: workers.fullName,
        dni: workers.dni,
      })
      .from(workers)
      .where(eq(workers.id, workerId))
      .limit(1);

    return {
      confirmed: false,
      confirmedCount: updated.confirmedCount,
      maxCapacity: updated.maxCapacity,
      spotsRemaining: Math.max(updated.maxCapacity - updated.confirmedCount, 0),
      status: updated.status,
      didCancel: true as const,
      convTitle: updated.title,
      workerInfo,
    };
  }).then(async (res) => {
    if ("didCancel" in res && res.didCancel) {
      const workerName = res.workerInfo?.fullName ?? "Un trabajador";
      const workerDni = res.workerInfo?.dni ?? "—";
      await recordAdminNotification({
        type: "attendance_cancelled",
        title: "Cupo cancelado",
        message: `${workerName} (DNI ${workerDni}) canceló su asistencia en "${res.convTitle}" (${res.confirmedCount}/${res.maxCapacity}).`,
        href: "/dashboard/convocatorias",
        convocatoriaId,
        workerId,
      });
    }

    return {
      confirmed: res.confirmed,
      confirmedCount: res.confirmedCount,
      maxCapacity: res.maxCapacity,
      spotsRemaining: res.spotsRemaining,
      status: res.status,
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
    await db
      .update(convocatorias)
      .set({ lastPushSentAt: new Date(), lastPushSentCount: 0, updatedAt: new Date() })
      .where(eq(convocatorias.id, conv.id));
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

  await db
    .update(convocatorias)
    .set({
      lastPushSentAt: new Date(),
      lastPushSentCount: result.sentCount,
      updatedAt: new Date(),
    })
    .where(eq(convocatorias.id, conv.id));

  return {
    sentCount: result.sentCount,
    totalTargets: filteredTokens.length,
    removedInvalid: result.invalidTokens.length,
    errors: result.errors,
  };
}
