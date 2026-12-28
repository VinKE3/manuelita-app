import { requestFlyerUploadAction } from "@/features/flyers/actions/flyer.actions";

export type UploadedFlyerResult = {
  publicUrl: string;
  storagePath: string;
  originalBytes: number;
  uploadedBytes: number;
};

const MAX_DIMENSION_PX = 1400;
const COMPRESS_THRESHOLD_BYTES = 250 * 1024;
const WEBP_QUALITY = 0.82;

/**
 * Comprime automáticamente imágenes pesadas (ej. exports de Canva de 5–8 MB)
 * a WebP ligero (~150–250 KB) en el navegador para ahorrar datos en campo (Ica).
 */
async function compressImageToWebp(file: File): Promise<File> {
  if (file.size <= COMPRESS_THRESHOLD_BYTES) {
    return file;
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new window.Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("No se pudo decodificar la imagen."));
        image.src = objectUrl;
      });

      const longestSide = Math.max(img.naturalWidth, img.naturalHeight);
      const scale = longestSide > MAX_DIMENSION_PX ? MAX_DIMENSION_PX / longestSide : 1;
      const targetWidth = Math.max(1, Math.round(img.naturalWidth * scale));
      const targetHeight = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;

      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, "image/webp", WEBP_QUALITY);
      });

      if (!blob || blob.size >= file.size) {
        return file;
      }

      const baseName = file.name.replace(/\.[^.]+$/, "") || "flyer";
      return new File([blob], `${baseName}.webp`, { type: "image/webp" });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}

/**
 * Comprime y sube la imagen directamente a Supabase Storage mediante URL firmada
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

  const originalBytes = file.size;
  const optimizedFile = await compressImageToWebp(file);

  const signedRes = await requestFlyerUploadAction({
    fileName: optimizedFile.name,
    contentType: optimizedFile.type,
    fileSizeBytes: optimizedFile.size,
  });

  if (!signedRes.success) {
    throw new Error(signedRes.error);
  }

  const uploadResponse = await fetch(signedRes.data.signedUrl, {
    method: "PUT",
    headers: {
      "Content-Type": optimizedFile.type,
    },
    body: optimizedFile,
  });

  if (!uploadResponse.ok) {
    throw new Error("Falló la subida directa del flyer a Supabase Storage.");
  }

  return {
    publicUrl: signedRes.data.publicUrl,
    storagePath: signedRes.data.path,
    originalBytes,
    uploadedBytes: optimizedFile.size,
  };
}
