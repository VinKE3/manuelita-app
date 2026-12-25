import { z } from "zod";

export const mobileLoginSchema = z
  .object({
    dni: z.string().trim().regex(/^\d{8}$/, "El DNI debe contener exactamente 8 dígitos."),
  })
  .strict();

export const registerPushTokenSchema = z
  .object({
    expoPushToken: z.string().trim().min(10).max(255),
    platform: z.enum(["android", "ios", "web"]).default("android"),
    deviceName: z.string().trim().max(120).optional().nullable(),
  })
  .strict();
