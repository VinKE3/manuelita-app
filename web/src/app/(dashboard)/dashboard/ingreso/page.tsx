import { CheckinScannerClient } from "@/features/checkin/components/checkin-scanner-client";
import {
  listConfirmationsForConvocatoria,
  listConvocatorias,
} from "@/features/convocatorias/services/convocatoria.service";

export const dynamic = "force-dynamic";

export default async function IngresoQrPage() {
  const convocatorias = await listConvocatorias();
  const initialSelectedId =
    convocatorias.find((c) => c.status !== "closed")?.id ?? convocatorias[0]?.id ?? null;

  const initialConfirmations = initialSelectedId
    ? await listConfirmationsForConvocatoria(initialSelectedId)
    : [];

  return (
    <CheckinScannerClient
      initialConvocatorias={convocatorias}
      initialSelectedId={initialSelectedId}
      initialConfirmations={initialConfirmations}
    />
  );
}
