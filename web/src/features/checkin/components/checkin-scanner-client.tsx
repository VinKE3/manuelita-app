"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import jsQR from "jsqr";
import {
  AlertTriangle,
  ArrowRightLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  FileSpreadsheet,
  Keyboard,
  Loader2,
  QrCode,
  RefreshCw,
  Search,
  Undo2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  ConvocatoriaConfirmationItem,
  ConvocatoriaListItem,
} from "@/features/convocatorias/services/convocatoria.service";
import { exportConfirmationsToXlsx } from "@/lib/excel-helpers";
import {
  checkInWorkerAction,
  getAttendanceListAction,
  undoCheckInAction,
} from "../actions/checkin.actions";
import type { CheckInResult } from "../services/checkin.service";

type Props = {
  initialConvocatorias: ConvocatoriaListItem[];
  initialSelectedId: string | null;
  initialConfirmations: ConvocatoriaConfirmationItem[];
};

const SCAN_INTERVAL_MS = 160;
const DUPLICATE_COOLDOWN_MS = 3500;

function playBeep(kind: "success" | "warning" | "error") {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === "success") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    } else if (kind === "warning") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.22);
    } else {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.28);
    }

    osc.onended = () => {
      void ctx.close();
    };
  } catch {
    // Web Audio no disponible en este navegador
  }
}

export function CheckinScannerClient({
  initialConvocatorias,
  initialSelectedId,
  initialConfirmations,
}: Props) {
  const [selectedId, setSelectedId] = useState<string>(initialSelectedId ?? "");
  const [allowAnyConvocatoria, setAllowAnyConvocatoria] = useState(false);
  const [confirmations, setConfirmations] =
    useState<ConvocatoriaConfirmationItem[]>(initialConfirmations);
  const [loadingList, setLoadingList] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "checked_in" | "pending">("all");

  const [manualInput, setManualInput] = useState("");
  const [processing, setProcessing] = useState(false);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<CheckInResult | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const manualInputRef = useRef<HTMLInputElement | null>(null);
  const processingRef = useRef(false);
  const lastScannedRef = useRef<{ value: string; at: number } | null>(null);

  const selectedConv = useMemo(
    () => initialConvocatorias.find((c) => c.id === selectedId) ?? null,
    [initialConvocatorias, selectedId]
  );

  const checkedInCount = useMemo(
    () => confirmations.filter((c) => Boolean(c.checkedInAt)).length,
    [confirmations]
  );
  const pendingCount = confirmations.length - checkedInCount;
  const attendancePct =
    confirmations.length > 0 ? Math.round((checkedInCount / confirmations.length) * 100) : 0;

  const filteredConfirmations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return confirmations.filter((item) => {
      if (statusFilter === "checked_in" && !item.checkedInAt) return false;
      if (statusFilter === "pending" && item.checkedInAt) return false;
      if (!q) return true;
      return (
        item.dni.includes(q) ||
        item.fullName.toLowerCase().includes(q) ||
        (item.labor?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [confirmations, search, statusFilter]);

  const loadAttendanceList = useCallback(async (convId: string) => {
    if (!convId) {
      setConfirmations([]);
      return;
    }
    setLoadingList(true);
    try {
      const res = await getAttendanceListAction({ convocatoriaId: convId });
      if (res.success) {
        setConfirmations(res.data);
      } else {
        toast.error(res.error);
      }
    } finally {
      setLoadingList(false);
    }
  }, []);

  const handleSelectConvocatoria = useCallback(
    async (convId: string) => {
      setSelectedId(convId);
      setLastResult(null);
      await loadAttendanceList(convId);
    },
    [loadAttendanceList]
  );

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const submitCheckIn = useCallback(
    async (payload: { qrPayload?: string; dni?: string; targetConvId?: string }) => {
      if (processingRef.current) return;
      processingRef.current = true;
      setProcessing(true);

      try {
        const res = await checkInWorkerAction({
          ...(payload.qrPayload ? { qrPayload: payload.qrPayload } : {}),
          ...(payload.dni ? { dni: payload.dni } : {}),
          ...((payload.targetConvId ?? selectedId)
            ? { convocatoriaId: payload.targetConvId ?? selectedId }
            : {}),
          allowAnyConvocatoria,
        });

        if (!res.success) {
          playBeep("error");
          setLastResult({
            status: "invalid",
            title: "Error de validación",
            message: res.error,
          });
          toast.error(res.error);
          return;
        }

        const result = res.data;
        setLastResult(result);

        if (result.status === "checked_in") {
          playBeep("success");
          toast.success(`Ingreso registrado: ${result.worker?.fullName ?? ""}`);
          const convToRefresh = result.convocatoria?.id ?? selectedId;
          if (convToRefresh === selectedId) {
            await loadAttendanceList(selectedId);
          } else if (convToRefresh) {
            setSelectedId(convToRefresh);
            await loadAttendanceList(convToRefresh);
          }
        } else if (result.status === "already_checked_in") {
          playBeep("warning");
          toast.warning(`${result.worker?.fullName ?? "Trabajador"} ya registró su ingreso.`);
        } else {
          playBeep("error");
          toast.error(result.title);
        }
      } finally {
        processingRef.current = false;
        setProcessing(false);
      }
    },
    [allowAnyConvocatoria, loadAttendanceList, selectedId]
  );

  const startCamera = useCallback(
    async (preferredFacing: "environment" | "user") => {
      stopCamera();
      setCameraError(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          "Este navegador no permite acceder a la cámara. Usa el campo manual o un lector USB."
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: preferredFacing } },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } catch {
        setCameraError(
          "No se pudo activar la cámara. Verifica los permisos del navegador o usa el ingreso manual por DNI."
        );
        setCameraActive(false);
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    if (!cameraActive) return;

    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (
        video &&
        canvas &&
        video.readyState === video.HAVE_ENOUGH_DATA &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
      ) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = jsQR(imageData.data, canvas.width, canvas.height, {
            inversionAttempts: "dontInvert",
          });

          if (decoded?.data) {
            const raw = decoded.data.trim();
            const now = Date.now();
            const prev = lastScannedRef.current;
            const isDuplicate =
              prev && prev.value === raw && now - prev.at < DUPLICATE_COOLDOWN_MS;

            if (!isDuplicate && !processingRef.current) {
              lastScannedRef.current = { value: raw, at: now };
              void submitCheckIn({ qrPayload: raw });
            }
          }
        }
      }

      scanTimerRef.current = window.setTimeout(tick, SCAN_INTERVAL_MS);
    };

    tick();

    return () => {
      cancelled = true;
      if (scanTimerRef.current !== null) {
        window.clearTimeout(scanTimerRef.current);
        scanTimerRef.current = null;
      }
    };
  }, [cameraActive, submitCheckIn]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  async function handleToggleCamera() {
    if (cameraActive) {
      stopCamera();
    } else {
      await startCamera(facingMode);
    }
  }

  async function handleSwitchCamera() {
    const nextFacing = facingMode === "environment" ? "user" : "environment";
    setFacingMode(nextFacing);
    if (cameraActive) {
      await startCamera(nextFacing);
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const raw = manualInput.trim();
    if (!raw) return;

    if (raw.toUpperCase().startsWith("MANUELITA|")) {
      setManualInput("");
      await submitCheckIn({ qrPayload: raw });
    } else {
      const digits = raw.replace(/\D/g, "");
      if (!/^\d{8}$/.test(digits)) {
        toast.error("Ingresa un DNI válido de 8 dígitos o escanea un código QR.");
        return;
      }
      if (!selectedId) {
        toast.error("Selecciona una convocatoria primero.");
        return;
      }
      setManualInput("");
      await submitCheckIn({ dni: digits });
    }

    manualInputRef.current?.focus();
  }

  async function handleRowCheckIn(item: ConvocatoriaConfirmationItem) {
    if (!selectedId) return;
    setBusyRowId(item.id);
    try {
      await submitCheckIn({ dni: item.dni, targetConvId: selectedId });
    } finally {
      setBusyRowId(null);
    }
  }

  async function handleUndoCheckIn(confirmationId: string) {
    setBusyRowId(confirmationId);
    try {
      const res = await undoCheckInAction({ confirmationId });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Se deshizo el registro de ingreso.");
      await loadAttendanceList(selectedId);
    } finally {
      setBusyRowId(null);
    }
  }

  function handleExportExcel() {
    if (!selectedConv) return;
    exportConfirmationsToXlsx(selectedConv.title, confirmations);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Control de Ingreso (QR)
          </h1>
          <p className="text-sm text-muted-foreground">
            Escanea el Pase Digital de los trabajadores desde la cámara, lector USB o ingresa su
            DNI manualmente.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!selectedId || loadingList}
          onClick={() => void loadAttendanceList(selectedId)}
        >
          <RefreshCw className={`size-3.5 ${loadingList ? "animate-spin" : ""}`} />
          Actualizar lista
        </Button>
      </div>

      {/* Selector de convocatoria */}
      <Card className="border-border bg-card">
        <CardContent className="p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex-1 space-y-1">
            <label
              htmlFor="checkin-convocatoria"
              className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Convocatoria activa
            </label>
            <select
              id="checkin-convocatoria"
              value={selectedId}
              onChange={(e) => void handleSelectConvocatoria(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {initialConvocatorias.length === 0 ? (
                <option value="">No hay convocatorias creadas</option>
              ) : (
                initialConvocatorias.map((conv) => (
                  <option key={conv.id} value={conv.id}>
                    {conv.title} — {conv.crop} ({conv.checkedInCount}/{conv.confirmedCount}{" "}
                    ingresaron)
                  </option>
                ))
              )}
            </select>
          </div>

          <label className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs font-medium text-foreground cursor-pointer select-none md:mt-5">
            <input
              type="checkbox"
              checked={allowAnyConvocatoria}
              onChange={(e) => setAllowAnyConvocatoria(e.target.checked)}
              className="size-4 accent-primary"
            />
            Aceptar QR de cualquier convocatoria
          </label>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Columna izquierda: Escáner QR + resultado + DNI manual */}
        <div className="space-y-4 lg:col-span-5">
          <Card className="border-border bg-card overflow-hidden">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <QrCode className="size-4 text-primary" />
                Lector de cámara QR
              </CardTitle>
              <CardDescription>
                Apunta la cámara al código QR del Pase Digital en el celular del trabajador.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-border bg-muted flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`h-full w-full object-cover ${cameraActive ? "block" : "hidden"}`}
                />
                <canvas ref={canvasRef} className="hidden" />

                {cameraActive ? (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
                    <div className="h-full w-full rounded-2xl border-2 border-primary/80 shadow-sm" />
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2 px-6 text-center">
                    <Camera className="size-10 text-muted-foreground" />
                    <p className="text-sm font-medium text-foreground">Cámara desactivada</p>
                    <p className="text-xs text-muted-foreground">
                      Presiona &quot;Activar cámara&quot; para comenzar a escanear pases QR.
                    </p>
                  </div>
                )}

                {processing ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                    <div className="flex items-center gap-2 rounded-full bg-card border border-border px-4 py-2 text-xs font-semibold text-foreground">
                      <Loader2 className="size-4 animate-spin text-primary" />
                      Validando pase...
                    </div>
                  </div>
                ) : null}
              </div>

              {cameraError ? (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {cameraError}
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  onClick={() => void handleToggleCamera()}
                  className="flex-1"
                  variant={cameraActive ? "outline" : "default"}
                >
                  {cameraActive ? (
                    <>
                      <CameraOff className="size-4" />
                      Detener cámara
                    </>
                  ) : (
                    <>
                      <Camera className="size-4" />
                      Activar cámara
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleSwitchCamera()}
                  title="Cambiar cámara frontal o trasera"
                >
                  <ArrowRightLeft className="size-4" />
                  Cambiar
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Resultado instantáneo de validación */}
          {lastResult ? (
            <Card
              className={
                lastResult.status === "checked_in"
                  ? "border-success/40 bg-success/10"
                  : lastResult.status === "already_checked_in"
                    ? "border-warning/40 bg-warning/10"
                    : "border-destructive/40 bg-destructive/10"
              }
            >
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start gap-3">
                  {lastResult.status === "checked_in" ? (
                    <CheckCircle2 className="size-7 shrink-0 text-success mt-0.5" />
                  ) : lastResult.status === "already_checked_in" ? (
                    <AlertTriangle className="size-7 shrink-0 text-warning mt-0.5" />
                  ) : (
                    <XCircle className="size-7 shrink-0 text-destructive mt-0.5" />
                  )}
                  <div className="space-y-1 min-w-0 flex-1">
                    <p
                      className={`text-base font-extrabold tracking-tight ${
                        lastResult.status === "checked_in"
                          ? "text-success"
                          : lastResult.status === "already_checked_in"
                            ? "text-warning"
                            : "text-destructive"
                      }`}
                    >
                      {lastResult.title}
                    </p>
                    <p className="text-sm text-foreground">{lastResult.message}</p>

                    {lastResult.worker ? (
                      <div className="pt-1 text-xs text-foreground space-y-0.5">
                        <p className="font-bold text-sm">{lastResult.worker.fullName}</p>
                        <p className="font-mono">
                          DNI {lastResult.worker.dni}
                          {lastResult.worker.labor ? ` • ${lastResult.worker.labor}` : ""}
                        </p>
                      </div>
                    ) : null}

                    {lastResult.checkedInAt ? (
                      <p className="pt-1 font-mono text-xs font-semibold text-foreground">
                        Hora:{" "}
                        {new Date(lastResult.checkedInAt).toLocaleString("es-PE", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    ) : null}

                    {lastResult.status === "wrong_convocatoria" &&
                    lastResult.detectedConvocatoriaId ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="mt-2 bg-card"
                        onClick={() =>
                          void handleSelectConvocatoria(lastResult.detectedConvocatoriaId!)
                        }
                      >
                        Cambiar a &quot;{lastResult.detectedConvocatoriaTitle}&quot;
                      </Button>
                    ) : null}
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {/* Ingreso manual por DNI o lector USB */}
          <Card className="border-border bg-card">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Keyboard className="size-4 text-primary" />
                Ingreso manual / Lector USB
              </CardTitle>
              <CardDescription>
                Escribe un DNI de 8 dígitos (por ejemplo si se quedó sin batería) o escanea con un
                lector QR USB.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleManualSubmit(e)} className="flex gap-2">
                <Input
                  ref={manualInputRef}
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Ej: 71234567 o código MANUELITA|..."
                  autoComplete="off"
                  className="font-mono"
                />
                <Button type="submit" disabled={processing || !manualInput.trim()}>
                  Validar
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Columna derecha: Resumen + Lista de confirmados e ingresos */}
        <div className="space-y-4 lg:col-span-7">
          <div className="grid grid-cols-3 gap-3">
            <Card className="border-border bg-card">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground">Confirmados</p>
                <p className="mt-1 font-mono text-2xl font-bold text-foreground">
                  {confirmations.length}
                </p>
              </CardContent>
            </Card>
            <Card className="border-border bg-card">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground">Ingresaron</p>
                <p className="mt-1 font-mono text-2xl font-bold text-success">{checkedInCount}</p>
              </CardContent>
            </Card>
            <Card className="border-border bg-card">
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground">Pendientes</p>
                <p className="mt-1 font-mono text-2xl font-bold text-warning">{pendingCount}</p>
              </CardContent>
            </Card>
          </div>

          <Card className="border-border bg-card">
            <CardHeader className="pb-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Asistencia de la convocatoria</CardTitle>
                  <CardDescription>
                    {selectedConv ? `${selectedConv.title} • ${attendancePct}% presente` : "—"}
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!selectedConv || confirmations.length === 0}
                  onClick={handleExportExcel}
                >
                  <FileSpreadsheet className="size-3.5" />
                  Descargar Excel
                </Button>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-success transition-all"
                  style={{ width: `${attendancePct}%` }}
                />
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por DNI, nombre o labor..."
                    className="pl-8"
                  />
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
                  {(
                    [
                      { key: "all", label: "Todos" },
                      { key: "checked_in", label: "Ingresaron" },
                      { key: "pending", label: "Pendientes" },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={() => setStatusFilter(pill.key)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        statusFilter === pill.key
                          ? "bg-card text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {loadingList ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  Cargando lista de confirmados...
                </div>
              ) : filteredConfirmations.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  {confirmations.length === 0
                    ? "Aún no hay trabajadores confirmados en esta convocatoria."
                    : "No se encontraron resultados con ese filtro."}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-border bg-muted/40">
                        <TableHead>DNI</TableHead>
                        <TableHead>Trabajador</TableHead>
                        <TableHead>Labor</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead className="text-right">Acción</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredConfirmations.map((item) => (
                        <TableRow key={item.id} className="border-border">
                          <TableCell className="font-mono text-xs font-semibold">
                            {item.dni}
                          </TableCell>
                          <TableCell className="text-xs font-medium text-foreground">
                            {item.fullName}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {item.labor || "—"}
                          </TableCell>
                          <TableCell>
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
                              <Badge
                                variant="outline"
                                className="border-warning/40 bg-warning/10 text-warning text-[11px]"
                              >
                                Pendiente
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {item.checkedInAt ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={busyRowId === item.id}
                                onClick={() => void handleUndoCheckIn(item.id)}
                                title="Deshacer ingreso"
                              >
                                <Undo2 className="size-3.5" />
                                Deshacer
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                disabled={busyRowId === item.id}
                                onClick={() => void handleRowCheckIn(item)}
                              >
                                <UserCheck className="size-3.5" />
                                Marcar ingreso
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
