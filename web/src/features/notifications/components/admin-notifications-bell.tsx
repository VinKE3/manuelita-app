"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellOff,
  CheckCheck,
  Flame,
  QrCode,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { AdminNotificationType } from "@/db/schema/admin-notifications";
import type {
  AdminNotificationItem,
  AdminNotificationsPayload,
} from "../services/notification.service";

const POLL_INTERVAL_MS = 6000;
const STORAGE_MUTED_KEY = "manuelita_notif_muted";
const STORAGE_SOUND_KEY = "manuelita_notif_sound";

type FilterKey = "all" | "unread" | "confirmations" | "cancellations" | "registrations";

function playNotificationChime() {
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

    osc.type = "sine";
    osc.frequency.setValueAtTime(740, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(987.77, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);

    osc.onended = () => {
      void ctx.close();
    };
  } catch {
    // Web Audio API no disponible
  }
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const diffSec = Math.max(0, Math.floor(diffMs / 1000));

  if (diffSec < 45) return "Ahora";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Hace ${diffHr} h`;

  return new Date(isoDate).toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getNotificationMeta(type: AdminNotificationType) {
  switch (type) {
    case "attendance_confirmed":
      return {
        icon: UserCheck,
        badgeClass: "bg-success/10 text-success border border-success/30",
      };
    case "attendance_cancelled":
      return {
        icon: UserMinus,
        badgeClass: "bg-warning/10 text-warning border border-warning/30",
      };
    case "capacity_reached":
      return {
        icon: Flame,
        badgeClass: "bg-accent text-accent-foreground border border-primary/30",
      };
    case "worker_registered":
      return {
        icon: UserPlus,
        badgeClass: "bg-primary/10 text-primary border border-primary/30",
      };
    case "worker_checked_in":
      return {
        icon: QrCode,
        badgeClass: "bg-success/10 text-success border border-success/30",
      };
  }
}

export function AdminNotificationsBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AdminNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [busyAction, setBusyAction] = useState(false);
  const [muted, setMuted] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const initializedRef = useRef(false);
  const knownIdsRef = useRef<Set<string>>(new Set());
  const mutedRef = useRef(false);
  const soundEnabledRef = useRef(true);

  useEffect(() => {
    try {
      const savedMuted = window.localStorage.getItem(STORAGE_MUTED_KEY) === "true";
      const savedSound = window.localStorage.getItem(STORAGE_SOUND_KEY);
      const nextSound = savedSound === null ? true : savedSound === "true";
      setMuted(savedMuted);
      setSoundEnabled(nextSound);
      mutedRef.current = savedMuted;
      soundEnabledRef.current = nextSound;
    } catch {
      // localStorage no disponible
    }
  }, []);

  const toggleMuted = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      mutedRef.current = next;
      try {
        window.localStorage.setItem(STORAGE_MUTED_KEY, String(next));
      } catch {
        // ignorar
      }
      return next;
    });
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEnabledRef.current = next;
      try {
        window.localStorage.setItem(STORAGE_SOUND_KEY, String(next));
      } catch {
        // ignorar
      }
      return next;
    });
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/notifications", {
        cache: "no-store",
      });
      if (!res.ok) return;

      const data = (await res.json()) as AdminNotificationsPayload;
      setItems(data.items);
      setUnreadCount(data.unreadCount);

      if (!initializedRef.current) {
        data.items.forEach((item) => knownIdsRef.current.add(item.id));
        initializedRef.current = true;
        return;
      }

      const newlyArrived = data.items.filter((item) => !knownIdsRef.current.has(item.id));
      if (newlyArrived.length === 0) return;

      newlyArrived.forEach((item) => knownIdsRef.current.add(item.id));
      router.refresh();

      if (mutedRef.current) return;

      if (soundEnabledRef.current) {
        playNotificationChime();
      }

      if (newlyArrived.length <= 2) {
        newlyArrived.forEach((item) => {
          if (item.type === "attendance_cancelled") {
            toast.warning(item.title, { description: item.message });
          } else if (item.type === "capacity_reached") {
            toast.info(item.title, { description: item.message });
          } else {
            toast.success(item.title, { description: item.message });
          }
        });
      } else {
        const confirmed = newlyArrived.filter((i) => i.type === "attendance_confirmed").length;
        const cancelled = newlyArrived.filter((i) => i.type === "attendance_cancelled").length;
        const registered = newlyArrived.filter((i) => i.type === "worker_registered").length;
        const checkedIn = newlyArrived.filter((i) => i.type === "worker_checked_in").length;

        const parts: string[] = [];
        if (confirmed > 0) parts.push(`${confirmed} confirm.`);
        if (cancelled > 0) parts.push(`${cancelled} cancel.`);
        if (registered > 0) parts.push(`${registered} registro(s)`);
        if (checkedIn > 0) parts.push(`${checkedIn} ingreso(s) QR`);

        toast.info(`${newlyArrived.length} nuevas notificaciones`, {
          description: parts.length > 0 ? parts.join(" • ") : "Revisa la campanita para ver el detalle.",
        });
      }
    } catch {
      // Silencioso para no molestar por micro-cortes de red
    }
  }, [router]);

  useEffect(() => {
    void fetchNotifications();

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchNotifications();
      }
    }, POLL_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void fetchNotifications();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [fetchNotifications]);

  const sendPatch = useCallback(
    async (body: Record<string, unknown>) => {
      setBusyAction(true);
      try {
        const res = await fetch("/api/admin/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          toast.error("No se pudo actualizar las notificaciones.");
          return;
        }
        const data = (await res.json()) as AdminNotificationsPayload;
        setItems(data.items);
        setUnreadCount(data.unreadCount);
      } finally {
        setBusyAction(false);
      }
    },
    []
  );

  const handleItemClick = useCallback(
    async (item: AdminNotificationItem) => {
      if (!item.readAt) {
        setItems((prev) =>
          prev.map((row) =>
            row.id === item.id ? { ...row, readAt: new Date().toISOString() } : row
          )
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
        void sendPatch({ action: "mark_read", id: item.id });
      }

      if (item.href) {
        setOpen(false);
        router.push(item.href);
      }
    },
    [router, sendPatch]
  );

  const hasReadItems = useMemo(() => items.some((i) => Boolean(i.readAt)), [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (filter === "unread") return !item.readAt;
      if (filter === "confirmations") {
        return (
          item.type === "attendance_confirmed" ||
          item.type === "capacity_reached" ||
          item.type === "worker_checked_in"
        );
      }
      if (filter === "cancellations") return item.type === "attendance_cancelled";
      if (filter === "registrations") return item.type === "worker_registered";
      return true;
    });
  }, [filter, items]);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setOpen(true);
          void fetchNotifications();
        }}
        className="relative"
        aria-label="Abrir notificaciones"
        title="Notificaciones en tiempo real"
      >
        {muted ? (
          <BellOff className="size-4 text-muted-foreground" />
        ) : (
          <Bell className="size-4" />
        )}
        {unreadCount > 0 ? (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 font-mono text-[10px] font-bold text-primary-foreground shadow-sm">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md border-border bg-card p-0 gap-0">
          <SheetHeader className="border-b border-border px-4 py-4 space-y-1">
            <div className="flex items-center gap-2 pr-8">
              <SheetTitle className="text-base font-bold text-foreground">
                Notificaciones
              </SheetTitle>
              {unreadCount > 0 ? (
                <Badge
                  variant="outline"
                  className="border-primary/30 bg-accent text-accent-foreground font-mono text-[11px]"
                >
                  {unreadCount} sin leer
                </Badge>
              ) : null}
            </div>
            <SheetDescription className="text-xs text-muted-foreground">
              Confirmaciones, cancelaciones, registros e ingresos QR en tiempo real.
            </SheetDescription>
          </SheetHeader>

          {/* Controles rápidos */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-2.5">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant={muted ? "secondary" : "outline"}
                size="sm"
                onClick={toggleMuted}
                className="h-7 px-2 text-[11px]"
                title={muted ? "Reactivar alertas emergentes" : "Silenciar alertas emergentes"}
              >
                {muted ? <BellOff className="size-3.5" /> : <Bell className="size-3.5" />}
                {muted ? "Silenciado" : "Popups"}
              </Button>
              <Button
                type="button"
                variant={!soundEnabled ? "secondary" : "outline"}
                size="sm"
                onClick={toggleSound}
                className="h-7 px-2 text-[11px]"
                title={soundEnabled ? "Silenciar sonido" : "Activar sonido"}
              >
                {soundEnabled ? (
                  <Volume2 className="size-3.5" />
                ) : (
                  <VolumeX className="size-3.5" />
                )}
                Sonido
              </Button>
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busyAction}
                  onClick={() => void sendPatch({ action: "mark_all_read" })}
                  className="h-7 px-2 text-[11px]"
                >
                  <CheckCheck className="size-3.5" />
                  Leer todo
                </Button>
              ) : null}
              {hasReadItems ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busyAction}
                  onClick={() => void sendPatch({ action: "clear_read" })}
                  className="h-7 px-2 text-[11px] text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                  Limpiar
                </Button>
              ) : null}
            </div>
          </div>

          {/* Filtros */}
          <div className="flex items-center gap-1 overflow-x-auto border-b border-border px-4 py-2">
            {(
              [
                { key: "all", label: "Todas" },
                { key: "unread", label: "Sin leer" },
                { key: "confirmations", label: "Confirm." },
                { key: "cancellations", label: "Cancel." },
                { key: "registrations", label: "Registros" },
              ] as const
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setFilter(pill.key)}
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                  filter === pill.key
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {/* Lista de notificaciones */}
          <div className="flex-1 overflow-y-auto divide-y divide-border">
            {filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
                <Bell className="size-8 text-muted-foreground/60" />
                <p className="text-sm font-medium text-foreground">Sin notificaciones</p>
                <p className="text-xs text-muted-foreground">
                  Cuando un trabajador confirme, cancele o se registre desde la app aparecerá aquí.
                </p>
              </div>
            ) : (
              filteredItems.map((item) => {
                const meta = getNotificationMeta(item.type);
                const Icon = meta.icon;
                const isUnread = !item.readAt;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleItemClick(item)}
                    className={cn(
                      "flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/50",
                      isUnread && "bg-accent/40"
                    )}
                  >
                    <div
                      className={cn(
                        "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg",
                        meta.badgeClass
                      )}
                    >
                      <Icon className="size-4" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={cn(
                            "text-xs leading-tight text-foreground",
                            isUnread ? "font-bold" : "font-semibold"
                          )}
                        >
                          {item.title}
                        </p>
                        {isUnread ? (
                          <span
                            className="mt-1 size-2 shrink-0 rounded-full bg-primary"
                            aria-label="Sin leer"
                          />
                        ) : null}
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {item.message}
                      </p>
                      <p className="font-mono text-[10px] text-muted-foreground">
                        {formatRelativeTime(item.createdAt)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
