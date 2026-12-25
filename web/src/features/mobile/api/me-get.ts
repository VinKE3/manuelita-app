import { NextResponse } from "next/server";
import { requireWorkerAuth } from "@/lib/security/mobile-auth";
import { findActiveWorkerById } from "@/features/workers/services/worker.service";

export async function getMobileMe(request: Request) {
  const auth = await requireWorkerAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const worker = await findActiveWorkerById(auth.session.userId);
    if (!worker) {
      return NextResponse.json(
        { error: "Tu cuenta ya no se encuentra habilitada en el padrón." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      worker: {
        id: worker.id,
        dni: worker.dni,
        fullName: worker.fullName,
        phone: worker.phone,
        labor: worker.labor,
        source: worker.source,
        crops: worker.crops,
      },
    });
  } catch (err) {
    console.error("[GET /api/mobile/me]", err);
    return NextResponse.json({ error: "Error interno del servidor." }, { status: 500 });
  }
}
