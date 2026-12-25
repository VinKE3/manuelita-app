import { NextResponse } from "next/server";
import { requireWorkerAuth } from "@/lib/security/mobile-auth";
import { listConvocatoriasForWorker } from "@/features/convocatorias/services/convocatoria.service";
import { listActiveFlyersForMobile } from "@/features/flyers/services/flyer.service";
import { findActiveWorkerById } from "@/features/workers/services/worker.service";

export async function getMobileFeed(request: Request) {
  const auth = await requireWorkerAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const worker = await findActiveWorkerById(auth.session.userId);
    if (!worker) {
      return NextResponse.json(
        { error: "Tu cuenta no se encuentra habilitada en el padrón." },
        { status: 401 }
      );
    }

    const [flyers, convocatorias] = await Promise.all([
      listActiveFlyersForMobile(),
      listConvocatoriasForWorker(worker.id),
    ]);

    return NextResponse.json({
      flyers,
      convocatorias,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[GET /api/mobile/feed]", err);
    return NextResponse.json({ error: "No se pudo cargar la información." }, { status: 500 });
  }
}
