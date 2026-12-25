import { NextResponse } from "next/server";
import { z } from "zod";
import { requireWorkerAuth } from "@/lib/security/mobile-auth";
import {
  AttendanceError,
  cancelWorkerAttendance,
  confirmWorkerAttendance,
} from "@/features/convocatorias/services/convocatoria.service";

const idSchema = z.string().uuid("ID de convocatoria inválido.");

export async function postConfirmConvocatoria(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireWorkerAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "ID de convocatoria inválido." }, { status: 400 });
  }

  try {
    const result = await confirmWorkerAttendance(parsedId.data, auth.session.userId);
    return NextResponse.json(result);
  } catch (err: unknown) {
    if (err instanceof AttendanceError) {
      const statusCode = err.code === "NOT_FOUND" ? 404 : 409;
      return NextResponse.json({ error: err.message, code: err.code }, { status: statusCode });
    }
    console.error("[POST /api/mobile/convocatorias/[id]/confirm]", err);
    return NextResponse.json({ error: "Error al confirmar asistencia." }, { status: 500 });
  }
}

export async function deleteConfirmConvocatoria(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireWorkerAuth(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "ID de convocatoria inválido." }, { status: 400 });
  }

  try {
    const result = await cancelWorkerAttendance(parsedId.data, auth.session.userId);
    return NextResponse.json(result);
  } catch (err: unknown) {
    if (err instanceof AttendanceError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 404 });
    }
    console.error("[DELETE /api/mobile/convocatorias/[id]/confirm]", err);
    return NextResponse.json({ error: "Error al cancelar asistencia." }, { status: 500 });
  }
}
