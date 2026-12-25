import { requestFlyerUploadAction } from "@/features/flyers/actions/flyer.actions";

export type UploadedFlyerResult = {
  publicUrl: string;
  storagePath: string;
};

/**
 * Sube la imagen directamente a Supabase Storage mediante URL firmada
 * para evitar el límite de 4.5 MB del body en Vercel Serverless.
 */
export async function uploadFlyerDirectToSupabase(file: File): Promise<UploadedFlyerResult> {
  const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    throw new Error("Formato no permitido. Sube una imagen JPG, PNG o WEBP.");
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error("La imagen no debe superar los 10 MB.");
  }

  const signedRes = await requestFlyerUploadAction({
    fileName: file.name,
    contentType: file.type,
    fileSizeBytes: file.size,
  });

  if (!signedRes.success) {
    throw new Error(signedRes.error);
  }

  const uploadResponse = await fetch(signedRes.data.signedUrl, {
    method: "PUT",
    headers: {
      "Content-Type": file.type,
    },
    body: file,
  });

  if (!uploadResponse.ok) {
    throw new Error("Falló la subida directa del flyer a Supabase Storage.");
  }

  return {
    publicUrl: signedRes.data.publicUrl,
    storagePath: signedRes.data.path,
  };
}
