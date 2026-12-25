import Image from "next/image";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DashboardNav } from "@/components/shared/dashboard-nav";
import { logoutAdminAction } from "@/features/auth/actions/auth.actions";
import { getAdminSession } from "@/lib/security/action-guard";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) {
    redirect("/login");
  }

  const isSuperAdmin = session.role === "super_admin";

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <aside className="hidden md:flex md:w-64 md:flex-col border-r border-border bg-card/40 shrink-0">
        <div className="flex h-16 flex-col justify-center gap-0.5 border-b border-border px-4">
          <Image
            src="/brand/manuelita-logo-dark.png"
            alt="Manuelita"
            width={132}
            height={30}
            priority
            className="hidden dark:block h-7 w-auto self-start"
          />
          <Image
            src="/brand/manuelita-logo-light.png"
            alt="Manuelita"
            width={132}
            height={31}
            priority
            className="block dark:hidden h-7 w-auto self-start"
          />
          <p className="truncate font-mono text-[10px] text-muted-foreground pl-0.5">
            Fundo Ica • RR.HH.
          </p>
        </div>

        <div className="flex-1 p-3">
          <DashboardNav isSuperAdmin={isSuperAdmin} />
        </div>

        <div className="border-t border-border p-3 space-y-3">
          <div className="space-y-1 px-2">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-medium text-foreground">
                {session.fullName ?? "Administrador"}
              </p>
              <Badge
                variant={isSuperAdmin ? "default" : "secondary"}
                className="text-[10px] shrink-0"
              >
                {isSuperAdmin ? "Super Admin" : "Admin"}
              </Badge>
            </div>
            <p className="truncate font-mono text-[11px] text-muted-foreground">
              {session.email}
            </p>
          </div>

          <form action={logoutAdminAction}>
            <Button type="submit" variant="outline" size="sm" className="w-full justify-start">
              <LogOut className="size-3.5" />
              Cerrar sesión
            </Button>
          </form>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex md:hidden items-center justify-between gap-3 border-b border-border bg-card/60 px-4 h-14">
          <div className="flex items-center gap-2">
            <Image
              src="/brand/manuelita-logo-dark.png"
              alt="Manuelita"
              width={118}
              height={27}
              priority
              className="hidden dark:block h-6 w-auto"
            />
            <Image
              src="/brand/manuelita-logo-light.png"
              alt="Manuelita"
              width={118}
              height={28}
              priority
              className="block dark:hidden h-6 w-auto"
            />
          </div>
          <form action={logoutAdminAction}>
            <Button type="submit" variant="ghost" size="sm">
              <LogOut className="size-3.5" />
              Salir
            </Button>
          </form>
        </header>

        <div className="md:hidden border-b border-border bg-card/30 px-3 py-2">
          <DashboardNav isSuperAdmin={isSuperAdmin} />
        </div>

        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
