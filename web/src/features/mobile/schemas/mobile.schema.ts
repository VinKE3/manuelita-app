import { z } from "zod";
import { WORKER_LABORS } from "@/features/workers/schemas/worker.schema";

export const mobileLoginSchema = z
  .object({
    dni: z.string().trim().regex(/^\d{8}$/, "El DNI debe contener exactamente 8 dígitos."),
  })
  .strict();

export const mobileRegisterSchema = z
  .object({
    dni: z.string().trim().regex(/^\d{8}$/, "El DNI debe contener exactamente 8 dígitos."),
    fullName: z.string().trim().min(3, "Ingresa tu nombre y apellido completo.").max(150),
    phone: z
      .string()
      .trim()
      .regex(/^\d{7,15}$/, "Ingresa un número de teléfono o WhatsApp válido."),
    labor: z.enum(WORKER_LABORS, { message: "Selecciona tu labor principal." }),
    referredByDni: z
      .string()
      .trim()
      .regex(/^\d{8}$/, "El DNI de quien te invitó debe tener 8 dígitos.")
      .optional()
      .nullable()
      .or(z.literal("")),
  })
  .strict();

export const registerPushTokenSchema = z
  .object({
    expoPushToken: z.string().trim().min(10).max(255),
    platform: z.enum(["android", "ios", "web"]).default("android"),
    deviceName: z.string().trim().max(120).optional().nullable(),
  })
  .strict();
