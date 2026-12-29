import { z } from "zod";

export const patchNotificationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("mark_all_read") }).strict(),
  z.object({ action: z.literal("mark_read"), id: z.string().uuid("ID de notificación inválido") }).strict(),
  z.object({ action: z.literal("clear_read") }).strict(),
]);

export type PatchNotificationInput = z.infer<typeof patchNotificationSchema>;
