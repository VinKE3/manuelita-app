"use client";

import {
  BellRing,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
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
import { WORKER_LABORS } from "../schemas/worker.schema";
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
    importOpen,
    setImportOpen,
    importFileName,
    parsedImport,
    parsingFile,
    openImportDialog,
    handleSelectImportFile,
    confirmBulkImport,
    downloadTemplate,
  } = useWorkersManager(initialWorkers);

  const laborEntries = Object.entries(stats.laborBreakdown).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Padrón de trabajadores
          </h1>
          <p className="text-sm text-muted-foreground">
            Gestiona el padrón de RR.HH., importa desde Excel y revisa los nuevos registros que
            llegan desde la app móvil.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="lg" onClick={openImportDialog}>
            <FileSpreadsheet className="size-4 text-success" />
            Importar Excel
          </Button>
          <Button onClick={openCreateDialog} size="lg">
            <Plus className="size-4" />
            Nuevo trabajador
          </Button>
        </div>
      </div>

      {/* Bento strip asimétrico */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-4 rounded-xl border border-border bg-card p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Total en padrón</p>
            <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-foreground">
              {stats.total}
            </p>
          </div>
          <Badge variant="outline" className="font-mono text-xs">
            Supabase en vivo
          </Badge>
        </div>

        <div className="lg:col-span-3 rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Habilitados (Login DNI)</p>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-success">
            {stats.active}
          </p>
        </div>

        <div className="lg:col-span-3 rounded-xl border border-border bg-card p-4 flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Auto-registrados (App)</p>
            <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-warning">
              {stats.selfRegistered}
            </p>
          </div>
          <Sparkles className="size-4 text-warning mt-1" />
        </div>

        <div className="lg:col-span-2 rounded-xl border border-border bg-card p-4 flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Con Push</p>
            <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-foreground">
              {stats.withPush}
            </p>
          </div>
          <BellRing className="size-4 text-success mt-1" />
        </div>
      </div>

      {/* Distribución rápida por labor */}
      {laborEntries.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-muted-foreground">Distribución por labor:</span>
          {laborEntries.map(([laborName, total]) => (
            <Badge
              key={laborName}
              variant="outline"
              className="bg-card font-mono text-[11px] gap-1.5"
            >
              <span className="font-sans font-medium text-foreground">{laborName}</span>
              <span className="text-success font-semibold">{total}</span>
            </Badge>
          ))}
        </div>
      ) : null}

      {/* Filtros */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por DNI, nombre, labor o referente..."
            className="pl-8 bg-card"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-card p-1 w-fit">
          {(
            [
              { value: "all", label: "Todos" },
              { value: "active", label: "Activos" },
              { value: "self_registered", label: "Nuevos (App)" },
              { value: "inactive", label: "Inactivos" },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setStatusFilter(option.value)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                statusFilter === option.value
                  ? "bg-primary text-primary-foreground"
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
            <TableRow className="border-border bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-28">DNI</TableHead>
              <TableHead>Trabajador</TableHead>
              <TableHead>Labor</TableHead>
              <TableHead>Origen / Referido</TableHead>
              <TableHead>Teléfono</TableHead>
              <TableHead className="text-center">App / Push</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredWorkers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-28 text-center text-muted-foreground">
                  {initialWorkers.length === 0
                    ? "Aún no hay trabajadores registrados. Crea el primero o importa tu Excel."
                    : "No se encontraron trabajadores con ese filtro."}
                </TableCell>
              </TableRow>
            ) : (
              filteredWorkers.map((worker) => (
                <TableRow key={worker.id} className="border-border">
                  <TableCell className="font-mono font-semibold text-foreground">
                    {worker.dni}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-foreground">{worker.fullName}</div>
                    {worker.crops.length > 0 ? (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {worker.crops.map((crop) => (
                          <span
                            key={crop}
                            className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                          >
                            {crop}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    {worker.labor ? (
                      <Badge variant="secondary" className="text-xs font-medium">
                        {worker.labor}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      {worker.source === "self_registered" ? (
                        <Badge
                          variant="outline"
                          className="border-warning/50 bg-warning/10 text-warning text-[11px]"
                        >
                          Auto-registro
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[11px] text-muted-foreground">
                          Padrón RR.HH.
                        </Badge>
                      )}
                      {worker.referredByDni ? (
                        <div className="text-[11px] text-muted-foreground">
                          Ref:{" "}
                          <span className="font-medium text-foreground">
                            {worker.referredByName ?? worker.referredByDni}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-foreground">
                    {worker.phone || "—"}
                  </TableCell>
                  <TableCell className="text-center">
                    {worker.pushDevicesCount > 0 ? (
                      <Badge
                        variant="outline"
                        className="border-success/40 bg-success/10 text-success font-mono text-[11px]"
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
                      <Badge
                        variant="outline"
                        className="border-success/40 bg-success/10 text-success"
                      >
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
                <label className="text-xs font-medium text-foreground">Teléfono / WhatsApp</label>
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

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Labor principal</label>
                <select
                  value={form.labor}
                  onChange={(e) => setForm((prev) => ({ ...prev, labor: e.target.value }))}
                  className="flex h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none"
                >
                  <option value="">Sin especificar</option>
                  {WORKER_LABORS.map((labor) => (
                    <option key={labor} value={labor}>
                      {labor}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Cultivos (coma)</label>
                <Input
                  value={form.cropsText}
                  onChange={(e) => setForm((prev) => ({ ...prev, cropsText: e.target.value }))}
                  placeholder="Uva, Arándano"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Referido por DNI (opcional)
              </label>
              <Input
                value={form.referredByDni}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    referredByDni: e.target.value.replace(/\D/g, "").slice(0, 8),
                  }))
                }
                placeholder="Ej. 71234567"
                className="font-mono"
                maxLength={8}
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

      {/* Modal importar padrón desde Excel */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-xl border-border bg-card">
          <DialogHeader>
            <DialogTitle>Importar trabajadores desde Excel / CSV</DialogTitle>
            <DialogDescription>
              Carga masiva para cientos o miles de trabajadores. Si un DNI ya existe, actualiza sus
              datos y lo habilita.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 p-3">
              <div className="text-xs text-muted-foreground">
                Columnas esperadas:{" "}
                <strong className="text-foreground">
                  DNI, Nombre Completo, Telefono, Labor, Cultivos
                </strong>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={downloadTemplate}>
                <Download className="size-3.5" />
                Descargar plantilla
              </Button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Selecciona tu archivo (.xlsx, .xls o .csv)
              </label>
              <Input
                type="file"
                accept=".xlsx,.xls,.csv"
                disabled={parsingFile || isPending}
                onChange={(e) => void handleSelectImportFile(e.target.files?.[0] ?? null)}
              />
              {importFileName ? (
                <p className="text-[11px] font-mono text-muted-foreground">{importFileName}</p>
              ) : null}
            </div>

            {parsingFile ? (
              <p className="text-center text-sm text-muted-foreground py-4">
                Analizando archivo...
              </p>
            ) : parsedImport ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Badge
                    variant="outline"
                    className="border-success/40 bg-success/10 text-success font-mono"
                  >
                    {parsedImport.validRows.length} válidos listos
                  </Badge>
                  {parsedImport.invalidRows.length > 0 ? (
                    <Badge variant="destructive" className="font-mono">
                      {parsedImport.invalidRows.length} con observaciones
                    </Badge>
                  ) : null}
                </div>

                {parsedImport.validRows.length > 0 ? (
                  <div className="rounded-lg border border-border overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border bg-muted/30">
                          <TableHead className="text-xs">DNI</TableHead>
                          <TableHead className="text-xs">Nombre</TableHead>
                          <TableHead className="text-xs">Labor</TableHead>
                          <TableHead className="text-xs">Teléfono</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {parsedImport.validRows.slice(0, 5).map((row, idx) => (
                          <TableRow key={`${row.dni}-${idx}`} className="border-border">
                            <TableCell className="font-mono text-xs">{row.dni}</TableCell>
                            <TableCell className="text-xs">{row.fullName}</TableCell>
                            <TableCell className="text-xs">{row.labor ?? "—"}</TableCell>
                            <TableCell className="font-mono text-xs">
                              {row.phone ?? "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    {parsedImport.validRows.length > 5 ? (
                      <div className="border-t border-border bg-muted/20 px-3 py-1.5 text-[11px] text-muted-foreground">
                        ... y {parsedImport.validRows.length - 5} trabajadores más.
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {parsedImport.invalidRows.length > 0 ? (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-2.5 text-xs text-destructive space-y-1 max-h-24 overflow-y-auto">
                    {parsedImport.invalidRows.slice(0, 5).map((bad) => (
                      <div key={`${bad.rowNumber}-${bad.rawDni}`}>
                        Fila {bad.rowNumber}: {bad.reason} ({bad.rawDni || "sin DNI"})
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setImportOpen(false)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={confirmBulkImport}
              disabled={isPending || !parsedImport || parsedImport.validRows.length === 0}
            >
              <Upload className="size-4" />
              {isPending
                ? "Importando..."
                : `Importar ${parsedImport?.validRows.length ?? 0} trabajadores`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
