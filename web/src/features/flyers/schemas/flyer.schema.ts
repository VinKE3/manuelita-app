import { z } from "zod";

export const requestFlyerUploadSchema = z
  .object({
    fileName: z.string().trim().min(1).max(200),
    contentType: z.enum(["image/jpeg", "image/jpg", "image/png", "image/webp"]),
    fileSizeBytes: z
      .number()
      .int()
      .min(1)
      .max(10 * 1024 * 1024, "La imagen no debe superar los 10 MB."),
  })
  .strict();

export const createFlyerSchema = z
  .object({
    title: z.string().trim().min(2, "Ingresa un título para el flyer.").max(160),
    description: z.string().trim().max(1000).optional().nullable(),
    imageUrl: z.string().url("URL de imagen inválida."),
    storagePath: z.string().min(1).max(400),
    convocatoriaId: z.string().uuid().optional().nullable().or(z.literal("")),
    isActive: z.boolean().default(true),
    priority: z.coerce.number().int().min(0).max(999).default(0),
    expiresAt: z.string().optional().nullable().or(z.literal("")),
    sendPush: z.boolean().default(false),
  })
  .strict();

export const toggleFlyerSchema = z
  .object({
    id: z.string().uuid("ID de flyer inválido."),
    isActive: z.boolean(),
  })
  .strict();

export const flyerIdSchema = z
  .object({
    id: z.string().uuid("ID de flyer inválido."),
  })
  .strict();

export type CreateFlyerInput = z.infer<typeof createFlyerSchema>;
