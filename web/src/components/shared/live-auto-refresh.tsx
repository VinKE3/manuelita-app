"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

const REFRESH_INTERVAL_MS = 8000;

export function LiveAutoRefresh() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [lastUpdated, setLastUpdated] = useState<string>("");

  useEffect(() => {
    const formatTime = () =>
      new Date().toLocaleTimeString("es-PE", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

    setLastUpdated(formatTime());

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        startTransition(() => {
          router.refresh();
          setLastUpdated(formatTime());
        });
      }
    }, REFRESH_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [router]);

  function handleManualRefresh() {
    startTransition(() => {
      router.refresh();
      setLastUpdated(
        new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    });
  }

  return (
    <div className="flex items-center gap-2">
      <div className="hidden sm:flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
        <span className="size-2 rounded-full bg-success animate-pulse" />
        En vivo
        {lastUpdated ? (
          <span className="font-mono text-[11px] text-success/80">{lastUpdated}</span>
        ) : null}
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleManualRefresh}
        disabled={isPending}
        title="Actualizar datos ahora"
      >
        <RefreshCw className={`size-3.5 ${isPending ? "animate-spin" : ""}`} />
        <span className="hidden sm:inline">Actualizar</span>
      </Button>
    </div>
  );
}
