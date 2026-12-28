"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  exportConfirmationsToXlsx,
  formatConfirmationsForWhatsApp,
} from "@/lib/excel-helpers";
import { uploadFlyerDirectToSupabase } from "@/lib/upload-flyer";
import {
  createConvocatoriaAction,
  deleteConvocatoriaAction,
  getConvocatoriaConfirmationsAction,
  sendConvocatoriaPushAction,
  updateConvocatoriaStatusAction,
} from "../actions/convocatoria.actions";
import {
  createFlyerAction,
  deleteFlyerAction,
  sendFlyerPushAction,
  toggleFlyerActiveAction,
} from "@/features/flyers/actions/flyer.actions";
import type {
  ConvocatoriaConfirmationItem,
  ConvocatoriaListItem,
} from "../services/convocatoria.service";
import type { FlyerListItem } from "@/features/flyers/services/flyer.service";

export type ConvocatoriaFormState = {
  title: string;
  crop: string;
  modality: string;
  description: string;
  startDate: string;
  endDate: string;
  meetingPoint: string;
  maxCapacity: string;
  hideWhenFull: boolean;
  sendPush: boolean;
  targetCropOnly: boolean;
  file: File | null;
};

export type FlyerFormState = {
  title: string;
  description: string;
  convocatoriaId: string;
  priority: string;
  expiresAt: string;
  isActive: boolean;
  sendPush: boolean;
  file: File | null;
};

const EMPTY_CONVOCATORIA: ConvocatoriaFormState = {
  title: "",
  crop: "Uva",
  modality: "Destajo",
  description: "",
  startDate: "",
  endDate: "",
  meetingPoint: "",
  maxCapacity: "100",
  hideWhenFull: false,
  sendPush: true,
  targetCropOnly: false,
  file: null,
};

const EMPTY_FLYER: FlyerFormState = {
  title: "",
  description: "",
  convocatoriaId: "",
  priority: "0",
  expiresAt: "",
  isActive: true,
  sendPush: true,
  file: null,
};

export function useConvocatoriasFlyers() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"convocatorias" | "flyers">("convocatorias");
  const [convDialogOpen, setConvDialogOpen] = useState(false);
  const [flyerDialogOpen, setFlyerDialogOpen] = useState(false);
  const [convForm, setConvForm] = useState<ConvocatoriaFormState>(EMPTY_CONVOCATORIA);
  const [flyerForm, setFlyerForm] = useState<FlyerFormState>(EMPTY_FLYER);
  const [isUploading, setIsUploading] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Confirmados modal
  const [confirmationsOpen, setConfirmationsOpen] = useState(false);
  const [selectedConv, setSelectedConv] = useState<{
    title: string;
    startDate: Date;
    maxCapacity: number;
  } | null>(null);
  const [confirmations, setConfirmations] = useState<ConvocatoriaConfirmationItem[]>([]);
  const [loadingConfirmations, setLoadingConfirmations] = useState(false);

  async function submitConvocatoria(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      setIsUploading(true);
      let flyerImageUrl: string | null = null;
      let flyerStoragePath: string | null = null;

      if (convForm.file) {
        const uploaded = await uploadFlyerDirectToSupabase(convForm.file);
        flyerImageUrl = uploaded.publicUrl;
        flyerStoragePath = uploaded.storagePath;
      }

      startTransition(async () => {
        const res = await createConvocatoriaAction({
          title: convForm.title.trim(),
          crop: convForm.crop.trim(),
          modality: convForm.modality.trim(),
          description: convForm.description.trim(),
          startDate: new Date(convForm.startDate).toISOString(),
          endDate: convForm.endDate ? new Date(convForm.endDate).toISOString() : null,
          meetingPoint: convForm.meetingPoint.trim() || null,
          maxCapacity: Number(convForm.maxCapacity),
          hideWhenFull: convForm.hideWhenFull,
          flyerImageUrl,
          flyerStoragePath,
          sendPush: convForm.sendPush,
          targetCropOnly: convForm.targetCropOnly,
        });

        setIsUploading(false);
        if (!res.success) {
          toast.error(res.error);
          return;
        }

        const pushInfo = res.data.pushResult;
        if (pushInfo) {
          toast.success(
            `Convocatoria publicada. Push enviado a ${pushInfo.sentCount}/${pushInfo.totalTargets} dispositivos.`
          );
        } else {
          toast.success("Convocatoria publicada.");
        }

        setConvForm(EMPTY_CONVOCATORIA);
        setConvDialogOpen(false);
        router.refresh();
      });
    } catch (err: unknown) {
      setIsUploading(false);
      toast.error(err instanceof Error ? err.message : "Error subiendo flyer.");
    }
  }

  async function submitFlyer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!flyerForm.file) {
      toast.error("Selecciona una imagen para el flyer.");
      return;
    }

    try {
      setIsUploading(true);
      const uploaded = await uploadFlyerDirectToSupabase(flyerForm.file);

      startTransition(async () => {
        const res = await createFlyerAction({
          title: flyerForm.title.trim(),
          description: flyerForm.description.trim() || null,
          imageUrl: uploaded.publicUrl,
          storagePath: uploaded.storagePath,
          convocatoriaId: flyerForm.convocatoriaId || null,
          priority: Number(flyerForm.priority) || 0,
          expiresAt: flyerForm.expiresAt ? new Date(flyerForm.expiresAt).toISOString() : null,
          isActive: flyerForm.isActive,
          sendPush: flyerForm.sendPush,
        });

        setIsUploading(false);
        if (!res.success) {
          toast.error(res.error);
          return;
        }

        const pushInfo = res.data.pushResult;
        if (pushInfo) {
          toast.success(
            `Flyer publicado. Push enviado a ${pushInfo.sentCount}/${pushInfo.totalTargets} dispositivos.`
          );
        } else {
          toast.success("Flyer publicado.");
        }

        setFlyerForm(EMPTY_FLYER);
        setFlyerDialogOpen(false);
        router.refresh();
      });
    } catch (err: unknown) {
      setIsUploading(false);
      toast.error(err instanceof Error ? err.message : "Error subiendo flyer.");
    }
  }

  function openConfirmations(conv: ConvocatoriaListItem) {
    setSelectedConv({
      title: conv.title,
      startDate: conv.startDate,
      maxCapacity: conv.maxCapacity,
    });
    setConfirmations([]);
    setConfirmationsOpen(true);
    setLoadingConfirmations(true);

    startTransition(async () => {
      const res = await getConvocatoriaConfirmationsAction({ id: conv.id });
      setLoadingConfirmations(false);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setConfirmations(res.data);
    });
  }

  function exportConfirmationsExcel() {
    if (!selectedConv || confirmations.length === 0) return;
    exportConfirmationsToXlsx(selectedConv.title, confirmations);
    toast.success("Excel de confirmados descargado.");
  }

  async function copyConfirmationsWhatsApp() {
    if (!selectedConv || confirmations.length === 0) return;
    const text = formatConfirmationsForWhatsApp(
      selectedConv.title,
      selectedConv.startDate,
      selectedConv.maxCapacity,
      confirmations
    );
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Lista copiada y lista para pegar en WhatsApp.");
    } catch {
      toast.error("No se pudo copiar al portapapeles.");
    }
  }

  function pushConvocatoria(conv: ConvocatoriaListItem) {
    startTransition(async () => {
      const res = await sendConvocatoriaPushAction({ id: conv.id, targetCropOnly: false });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        `Notificación enviada: ${res.data.sentCount}/${res.data.totalTargets} dispositivos.`
      );
      router.refresh();
    });
  }

  function toggleConvocatoriaClosed(conv: ConvocatoriaListItem) {
    const nextStatus = conv.status === "closed" ? "open" : "closed";
    startTransition(async () => {
      const res = await updateConvocatoriaStatusAction({ id: conv.id, status: nextStatus });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(nextStatus === "closed" ? "Convocatoria cerrada." : "Convocatoria reabierta.");
      router.refresh();
    });
  }

  function removeConvocatoria(conv: ConvocatoriaListItem) {
    if (!window.confirm(`¿Eliminar la convocatoria "${conv.title}"?`)) return;
    startTransition(async () => {
      const res = await deleteConvocatoriaAction({ id: conv.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Convocatoria eliminada.");
      router.refresh();
    });
  }

  function pushFlyer(flyer: FlyerListItem) {
    startTransition(async () => {
      const res = await sendFlyerPushAction({ id: flyer.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        `Flyer notificado a ${res.data.sentCount}/${res.data.totalTargets} dispositivos.`
      );
      router.refresh();
    });
  }

  function toggleFlyer(flyer: FlyerListItem) {
    startTransition(async () => {
      const res = await toggleFlyerActiveAction({ id: flyer.id, isActive: !flyer.isActive });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(flyer.isActive ? "Flyer ocultado en la app." : "Flyer visible en la app.");
      router.refresh();
    });
  }

  function removeFlyer(flyer: FlyerListItem) {
    if (!window.confirm(`¿Eliminar el flyer "${flyer.title}"?`)) return;
    startTransition(async () => {
      const res = await deleteFlyerAction({ id: flyer.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success("Flyer eliminado.");
      router.refresh();
    });
  }

  return {
    activeTab,
    setActiveTab,
    convDialogOpen,
    setConvDialogOpen,
    flyerDialogOpen,
    setFlyerDialogOpen,
    convForm,
    setConvForm,
    flyerForm,
    setFlyerForm,
    isUploading,
    isPending,
    confirmationsOpen,
    setConfirmationsOpen,
    selectedConv,
    confirmations,
    loadingConfirmations,
    exportConfirmationsExcel,
    copyConfirmationsWhatsApp,
    submitConvocatoria,
    submitFlyer,
    openConfirmations,
    pushConvocatoria,
    toggleConvocatoriaClosed,
    removeConvocatoria,
    pushFlyer,
    toggleFlyer,
    removeFlyer,
  };
}
