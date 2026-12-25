"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, ShieldCheck, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  createAdminAction,
  toggleAdminStatusAction,
} from "../actions/admin.actions";
import type { AdminListItem } from "../services/admin.service";

type AdminsClientProps = {
  initialAdmins: AdminListItem[];
  currentAdminId: string;
};

export function AdminsClient({ initialAdmins, currentAdminId }: AdminsClientProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"admin" | "super_admin">("admin");
  const [isPending, startTransition] = useTransition();

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createAdminAction({ fullName, email, password, role });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Administrador creado correctamente.");
      setFullName("");
      setEmail("");
      setPassword("");
      setRole("admin");
      setDialogOpen(false);
      router.refresh();
    });
  }

  function handleToggle(admin: AdminListItem) {
    startTransition(async () => {
      const res = await toggleAdminStatusAction({
        id: admin.id,
        isActive: !admin.isActive,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(admin.isActive ? "Cuenta desactivada." : "Cuenta activada.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Administradores
            </h1>
            <Badge variant="outline" className="border-success/40 text-success text-[10px]">
              Solo Super Admin
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Agrega cuentas para la jefa y asistentes de RR.HH. que gestionarán convocatorias y
            flyers.
          </p>
        </div>

        <Button onClick={() => setDialogOpen(true)} size="lg">
          <Plus className="size-4" />
          Nuevo administrador
        </Button>
      </div>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead>Nombre</TableHead>
              <TableHead>Correo</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Creado</TableHead>
              <TableHead className="text-right">Acción</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {initialAdmins.map((admin) => {
              const isSelf = admin.id === currentAdminId;
              return (
                <TableRow key={admin.id} className="border-border">
                  <TableCell className="font-medium text-foreground">
                    {admin.fullName}
                    {isSelf ? (
                      <span className="ml-2 text-xs text-muted-foreground">(Tú)</span>
                    ) : null}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {admin.email}
                  </TableCell>
                  <TableCell>
                    {admin.role === "super_admin" ? (
                      <Badge variant="default" className="text-[11px]">
                        <ShieldCheck className="size-3" />
                        Super Admin
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[11px]">
                        Admin RR.HH.
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {admin.isActive ? (
                      <Badge variant="outline" className="border-success/40 text-success">
                        Activo
                      </Badge>
                    ) : (
                      <Badge variant="destructive">Inactivo</Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {new Date(admin.createdAt).toLocaleDateString("es-PE")}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={isPending || isSelf}
                      title={
                        isSelf
                          ? "No puedes desactivar tu propia cuenta"
                          : admin.isActive
                            ? "Desactivar"
                            : "Activar"
                      }
                      onClick={() => handleToggle(admin)}
                    >
                      {admin.isActive ? (
                        <UserX className="size-3.5 text-warning" />
                      ) : (
                        <UserCheck className="size-3.5 text-success" />
                      )}
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md border-border bg-card">
          <DialogHeader>
            <DialogTitle>Agregar administrador</DialogTitle>
            <DialogDescription>
              El nuevo usuario podrá iniciar sesión en el panel web de Manuelita RR.HH.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Nombre completo</label>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jefa de RR.HH. - Ica"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Correo electrónico</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jefa.rrhh@manuelita.pe"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Contraseña inicial (mín. 8 caracteres)
              </label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                placeholder="••••••••"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Rol</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as "admin" | "super_admin")}
                className="flex h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="admin">Admin RR.HH. (trabajadores, convocatorias y flyers)</option>
                <option value="super_admin">Super Admin (también gestiona administradores)</option>
              </select>
            </div>

            <DialogFooter className="mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={isPending}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Creando..." : "Crear cuenta"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
