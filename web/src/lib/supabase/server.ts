import { randomUUID } from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/env";

let cachedClient: SupabaseClient | null = null;

const ALLOWED_IMAGE_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/**
 * Cliente Supabase Admin (Server-Only).
 * NUNCA importar este archivo en componentes cliente ni en la app móvil.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (!cachedClient) {
    cachedClient = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedClient;
}

export function isAllowedFlyerMimeType(contentType: string): boolean {
  return contentType.toLowerCase() in ALLOWED_IMAGE_MIME_TO_EXT;
}

export async function createSignedFlyerUploadUrl(fileName: string, contentType: string) {
  const normalizedMime = contentType.toLowerCase();
  const ext = ALLOWED_IMAGE_MIME_TO_EXT[normalizedMime];
  if (!ext) {
    throw new Error("Formato de imagen no permitido. Usa JPG, PNG o WEBP.");
  }

  const supabase = getSupabaseAdmin();
  const bucket = env.SUPABASE_STORAGE_BUCKET;
  const safeSlug = fileName
    .toLowerCase()
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9-_]/g, "-")
    .slice(0, 40) || "flyer";
  const path = `flyers/${Date.now()}-${safeSlug}-${randomUUID().slice(0, 8)}.${ext}`;

  const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path);
  if (error || !data) {
    throw new Error(
      `Error al generar URL de subida en Supabase Storage: ${error?.message ?? "Sin respuesta"}`
    );
  }

  return {
    path: data.path,
    signedUrl: data.signedUrl,
    token: data.token,
    publicUrl: getPublicFlyerUrl(data.path),
  };
}

export async function uploadFlyerImage(
  path: string,
  fileBuffer: ArrayBuffer | Uint8Array,
  contentType: string
) {
  const supabase = getSupabaseAdmin();
  const bucket = env.SUPABASE_STORAGE_BUCKET;

  const { data, error } = await supabase.storage.from(bucket).upload(path, fileBuffer, {
    contentType,
    upsert: true,
    cacheControl: "3600",
  });

  if (error) {
    throw new Error(`Error al subir flyer a Supabase Storage: ${error.message}`);
  }

  return {
    path: data.path,
    publicUrl: getPublicFlyerUrl(data.path),
  };
}

export async function deleteFlyerImage(path: string) {
  if (!path) return;
  const supabase = getSupabaseAdmin();
  const bucket = env.SUPABASE_STORAGE_BUCKET;

  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) {
    console.warn(`[Supabase Storage] No se pudo eliminar ${path}: ${error.message}`);
  }
}

export function getPublicFlyerUrl(path: string): string {
  const supabase = getSupabaseAdmin();
  const bucket = env.SUPABASE_STORAGE_BUCKET;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}
