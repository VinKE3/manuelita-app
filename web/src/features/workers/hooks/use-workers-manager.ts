"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { WorkerListItem } from "../services/worker.service";
import {
  createWorkerAction,
  deleteWorkerAction,
  toggleWorkerStatusAction,
  updateWorkerAction,
} from "../actions/worker.actions";

export type WorkerFormState = {
  id?: string;
  dni: string;
  fullName: string;
  phone: string;
  labor: string;
  cropsText: string;
  notes: string;
  isActive: boolean;
};

const EMPTY_FORM: WorkerFormState = {
  dni: "",
  fullName: "",
  phone: "",
  labor: "Cosecha",
  cropsText: "",
  notes: "",
  isActive: true,
};

export function useWorkersManager(initialWorkers: WorkerListItem[]) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive" | "self_registered"
  >("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<WorkerFormState>(EMPTY_FORM);
  const [isPending, startTransition] = useTransition();

  const filteredWorkers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialWorkers.filter((worker) => {
      if (statusFilter === "active" && !worker.isActive) return false;
      if (statusFilter === "inactive" && worker.isActive) return false;
      if (statusFilter === "self_registered" && worker.source !== "self_registered") return false;
      if (!q) return true;
      return (
        worker.dni.toLowerCase().includes(q) ||
        worker.fullName.toLowerCase().includes(q) ||
        (worker.labor ?? "").toLowerCase().includes(q) ||
        worker.crops.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [initialWorkers, search, statusFilter]);

  function openCreateDialog() {
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  }

  function openEditDialog(worker: WorkerListItem) {
    setForm({
      id: worker.id,
      dni: worker.dni,
      fullName: worker.fullName,
      phone: worker.phone ?? "",
      labor: worker.labor ?? "",
      cropsText: worker.crops.join(", "),
      notes: worker.notes ?? "",
      isActive: worker.isActive,
    });
    setDialogOpen(true);
  }

  function submitForm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const crops = form.cropsText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const payload = {
      dni: form.dni.trim(),
      fullName: form.fullName.trim(),
      phone: form.phone.trim() || null,
      labor: form.labor.trim() || null,
      crops,
      notes: form.notes.trim() || null,
      isActive: form.isActive,
    };

    startTransition(async () => {
      const result = form.id
        ? await updateWorkerAction({ ...payload, id: form.id })
        : await createWorkerAction(payload);

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(form.id ? "Trabajador actualizado." : "Trabajador registrado en el padrón.");
      setDialogOpen(false);
      router.refresh();
    });
  }

  function toggleStatus(worker: WorkerListItem) {
    startTransition(async () => {
      const result = await toggleWorkerStatusAction({
        id: worker.id,
        isActive: !worker.isActive,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(
        worker.isActive ? "Trabajador deshabilitado." : "Trabajador habilitado nuevamente."
      );
      router.refresh();
    });
  }

  function removeWorker(worker: WorkerListItem) {
    if (!window.confirm(`¿Eliminar a ${worker.fullName} (DNI ${worker.dni}) del padrón?`)) {
      return;
    }
    startTransition(async () => {
      const result = await deleteWorkerAction({ id: worker.id });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Trabajador eliminado del padrón activo.");
      router.refresh();
    });
  }

  return {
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
  };
}
