import { WorkersClient } from "@/features/workers/components/workers-client";
import { getWorkerStats, listWorkersWithPushCount } from "@/features/workers/services/worker.service";

export const dynamic = "force-dynamic";

export default async function TrabajadoresPage() {
  const [workers, stats] = await Promise.all([
    listWorkersWithPushCount(),
    getWorkerStats(),
  ]);

  return <WorkersClient initialWorkers={workers} stats={stats} />;
}
