"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  downloadWorkersTemplateXlsx,
  parseWorkersSpreadsheet,
  type ParsedWorkersSpreadsheet,
} from "@/lib/excel-helpers";
import type { WorkerListItem } from "../services/worker.service";
import {
  bulkImportWorkersAction,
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
  referredByDni: string;
  cropsText: string;
  notes: string;
  isActive: boolean;
};

const EMPTY_FORM: WorkerFormState = {
  dni: "",
  fullName: "",
  phone: "",
  labor: "Cosecha",
  referredByDni: "",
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

  // Importación masiva desde Excel
  const [importOpen, setImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState("");
  const [parsedImport, setParsedImport] = useState<ParsedWorkersSpreadsheet | null>(null);
  const [parsingFile, setParsingFile] = useState(false);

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
        (worker.referredByName ?? "").toLowerCase().includes(q) ||
        (worker.referredByDni ?? "").toLowerCase().includes(q) ||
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
      referredByDni: worker.referredByDni ?? "",
      cropsText: worker.crops.join(", "),
      notes: worker.notes ?? "",
      isActive: worker.isActive,
    });
    setDialogOpen(true);
  }

  function openImportDialog() {
    setImportFileName("");
    setParsedImport(null);
    setImportOpen(true);
  }

  async function handleSelectImportFile(file: File | null) {
    if (!file) {
      setImportFileName("");
      setParsedImport(null);
      return;
    }

    try {
      setParsingFile(true);
      setImportFileName(file.name);
      const parsed = await parseWorkersSpreadsheet(file);
      setParsedImport(parsed);
      if (parsed.validRows.length === 0) {
        toast.error("No se encontraron filas válidas con DNI de 8 dígitos.");
      }
    } catch (err) {
      console.error(err);
      toast.error("No se pudo leer el archivo. Usa .xlsx, .xls o .csv.");
      setParsedImport(null);
    } finally {
      setParsingFile(false);
    }
  }

  function confirmBulkImport() {
    if (!parsedImport || parsedImport.validRows.length === 0) return;
    startTransition(async () => {
      const res = await bulkImportWorkersAction({ rows: parsedImport.validRows });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        `Importación lista: ${res.data.inserted} nuevos y ${res.data.updated} actualizados.`
      );
      setImportOpen(false);
      setParsedImport(null);
      router.refresh();
    });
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
      referredByDni: form.referredByDni.trim() || null,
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
    importOpen,
    setImportOpen,
    importFileName,
    parsedImport,
    parsingFile,
    openImportDialog,
    handleSelectImportFile,
    confirmBulkImport,
    downloadTemplate: downloadWorkersTemplateXlsx,
  };
}
