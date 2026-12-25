"use client";

import {
  BellRing,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import type { WorkerListItem, WorkerStats } from "../services/worker.service";
import { useWorkersManager } from "../hooks/use-workers-manager";

type WorkersClientProps = {
  initialWorkers: WorkerListItem[];
  stats: WorkerStats;
};

export function WorkersClient({ initialWorkers, stats }: WorkersClientProps) {
  const {
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    filteredWorkers,
    dialogOpen,
    setDialogOpen,
    form,
    setForm,
    isPending,
    openCreateDialog,
    openEditDialog,
    submitForm,
    toggleStatus,
    removeWorker,
  } = useWorkersManager(initialWorkers);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Padrón de trabajadores
          </h1>
          <p className="text-sm text-muted-foreground">
            Gestiona los DNIs autorizados para ingresar a la app móvil Android y recibir
            convocatorias.
          </p>
        </div>

        <Button onClick={openCreateDialog} size="lg">
          <Plus className="size-4" />
          Nuevo trabajador
        </Button>
      </div>

      {/* Bento strip asimétrico */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="md:col-span-5 rounded-xl border border-border bg-card p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Total en padrón</p>
            <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-foreground">
              {stats.total}
            </p>
          </div>
          <Badge variant="outline" className="font-mono text-xs">
            BD en vivo
          </Badge>
        </div>

        <div className="md:col-span-4 rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Habilitados (Login DNI)</p>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-success">
            {stats.active}
          </p>
        </div>

        <div className="md:col-span-3 rounded-xl border border-border bg-card p-4 flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Con Push Android</p>
            <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-foreground">
              {stats.withPush}
            </p>
          </div>
          <BellRing className="size-4 text-warning mt-1" />
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por DNI, nombre o cultivo..."
            className="pl-8"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1 w-fit">
          {(
            [
              { value: "all", label: "Todos" },
              { value: "active", label: "Activos" },
              { value: "inactive", label: "Inactivos" },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setStatusFilter(option.value)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                statusFilter === option.value
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabla densa */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="w-28">DNI</TableHead>
              <TableHead>Trabajador</TableHead>
              <TableHead>Cultivos previos</TableHead>
              <TableHead>Teléfono</TableHead>
              <TableHead className="text-center">App / Push</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredWorkers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-28 text-center text-muted-foreground">
                  {initialWorkers.length === 0
                    ? "Aún no hay trabajadores registrados. Crea el primero para probar el login por DNI en el APK."
                    : "No se encontraron trabajadores con ese filtro."}
                </TableCell>
              </TableRow>
            ) : (
              filteredWorkers.map((worker) => (
                <TableRow key={worker.id} className="border-border">
                  <TableCell className="font-mono font-medium text-foreground">
                    {worker.dni}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-foreground">{worker.fullName}</div>
                    {worker.notes ? (
                      <div className="text-xs text-muted-foreground truncate max-w-xs">
                        {worker.notes}
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {worker.crops.length > 0 ? (
                        worker.crops.map((crop) => (
                          <Badge key={crop} variant="secondary" className="text-[11px]">
                            {crop}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {worker.phone || "—"}
                  </TableCell>
                  <TableCell className="text-center">
                    {worker.pushDevicesCount > 0 ? (
                      <Badge
                        variant="outline"
                        className="border-success/40 text-success font-mono text-[11px]"
                      >
                        <BellRing className="size-3" />
                        {worker.pushDevicesCount}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">Sin vincular</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {worker.isActive ? (
                      <Badge variant="outline" className="border-success/40 text-success">
                        Activo
                      </Badge>
                    ) : (
                      <Badge variant="destructive">Inactivo</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Editar"
                        onClick={() => openEditDialog(worker)}
                        disabled={isPending}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title={worker.isActive ? "Deshabilitar" : "Habilitar"}
                        onClick={() => toggleStatus(worker)}
                        disabled={isPending}
                      >
                        {worker.isActive ? (
                          <UserX className="size-3.5 text-warning" />
                        ) : (
                          <UserCheck className="size-3.5 text-success" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Eliminar"
                        onClick={() => removeWorker(worker)}
                        disabled={isPending}
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Modal crear/editar */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md border-border bg-card">
          <DialogHeader>
            <DialogTitle>
              {form.id ? "Editar trabajador" : "Registrar trabajador"}
            </DialogTitle>
            <DialogDescription>
              El trabajador podrá iniciar sesión en el APK únicamente con su DNI de 8 dígitos.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submitForm} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">DNI (8 dígitos)</label>
                <Input
                  value={form.dni}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      dni: e.target.value.replace(/\D/g, "").slice(0, 8),
                    }))
                  }
                  placeholder="71234567"
                  className="font-mono"
                  maxLength={8}
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Teléfono (opcional)</label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                  placeholder="956123456"
                  className="font-mono"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Nombre completo</label>
              <Input
                value={form.fullName}
                onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
                placeholder="María Torres Quispe"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Cultivos previos (separados por coma)
              </label>
              <Input
                value={form.cropsText}
                onChange={(e) => setForm((prev) => ({ ...prev, cropsText: e.target.value }))}
                placeholder="Uva, Arándano, Espárrago"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Notas internas</label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder="Ej. Cosechó campaña uva 2025, buen desempeño."
                rows={2}
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-foreground pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                className="accent-primary"
              />
              Habilitado para ingresar a la app móvil
            </label>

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
                {isPending ? "Guardando..." : form.id ? "Guardar cambios" : "Registrar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
