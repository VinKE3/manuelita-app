"use client";

import Image from "next/image";
import {
  Bell,
  Calendar,
  Copy,
  Eye,
  EyeOff,
  FileSpreadsheet,
  ImagePlus,
  Lock,
  LockOpen,
  MapPin,
  Plus,
  Trash2,
  Users,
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
import type { FlyerListItem } from "@/features/flyers/services/flyer.service";
import type { ConvocatoriaListItem } from "../services/convocatoria.service";
import { useConvocatoriasFlyers } from "../hooks/use-convocatorias-flyers";

type Props = {
  initialConvocatorias: ConvocatoriaListItem[];
  initialFlyers: FlyerListItem[];
};

const STATUS_BADGE = {
  open: { label: "ABIERTA", className: "border-success/40 text-success" },
  full: { label: "AFORO LLENO", className: "border-warning/40 text-warning" },
  closed: { label: "CERRADA", className: "border-border text-muted-foreground" },
} as const;

export function ConvocatoriasFlyersClient({ initialConvocatorias, initialFlyers }: Props) {
  const state = useConvocatoriasFlyers();
  const busy = state.isPending || state.isUploading;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Flyers y Convocatorias
          </h1>
          <p className="text-sm text-muted-foreground">
            Publica campañas de cosecha/destajo con aforo máximo y envía notificaciones push al APK
            Android.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => state.setFlyerDialogOpen(true)}>
            <ImagePlus className="size-4" />
            Nuevo flyer
          </Button>
          <Button onClick={() => state.setConvDialogOpen(true)}>
            <Plus className="size-4" />
            Nueva convocatoria
          </Button>
        </div>
      </div>

      {/* Segmented tabs */}
      <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1 w-fit">
        <button
          type="button"
          onClick={() => state.setActiveTab("convocatorias")}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            state.activeTab === "convocatorias"
              ? "bg-muted text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Convocatorias ({initialConvocatorias.length})
        </button>
        <button
          type="button"
          onClick={() => state.setActiveTab("flyers")}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            state.activeTab === "flyers"
              ? "bg-muted text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Flyers y Comunicados ({initialFlyers.length})
        </button>
      </div>

      {state.activeTab === "convocatorias" ? (
        initialConvocatorias.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card/40 p-12 text-center text-sm text-muted-foreground">
            Aún no hay convocatorias creadas. Publica la primera para que aparezca en el celular
            Android de prueba.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {initialConvocatorias.map((conv) => {
              const badge = STATUS_BADGE[conv.status];
              const pct = Math.min(
                100,
                Math.round((conv.confirmedCount / Math.max(conv.maxCapacity, 1)) * 100)
              );

              return (
                <article
                  key={conv.id}
                  className="rounded-xl border border-border bg-card overflow-hidden flex flex-col"
                >
                  {conv.flyerImageUrl ? (
                    <div className="relative h-44 w-full bg-muted border-b border-border">
                      <Image
                        src={conv.flyerImageUrl}
                        alt={conv.title}
                        fill
                        className="object-cover"
                        sizes="(max-width: 1024px) 100vw, 50vw"
                      />
                    </div>
                  ) : null}

                  <div className="p-4 flex-1 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary" className="text-[11px]">
                            {conv.crop}
                          </Badge>
                          <Badge variant="outline" className="text-[11px]">
                            {conv.modality}
                          </Badge>
                          <Badge variant="outline" className={`text-[10px] font-mono ${badge.className}`}>
                            {badge.label}
                          </Badge>
                        </div>
                        <h3 className="text-base font-semibold text-foreground leading-snug">
                          {conv.title}
                        </h3>
                      </div>

                      {conv.hideWhenFull ? (
                        <Badge variant="outline" className="text-[10px] shrink-0">
                          Se oculta al llenarse
                        </Badge>
                      ) : null}
                    </div>

                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {conv.description}
                    </p>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-3" />
                        {new Date(conv.startDate).toLocaleDateString("es-PE", {
                          day: "2-digit",
                          month: "short",
                        })}{" "}
                        →{" "}
                        {new Date(conv.endDate).toLocaleDateString("es-PE", {
                          day: "2-digit",
                          month: "short",
                        })}{" "}
                        (7 días)
                      </span>
                      {conv.meetingPoint ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" />
                          {conv.meetingPoint}
                        </span>
                      ) : null}
                    </div>

                    {/* Barra de aforo en vivo */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Confirmados</span>
                        <span className="font-mono font-medium text-foreground">
                          {conv.confirmedCount} / {conv.maxCapacity} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            pct >= 100 ? "bg-warning" : "bg-success"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {conv.lastPushSentAt ? (
                      <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                        <Bell className="size-3 text-warning shrink-0" />
                        Último push:{" "}
                        {new Date(conv.lastPushSentAt).toLocaleString("es-PE", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        • {conv.lastPushSentCount} disp.
                      </div>
                    ) : null}

                    <div className="mt-auto pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => state.openConfirmations(conv)}
                        disabled={busy}
                      >
                        <Users className="size-3.5" />
                        Ver confirmados
                      </Button>

                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => state.pushConvocatoria(conv)}
                          disabled={busy}
                          title="Enviar notificación push a todos los dispositivos"
                        >
                          <Bell className="size-3.5 text-warning" />
                          Push
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => state.toggleConvocatoriaClosed(conv)}
                          disabled={busy}
                          title={conv.status === "closed" ? "Reabrir" : "Cerrar"}
                        >
                          {conv.status === "closed" ? (
                            <LockOpen className="size-3.5 text-success" />
                          ) : (
                            <Lock className="size-3.5" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => state.removeConvocatoria(conv)}
                          disabled={busy}
                          title="Eliminar"
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : initialFlyers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card/40 p-12 text-center text-sm text-muted-foreground">
          Aún no hay flyers independientes publicados. Sube uno para mostrarlo en el carrusel y
          pestaña de Flyers del APK.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {initialFlyers.map((flyer) => (
            <article
              key={flyer.id}
              className="rounded-xl border border-border bg-card overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[4/3] w-full bg-muted border-b border-border">
                <Image
                  src={flyer.imageUrl}
                  alt={flyer.title}
                  fill
                  className="object-cover"
                  sizes="(max-width: 1024px) 50vw, 33vw"
                />
                <div className="absolute top-2 right-2">
                  <Badge
                    variant={flyer.isActive ? "outline" : "secondary"}
                    className={
                      flyer.isActive
                        ? "bg-background/90 border-success/50 text-success text-[10px]"
                        : "bg-background/90 text-[10px]"
                    }
                  >
                    {flyer.isActive ? "VISIBLE" : "OCULTO"}
                  </Badge>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col gap-2">
                <h3 className="text-sm font-semibold text-foreground">{flyer.title}</h3>
                {flyer.description ? (
                  <p className="text-xs text-muted-foreground line-clamp-2">{flyer.description}</p>
                ) : null}
                {flyer.convocatoriaTitle ? (
                  <Badge variant="secondary" className="w-fit text-[10px]">
                    Vinculado: {flyer.convocatoriaTitle}
                  </Badge>
                ) : null}
                {flyer.lastPushSentAt ? (
                  <div className="flex items-center gap-1 font-mono text-[10.5px] text-muted-foreground">
                    <Bell className="size-3 text-warning shrink-0" />
                    Push:{" "}
                    {new Date(flyer.lastPushSentAt).toLocaleString("es-PE", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    • {flyer.lastPushSentCount} disp.
                  </div>
                ) : null}

                <div className="mt-auto pt-3 border-t border-border flex items-center justify-between gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => state.pushFlyer(flyer)}
                    disabled={busy}
                  >
                    <Bell className="size-3.5 text-warning" />
                    Enviar Push
                  </Button>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => state.toggleFlyer(flyer)}
                      disabled={busy}
                      title={flyer.isActive ? "Ocultar" : "Mostrar"}
                    >
                      {flyer.isActive ? (
                        <EyeOff className="size-3.5" />
                      ) : (
                        <Eye className="size-3.5 text-success" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => state.removeFlyer(flyer)}
                      disabled={busy}
                      title="Eliminar"
                    >
                      <Trash2 className="size-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal: Nueva convocatoria */}
      <Dialog open={state.convDialogOpen} onOpenChange={state.setConvDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto border-border bg-card">
          <DialogHeader>
            <DialogTitle>Nueva convocatoria</DialogTitle>
            <DialogDescription>
              Define el aforo máximo y el comportamiento cuando se completen los cupos.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={state.submitConvocatoria} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Título</label>
              <Input
                value={state.convForm.title}
                onChange={(e) =>
                  state.setConvForm((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="Cosecha de Uva Red Globe - Turno Mañana"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Cultivo</label>
                <Input
                  value={state.convForm.crop}
                  onChange={(e) =>
                    state.setConvForm((prev) => ({ ...prev, crop: e.target.value }))
                  }
                  placeholder="Uva, Arándano..."
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Modalidad</label>
                <select
                  value={state.convForm.modality}
                  onChange={(e) =>
                    state.setConvForm((prev) => ({ ...prev, modality: e.target.value }))
                  }
                  className="flex h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none"
                >
                  <option value="Destajo">Destajo</option>
                  <option value="Cosecha">Cosecha</option>
                  <option value="Packing">Packing</option>
                  <option value="Jornal">Jornal</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Inicio de semana (7 días automático)
                </label>
                <Input
                  type="datetime-local"
                  value={state.convForm.startDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    let computedEnd = "";
                    if (val) {
                      const d = new Date(val);
                      if (!Number.isNaN(d.getTime())) {
                        d.setDate(d.getDate() + 7);
                        const pad = (n: number) => String(n).padStart(2, "0");
                        computedEnd = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
                      }
                    }
                    state.setConvForm((prev) => ({
                      ...prev,
                      startDate: val,
                      endDate: computedEnd,
                    }));
                  }}
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Aforo máximo (cupos)</label>
                <Input
                  type="number"
                  min={1}
                  max={5000}
                  value={state.convForm.maxCapacity}
                  onChange={(e) =>
                    state.setConvForm((prev) => ({ ...prev, maxCapacity: e.target.value }))
                  }
                  className="font-mono"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Punto de recojo / ingreso</label>
              <Input
                value={state.convForm.meetingPoint}
                onChange={(e) =>
                  state.setConvForm((prev) => ({ ...prev, meetingPoint: e.target.value }))
                }
                placeholder="Garita Principal Fundo Ica — 05:30 AM"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Descripción y requisitos</label>
              <Textarea
                value={state.convForm.description}
                onChange={(e) =>
                  state.setConvForm((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="Llevar DNI físico, sombrero y agua. Movilidad incluida desde Plaza de Armas."
                rows={3}
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Flyer opcional (subida directa a Supabase Storage)
              </label>
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) =>
                  state.setConvForm((prev) => ({
                    ...prev,
                    file: e.target.files?.[0] ?? null,
                  }))
                }
              />
            </div>

            <div className="space-y-2 pt-1 rounded-lg border border-border bg-muted/30 p-3">
              <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.convForm.hideWhenFull}
                  onChange={(e) =>
                    state.setConvForm((prev) => ({ ...prev, hideWhenFull: e.target.checked }))
                  }
                  className="accent-primary"
                />
                Ocultar convocatoria en la app al llegar al aforo máximo
              </label>
              <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.convForm.sendPush}
                  onChange={(e) =>
                    state.setConvForm((prev) => ({ ...prev, sendPush: e.target.checked }))
                  }
                  className="accent-primary"
                />
                Enviar notificación push automáticamente al publicar
              </label>
              {state.convForm.sendPush ? (
                <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer pl-5">
                  <input
                    type="checkbox"
                    checked={state.convForm.targetCropOnly}
                    onChange={(e) =>
                      state.setConvForm((prev) => ({
                        ...prev,
                        targetCropOnly: e.target.checked,
                      }))
                    }
                    className="accent-primary"
                  />
                  Solo a trabajadores con experiencia previa en este cultivo
                </label>
              ) : null}
            </div>

            <DialogFooter className="mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => state.setConvDialogOpen(false)}
                disabled={busy}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={busy}>
                {state.isUploading
                  ? "Subiendo flyer..."
                  : state.isPending
                    ? "Publicando..."
                    : "Publicar convocatoria"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Nuevo flyer */}
      <Dialog open={state.flyerDialogOpen} onOpenChange={state.setFlyerDialogOpen}>
        <DialogContent className="sm:max-w-md border-border bg-card">
          <DialogHeader>
            <DialogTitle>Subir flyer o comunicado</DialogTitle>
            <DialogDescription>
              La imagen se sube directo a Supabase Storage (JPG, PNG o WEBP hasta 10 MB).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={state.submitFlyer} className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Título</label>
              <Input
                value={state.flyerForm.title}
                onChange={(e) =>
                  state.setFlyerForm((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="Horario de buses - Campaña Arándano"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Imagen del flyer</label>
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) =>
                  state.setFlyerForm((prev) => ({
                    ...prev,
                    file: e.target.files?.[0] ?? null,
                  }))
                }
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Descripción (opcional)</label>
              <Textarea
                value={state.flyerForm.description}
                onChange={(e) =>
                  state.setFlyerForm((prev) => ({ ...prev, description: e.target.value }))
                }
                rows={2}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Vincular a una convocatoria (opcional)
              </label>
              <select
                value={state.flyerForm.convocatoriaId}
                onChange={(e) =>
                  state.setFlyerForm((prev) => ({
                    ...prev,
                    convocatoriaId: e.target.value,
                  }))
                }
                className="flex h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none"
              >
                <option value="">Sin vincular (comunicado general)</option>
                {initialConvocatorias.map((conv) => (
                  <option key={conv.id} value={conv.id}>
                    {conv.title}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs text-foreground pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={state.flyerForm.sendPush}
                onChange={(e) =>
                  state.setFlyerForm((prev) => ({ ...prev, sendPush: e.target.checked }))
                }
                className="accent-primary"
              />
              Notificar por push a los trabajadores al publicar
            </label>

            <DialogFooter className="mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => state.setFlyerDialogOpen(false)}
                disabled={busy}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={busy}>
                {state.isUploading
                  ? "Subiendo imagen..."
                  : state.isPending
                    ? "Guardando..."
                    : "Publicar flyer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Trabajadores confirmados */}
      <Dialog open={state.confirmationsOpen} onOpenChange={state.setConfirmationsOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto border-border bg-card">
          <DialogHeader>
            <DialogTitle>Asistencia confirmada</DialogTitle>
            <DialogDescription>{state.selectedConv?.title}</DialogDescription>
          </DialogHeader>

          {state.loadingConfirmations ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Cargando trabajadores confirmados...
            </p>
          ) : state.confirmations.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Aún nadie ha confirmado asistencia desde la app móvil.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className="border-success/40 bg-success/10 text-success font-mono text-xs"
                  >
                    {state.confirmations.length} / {state.selectedConv?.maxCapacity ?? "—"} confirmados
                  </Badge>
                  <Badge
                    variant="outline"
                    className="border-border bg-muted/60 text-foreground font-mono text-xs"
                  >
                    {state.confirmations.filter((c) => Boolean(c.checkedInAt)).length} /{" "}
                    {state.confirmations.length} ingresaron
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void state.copyConfirmationsWhatsApp()}
                  >
                    <Copy className="size-3.5" />
                    Copiar para WhatsApp
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={state.exportConfirmationsExcel}
                  >
                    <FileSpreadsheet className="size-3.5" />
                    Descargar Excel (.xlsx)
                  </Button>
                </div>
              </div>

              <div className="rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border bg-muted/40">
                      <TableHead>DNI</TableHead>
                      <TableHead>Nombre</TableHead>
                      <TableHead>Labor</TableHead>
                      <TableHead>Teléfono</TableHead>
                      <TableHead>Ingreso</TableHead>
                      <TableHead className="text-right">Confirmó</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {state.confirmations.map((item) => (
                      <TableRow key={item.id} className="border-border">
                        <TableCell className="font-mono text-xs font-semibold">
                          {item.dni}
                        </TableCell>
                        <TableCell className="text-xs font-medium">{item.fullName}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {item.labor || "—"}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {item.phone || "—"}
                        </TableCell>
                        <TableCell className="text-xs">
                          {item.checkedInAt ? (
                            <Badge
                              variant="outline"
                              className="border-success/40 bg-success/10 text-success font-mono text-[11px]"
                            >
                              Ingresó{" "}
                              {new Date(item.checkedInAt).toLocaleTimeString("es-PE", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">Pendiente</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono text-[11px] text-muted-foreground">
                          {new Date(item.confirmedAt).toLocaleString("es-PE", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>
    </div>
  );
}
