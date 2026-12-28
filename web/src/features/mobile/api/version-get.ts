import { NextResponse } from "next/server";

const DEFAULT_NATIVE_VERSION = "1.0.0";
const DEFAULT_APK_DOWNLOAD_URL = "https://manuelita-app.vercel.app/descargar";

export async function getMobileVersion() {
  const latestNativeVersion =
    process.env.MOBILE_LATEST_NATIVE_VERSION?.trim() || DEFAULT_NATIVE_VERSION;
  const minNativeVersion =
    process.env.MOBILE_MIN_NATIVE_VERSION?.trim() || DEFAULT_NATIVE_VERSION;
  const apkDownloadUrl =
    process.env.NEXT_PUBLIC_APK_DOWNLOAD_URL?.trim() || DEFAULT_APK_DOWNLOAD_URL;
  const message = process.env.MOBILE_UPDATE_MESSAGE?.trim() || null;

  return NextResponse.json(
    {
      latestNativeVersion,
      minNativeVersion,
      apkDownloadUrl,
      message,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
