"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { loginAdminAction } from "@/features/auth/actions/auth.actions";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const result = await loginAdminAction({ email, password });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Sesión iniciada correctamente.");
      router.push(result.redirectTo);
      router.refresh();
    });
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <Image
            src="/brand/manuelita-logo-light.png"
            alt="Manuelita"
            width={210}
            height={49}
            priority
            className="h-12 w-auto"
          />
          <p className="text-sm text-muted-foreground">
            Panel de convocatorias, flyers y padrón — Fundo Ica
          </p>
        </div>

        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Acceso administrativo</CardTitle>
            <CardDescription className="text-sm">
              Ingresa con tu cuenta de Recursos Humanos o Super Admin.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="email" className="text-sm font-medium text-foreground">
                  Correo electrónico
                </label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="rrhh@manuelita.pe"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={isPending}
                  className="h-10"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="password" className="text-sm font-medium text-foreground">
                  Contraseña
                </label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={isPending}
                  className="h-10"
                />
              </div>

              <Button type="submit" className="w-full h-10 text-sm font-semibold" disabled={isPending}>
                <Lock className="size-4" />
                {isPending ? "Verificando..." : "Ingresar al panel"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center font-mono text-xs text-muted-foreground">
          Sesión protegida • HMAC-SHA256
        </p>
      </div>
    </main>
  );
}
