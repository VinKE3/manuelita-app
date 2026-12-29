import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { convocatoriaConfirmations, convocatorias, workers } from "@/db/schema";
import { recordAdminNotification } from "@/features/notifications/services/notification.service";
import type { CheckInRequestInput } from "../schemas/checkin.schema";

const MANUELITA_QR_REGEX =
  /^MANUELITA\|([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\|(\d{8})$/;

export function parseManuelitaQr(raw: string): { convocatoriaId: string; dni: string } | null {
  const match = raw.trim().match(MANUELITA_QR_REGEX);
  if (!match) return null;
  return {
    convocatoriaId: match[1].toLowerCase(),
    dni: match[2],
  };
}

export type CheckInWorkerInfo = {
  id: string;
  dni: string;
  fullName: string;
  labor: string | null;
  phone: string | null;
};

export type CheckInConvocatoriaInfo = {
  id: string;
  title: string;
  crop: string;
};

export type CheckInStatus =
  | "checked_in"
  | "already_checked_in"
  | "wrong_convocatoria"
  | "not_confirmed"
  | "not_authorized"
  | "invalid";

export type CheckInResult = {
  status: CheckInStatus;
  title: string;
  message: string;
  worker?: CheckInWorkerInfo;
  convocatoria?: CheckInConvocatoriaInfo;
  checkedInAt?: string;
  detectedConvocatoriaId?: string;
  detectedConvocatoriaTitle?: string;
};

export async function processWorkerCheckIn(
  input: CheckInRequestInput,
  adminId: string
): Promise<CheckInResult> {
  let targetConvocatoriaId = input.convocatoriaId?.toLowerCase();
  let targetDni = input.dni;

  if (input.qrPayload) {
    const parsed = parseManuelitaQr(input.qrPayload);
    if (!parsed) {
      return {
        status: "invalid",
        title: "Código QR inválido",
        message: "Este código no corresponde a un Pase Digital de Fundo Manuelita.",
      };
    }

    if (
      !input.allowAnyConvocatoria &&
      input.convocatoriaId &&
      parsed.convocatoriaId !== input.convocatoriaId.toLowerCase()
    ) {
      const [otherConv] = await db
        .select({ id: convocatorias.id, title: convocatorias.title })
        .from(convocatorias)
        .where(and(eq(convocatorias.id, parsed.convocatoriaId), isNull(convocatorias.deletedAt)))
        .limit(1);

      const otherTitle = otherConv?.title ?? "otra convocatoria";
      return {
        status: "wrong_convocatoria",
        title: "Pase de otra convocatoria",
        message: `Este QR pertenece a "${otherTitle}", no a la convocatoria seleccionada.`,
        detectedConvocatoriaId: otherConv?.id,
        detectedConvocatoriaTitle: otherConv?.title,
      };
    }

    targetConvocatoriaId = parsed.convocatoriaId;
    targetDni = parsed.dni;
  }

  if (!targetConvocatoriaId || !targetDni) {
    return {
      status: "invalid",
      title: "Datos incompletos",
      message: "Selecciona una convocatoria y escanea un QR o ingresa un DNI de 8 dígitos.",
    };
  }

  const [conv] = await db
    .select({
      id: convocatorias.id,
      title: convocatorias.title,
      crop: convocatorias.crop,
      deletedAt: convocatorias.deletedAt,
    })
    .from(convocatorias)
    .where(eq(convocatorias.id, targetConvocatoriaId))
    .limit(1);

  if (!conv || conv.deletedAt) {
    return {
      status: "invalid",
      title: "Convocatoria no encontrada",
      message: "La convocatoria de este pase no existe o fue eliminada.",
    };
  }

  const [worker] = await db
    .select({
      id: workers.id,
      dni: workers.dni,
      fullName: workers.fullName,
      labor: workers.labor,
      phone: workers.phone,
      isActive: workers.isActive,
    })
    .from(workers)
    .where(and(eq(workers.dni, targetDni), isNull(workers.deletedAt)))
    .limit(1);

  if (!worker) {
    return {
      status: "not_authorized",
      title: "NO AUTORIZADO",
      message: `No existe un trabajador registrado con DNI ${targetDni}.`,
      convocatoria: { id: conv.id, title: conv.title, crop: conv.crop },
    };
  }

  const workerInfo: CheckInWorkerInfo = {
    id: worker.id,
    dni: worker.dni,
    fullName: worker.fullName,
    labor: worker.labor,
    phone: worker.phone,
  };

  if (!worker.isActive) {
    return {
      status: "not_authorized",
      title: "TRABAJADOR INACTIVO",
      message: `${worker.fullName} (DNI ${worker.dni}) está inactivo en el sistema.`,
      worker: workerInfo,
      convocatoria: { id: conv.id, title: conv.title, crop: conv.crop },
    };
  }

  const [confirmation] = await db
    .select({
      id: convocatoriaConfirmations.id,
      checkedInAt: convocatoriaConfirmations.checkedInAt,
    })
    .from(convocatoriaConfirmations)
    .where(
      and(
        eq(convocatoriaConfirmations.convocatoriaId, conv.id),
        eq(convocatoriaConfirmations.workerId, worker.id)
      )
    )
    .limit(1);

  if (!confirmation) {
    return {
      status: "not_confirmed",
      title: "SIN CUPO CONFIRMADO",
      message: `${worker.fullName} (DNI ${worker.dni}) no tiene cupo confirmado en "${conv.title}".`,
      worker: workerInfo,
      convocatoria: { id: conv.id, title: conv.title, crop: conv.crop },
    };
  }

  if (confirmation.checkedInAt) {
    return {
      status: "already_checked_in",
      title: "YA INGRESÓ",
      message: "Este trabajador ya registró su ingreso anteriormente.",
      worker: workerInfo,
      convocatoria: { id: conv.id, title: conv.title, crop: conv.crop },
      checkedInAt: confirmation.checkedInAt.toISOString(),
    };
  }

  const [updated] = await db
    .update(convocatoriaConfirmations)
    .set({
      checkedInAt: new Date(),
      checkedInByAdminId: adminId,
    })
    .where(
      and(
        eq(convocatoriaConfirmations.id, confirmation.id),
        isNull(convocatoriaConfirmations.checkedInAt)
      )
    )
    .returning({
      checkedInAt: convocatoriaConfirmations.checkedInAt,
    });

  if (!updated || !updated.checkedInAt) {
    const [latest] = await db
      .select({ checkedInAt: convocatoriaConfirmations.checkedInAt })
      .from(convocatoriaConfirmations)
      .where(eq(convocatoriaConfirmations.id, confirmation.id))
      .limit(1);

    return {
      status: "already_checked_in",
      title: "YA INGRESÓ",
      message: "Este trabajador ya registró su ingreso anteriormente.",
      worker: workerInfo,
      convocatoria: { id: conv.id, title: conv.title, crop: conv.crop },
      checkedInAt: latest?.checkedInAt?.toISOString(),
    };
  }

  await recordAdminNotification({
    type: "worker_checked_in",
    title: "Ingreso registrado (QR)",
    message: `${worker.fullName} (DNI ${worker.dni}) registró su ingreso en "${conv.title}".`,
    href: "/dashboard/ingreso",
    convocatoriaId: conv.id,
    workerId: worker.id,
  });

  return {
    status: "checked_in",
    title: "INGRESO REGISTRADO",
    message: "Asistencia validada correctamente.",
    worker: workerInfo,
    convocatoria: { id: conv.id, title: conv.title, crop: conv.crop },
    checkedInAt: updated.checkedInAt.toISOString(),
  };
}

export async function undoWorkerCheckIn(confirmationId: string) {
  const [updated] = await db
    .update(convocatoriaConfirmations)
    .set({
      checkedInAt: null,
      checkedInByAdminId: null,
    })
    .where(eq(convocatoriaConfirmations.id, confirmationId))
    .returning({
      id: convocatoriaConfirmations.id,
      convocatoriaId: convocatoriaConfirmations.convocatoriaId,
    });

  if (!updated) {
    throw new Error("Registro de confirmación no encontrado.");
  }

  return updated;
}
