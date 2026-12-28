import { z } from "zod";

export const checkInRequestSchema = z
  .object({
    qrPayload: z.string().trim().min(1).max(200).optional(),
    convocatoriaId: z.string().uuid("Selecciona una convocatoria válida").optional(),
    dni: z
      .string()
      .trim()
      .regex(/^\d{8}$/, "El DNI debe tener exactamente 8 dígitos")
      .optional(),
    allowAnyConvocatoria: z.boolean().default(false),
  })
  .strict()
  .refine((val) => Boolean(val.qrPayload) || Boolean(val.convocatoriaId && val.dni), {
    message: "Envía un código QR o selecciona convocatoria e ingresa un DNI de 8 dígitos.",
  });

export const undoCheckInSchema = z
  .object({
    confirmationId: z.string().uuid("ID de confirmación inválido"),
  })
  .strict();

export const getAttendanceListSchema = z
  .object({
    convocatoriaId: z.string().uuid("ID de convocatoria inválido"),
  })
  .strict();

export type CheckInRequestInput = z.infer<typeof checkInRequestSchema>;
export type UndoCheckInInput = z.infer<typeof undoCheckInSchema>;
export type GetAttendanceListInput = z.infer<typeof getAttendanceListSchema>;
