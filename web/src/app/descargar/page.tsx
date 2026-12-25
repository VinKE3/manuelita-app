import Image from "next/image";
import { Download, IdCard, ShieldCheck, Smartphone } from "lucide-react";

const DEFAULT_APK_URL =
  "https://expo.dev/accounts/vink3s-team/projects/manuelita-app/builds/4aa16ff0-89cb-43e8-8437-1eccf57434f7";

export const dynamic = "force-dynamic";

export default async function DescargarAppPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;
  const apkUrl = process.env.NEXT_PUBLIC_APK_DOWNLOAD_URL || DEFAULT_APK_URL;
  const hasRef = typeof ref === "string" && /^\d{8}$/.test(ref.trim());

  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center gap-3">
          <Image
            src="/brand/manuelita-logo-light.png"
            alt="Manuelita"
            width={220}
            height={51}
            priority
            className="h-12 w-auto"
          />
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            App de Convocatorias
          </h1>
          <p className="text-sm text-muted-foreground max-w-xs">
            Recibe avisos de cosecha, poda, raleo y comunicados del Fundo Manuelita en Ica.
          </p>
        </div>

        {hasRef ? (
          <div className="rounded-xl border border-success/30 bg-accent px-4 py-3 text-center">
            <p className="text-sm font-medium text-accent-foreground">
              Un compañero del Fundo Manuelita te invitó a postular a las próximas campañas.
            </p>
          </div>
        ) : null}

        <div className="rounded-2xl border border-border bg-card p-6 space-y-5 shadow-sm">
          <a
            href={apkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-14 w-full items-center justify-center gap-2.5 rounded-xl bg-primary text-primary-foreground text-base font-bold transition-opacity hover:opacity-90"
          >
            <Download className="size-5" />
            DESCARGAR APP ANDROID (.APK)
          </a>

          <div className="space-y-3 pt-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Cómo empezar en 3 pasos
            </p>

            <div className="flex items-start gap-3">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <Smartphone className="size-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">1. Instala la app</p>
                <p className="text-xs text-muted-foreground">
                  Descarga el archivo APK en tu celular Android y presiona Instalar.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <IdCard className="size-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">2. Ingresa con tu DNI</p>
                <p className="text-xs text-muted-foreground">
                  Si ya trabajaste antes, entras directo. Si eres nuevo, te registras en 20 segundos
                  con tu nombre, teléfono y labor.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <ShieldCheck className="size-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  3. Confirma tu asistencia
                </p>
                <p className="text-xs text-muted-foreground">
                  Activa las notificaciones para enterarte primero cuando se abran cupos.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          Fundo Manuelita — Ica, Perú • Uso exclusivo para convocatorias laborales
        </p>
      </div>
    </main>
  );
}
