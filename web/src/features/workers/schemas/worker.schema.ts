import { z } from "zod";

export const WORKER_LABORS = ["Poda", "Raleo", "Cosecha", "Otras Labores"] as const;
export type WorkerLabor = (typeof WORKER_LABORS)[number];

export const createWorkerSchema = z
  .object({
    dni: z.string().trim().regex(/^\d{8}$/, "El DNI debe tener exactamente 8 dígitos."),
    fullName: z.string().trim().min(2, "Ingresa el nombre completo.").max(150),
    phone: z.string().trim().max(20).optional().nullable(),
    labor: z.string().trim().max(60).optional().nullable(),
    referredByDni: z
      .string()
      .trim()
      .regex(/^\d{8}$/, "El DNI del referente debe tener 8 dígitos.")
      .optional()
      .nullable()
      .or(z.literal("")),
    crops: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    notes: z.string().trim().max(500).optional().nullable(),
    isActive: z.boolean().default(true),
  })
  .strict();

export const updateWorkerSchema = createWorkerSchema
  .extend({
    id: z.string().uuid("ID de trabajador inválido."),
  })
  .strict();

export const bulkImportRowSchema = z
  .object({
    dni: z.string().trim().regex(/^\d{8}$/, "DNI inválido (debe tener 8 dígitos)."),
    fullName: z.string().trim().min(2, "Nombre muy corto.").max(150),
    phone: z.string().trim().max(20).optional().nullable(),
    labor: z.string().trim().max(60).optional().nullable(),
    crops: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  })
  .strict();

export const bulkImportWorkersSchema = z
  .object({
    rows: z
      .array(bulkImportRowSchema)
      .min(1, "No hay filas válidas para importar.")
      .max(2000, "Máximo 2000 trabajadores por importación."),
  })
  .strict();

export const toggleWorkerStatusSchema = z
  .object({
    id: z.string().uuid("ID de trabajador inválido."),
    isActive: z.boolean(),
  })
  .strict();

export const deleteWorkerSchema = z
  .object({
    id: z.string().uuid("ID de trabajador inválido."),
  })
  .strict();

export type CreateWorkerInput = z.infer<typeof createWorkerSchema>;
export type UpdateWorkerInput = z.infer<typeof updateWorkerSchema>;
export type BulkImportRowInput = z.infer<typeof bulkImportRowSchema>;
