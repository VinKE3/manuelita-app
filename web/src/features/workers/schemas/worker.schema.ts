import { z } from "zod";

export const WORKER_LABORS = ["Poda", "Raleo", "Cosecha", "Otras Labores"] as const;
export type WorkerLabor = (typeof WORKER_LABORS)[number];

export const createWorkerSchema = z
  .object({
    dni: z.string().trim().regex(/^\d{8}$/, "El DNI debe tener exactamente 8 dígitos."),
    fullName: z.string().trim().min(2, "Ingresa el nombre completo.").max(150),
    phone: z.string().trim().max(20).optional().nullable(),
    labor: z.string().trim().max(60).optional().nullable(),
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
