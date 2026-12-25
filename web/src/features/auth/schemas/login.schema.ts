import { z } from "zod";

export const adminLoginSchema = z
  .object({
    email: z.string().trim().email("Ingresa un correo electrónico válido."),
    password: z.string().min(1, "Ingresa tu contraseña."),
  })
  .strict();

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
