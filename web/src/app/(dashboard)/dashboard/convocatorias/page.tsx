import { ConvocatoriasFlyersClient } from "@/features/convocatorias/components/convocatorias-flyers-client";
import { listConvocatorias } from "@/features/convocatorias/services/convocatoria.service";
import { listFlyers } from "@/features/flyers/services/flyer.service";

export const dynamic = "force-dynamic";

export default async function ConvocatoriasPage() {
  const [convocatorias, flyers] = await Promise.all([
    listConvocatorias(),
    listFlyers(),
  ]);

  return (
    <ConvocatoriasFlyersClient
      initialConvocatorias={convocatorias}
      initialFlyers={flyers}
    />
  );
}
