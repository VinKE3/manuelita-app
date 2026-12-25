import { z } from "zod";

export const createConvocatoriaSchema = z
  .object({
    title: z.string().trim().min(3, "Ingresa un título claro.").max(160),
    crop: z.string().trim().min(2, "Especifica el cultivo.").max(80),
    modality: z.string().trim().min(2, "Especifica la modalidad.").max(60).default("Destajo"),
    description: z.string().trim().min(5, "Ingresa una descripción breve.").max(2000),
    startDate: z.string().min(1, "Selecciona fecha y hora de inicio."),
    endDate: z.string().optional().nullable().or(z.literal("")),
    meetingPoint: z.string().trim().max(200).optional().nullable(),
    maxCapacity: z.coerce
      .number()
      .int("El aforo debe ser un número entero.")
      .min(1, "El aforo mínimo es 1 persona.")
      .max(5000, "El aforo máximo permitido es 5000."),
    hideWhenFull: z.boolean().default(false),
    flyerImageUrl: z.string().url("URL de imagen inválida.").optional().nullable().or(z.literal("")),
    flyerStoragePath: z.string().max(400).optional().nullable().or(z.literal("")),
    sendPush: z.boolean().default(false),
    targetCropOnly: z.boolean().default(false),
  })
  .strict();

export const updateConvocatoriaSchema = createConvocatoriaSchema
  .omit({ sendPush: true, targetCropOnly: true })
  .extend({
    id: z.string().uuid("ID de convocatoria inválido."),
  })
  .strict();

export const updateConvocatoriaStatusSchema = z
  .object({
    id: z.string().uuid("ID de convocatoria inválido."),
    status: z.enum(["open", "closed"]),
  })
  .strict();

export const convocatoriaIdSchema = z
  .object({
    id: z.string().uuid("ID de convocatoria inválido."),
  })
  .strict();

export const sendConvocatoriaPushSchema = z
  .object({
    id: z.string().uuid("ID de convocatoria inválido."),
    targetCropOnly: z.boolean().default(false),
  })
  .strict();

export type CreateConvocatoriaInput = z.infer<typeof createConvocatoriaSchema>;
export type UpdateConvocatoriaInput = z.infer<typeof updateConvocatoriaSchema>;
