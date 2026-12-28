import { and, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { convocatorias, flyers, workerPushTokens, workers } from "@/db/schema";
import { sendExpoPushBatch } from "@/lib/notifications/expo-push";
import { deleteFlyerImage } from "@/lib/supabase/server";
import type { CreateFlyerInput } from "../schemas/flyer.schema";

export type FlyerListItem = {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string;
  storagePath: string;
  convocatoriaId: string | null;
  convocatoriaTitle: string | null;
  isActive: boolean;
  priority: number;
  expiresAt: Date | null;
  lastPushSentAt: Date | null;
  lastPushSentCount: number;
  createdAt: Date;
};

export async function listFlyers(): Promise<FlyerListItem[]> {
  return db
    .select({
      id: flyers.id,
      title: flyers.title,
      description: flyers.description,
      imageUrl: flyers.imageUrl,
      storagePath: flyers.storagePath,
      convocatoriaId: flyers.convocatoriaId,
      convocatoriaTitle: convocatorias.title,
      isActive: flyers.isActive,
      priority: flyers.priority,
      expiresAt: flyers.expiresAt,
      lastPushSentAt: flyers.lastPushSentAt,
      lastPushSentCount: flyers.lastPushSentCount,
      createdAt: flyers.createdAt,
    })
    .from(flyers)
    .leftJoin(convocatorias, eq(convocatorias.id, flyers.convocatoriaId))
    .where(isNull(flyers.deletedAt))
    .orderBy(desc(flyers.priority), desc(flyers.createdAt));
}

export async function listActiveFlyersForMobile() {
  const now = new Date();
  const rows = await db
    .select({
      id: flyers.id,
      title: flyers.title,
      description: flyers.description,
      imageUrl: flyers.imageUrl,
      convocatoriaId: flyers.convocatoriaId,
      convocatoriaTitle: convocatorias.title,
      priority: flyers.priority,
      createdAt: flyers.createdAt,
    })
    .from(flyers)
    .leftJoin(convocatorias, eq(convocatorias.id, flyers.convocatoriaId))
    .where(
      and(
        isNull(flyers.deletedAt),
        eq(flyers.isActive, true),
        or(isNull(flyers.expiresAt), gt(flyers.expiresAt, now))
      )
    )
    .orderBy(desc(flyers.priority), desc(flyers.createdAt));

  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function createFlyer(input: CreateFlyerInput, adminId: string) {
  let expiresAtDate: Date | null = null;
  if (input.expiresAt) {
    const parsed = new Date(input.expiresAt);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error("Fecha de vencimiento inválida.");
    }
    expiresAtDate = parsed;
  }

  const [created] = await db
    .insert(flyers)
    .values({
      title: input.title,
      description: input.description?.trim() || null,
      imageUrl: input.imageUrl,
      storagePath: input.storagePath,
      convocatoriaId: input.convocatoriaId || null,
      isActive: input.isActive,
      priority: input.priority,
      expiresAt: expiresAtDate,
      createdByAdminId: adminId,
    })
    .returning();

  return created;
}

export async function toggleFlyerActive(id: string, isActive: boolean) {
  const [updated] = await db
    .update(flyers)
    .set({ isActive, updatedAt: new Date() })
    .where(and(eq(flyers.id, id), isNull(flyers.deletedAt)))
    .returning({ id: flyers.id, isActive: flyers.isActive });

  if (!updated) {
    throw new Error("Flyer no encontrado.");
  }

  return updated;
}

export async function deleteFlyer(id: string) {
  const [deleted] = await db
    .update(flyers)
    .set({ deletedAt: new Date(), isActive: false, updatedAt: new Date() })
    .where(and(eq(flyers.id, id), isNull(flyers.deletedAt)))
    .returning({ id: flyers.id, storagePath: flyers.storagePath });

  if (!deleted) {
    throw new Error("Flyer no encontrado.");
  }

  if (deleted.storagePath) {
    await deleteFlyerImage(deleted.storagePath);
  }

  return { id: deleted.id };
}

export async function broadcastFlyerPush(flyerId: string) {
  const [flyer] = await db
    .select()
    .from(flyers)
    .where(and(eq(flyers.id, flyerId), isNull(flyers.deletedAt)))
    .limit(1);

  if (!flyer) {
    throw new Error("Flyer no encontrado.");
  }

  const tokenRows = await db
    .select({ expoPushToken: workerPushTokens.expoPushToken })
    .from(workerPushTokens)
    .innerJoin(workers, eq(workers.id, workerPushTokens.workerId))
    .where(and(isNull(workers.deletedAt), eq(workers.isActive, true)));

  if (tokenRows.length === 0) {
    await db
      .update(flyers)
      .set({ lastPushSentAt: new Date(), lastPushSentCount: 0, updatedAt: new Date() })
      .where(eq(flyers.id, flyer.id));
    return { sentCount: 0, totalTargets: 0, removedInvalid: 0, errors: [] as string[] };
  }

  const result = await sendExpoPushBatch(
    tokenRows.map((row) => ({
      to: row.expoPushToken,
      title: `Comunicado: ${flyer.title}`,
      body: flyer.description?.slice(0, 140) || "Revisa el nuevo afiche publicado en la app.",
      data: {
        type: "flyer",
        flyerId: flyer.id,
        convocatoriaId: flyer.convocatoriaId ?? undefined,
      },
    }))
  );

  if (result.invalidTokens.length > 0) {
    await db
      .delete(workerPushTokens)
      .where(inArray(workerPushTokens.expoPushToken, result.invalidTokens));
  }

  await db
    .update(flyers)
    .set({
      lastPushSentAt: new Date(),
      lastPushSentCount: result.sentCount,
      updatedAt: new Date(),
    })
    .where(eq(flyers.id, flyer.id));

  return {
    sentCount: result.sentCount,
    totalTargets: tokenRows.length,
    removedInvalid: result.invalidTokens.length,
    errors: result.errors,
  };
}
