import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/env";

let cachedClient: SupabaseClient | null = null;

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
  const supabase = getSupabaseAdmin();
  const bucket = env.SUPABASE_STORAGE_BUCKET;

  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) {
    throw new Error(`Error al eliminar flyer de Supabase Storage: ${error.message}`);
  }
}

export function getPublicFlyerUrl(path: string): string {
  const supabase = getSupabaseAdmin();
  const bucket = env.SUPABASE_STORAGE_BUCKET;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}
