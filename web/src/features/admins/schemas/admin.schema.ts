import { z } from "zod";

export const createAdminSchema = z
  .object({
    fullName: z.string().trim().min(2, "Ingresa el nombre completo.").max(120),
    email: z.string().trim().email("Ingresa un correo electrónico válido.").max(160),
    password: z
      .string()
      .min(8, "La contraseña debe tener al menos 8 caracteres.")
      .max(100),
    role: z.enum(["admin", "super_admin"]).default("admin"),
  })
  .strict();

export const toggleAdminStatusSchema = z
  .object({
    id: z.string().uuid("ID de administrador inválido."),
    isActive: z.boolean(),
  })
  .strict();

export type CreateAdminInput = z.infer<typeof createAdminSchema>;
export type ToggleAdminStatusInput = z.infer<typeof toggleAdminStatusSchema>;
