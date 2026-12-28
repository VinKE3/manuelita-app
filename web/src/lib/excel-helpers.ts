import * as XLSX from "xlsx";
import type { ConvocatoriaConfirmationItem } from "@/features/convocatorias/services/convocatoria.service";
import type { BulkImportRowInput } from "@/features/workers/schemas/worker.schema";

export type InvalidImportRow = {
  rowNumber: number;
  reason: string;
  rawDni: string;
  rawName: string;
};

export type ParsedWorkersSpreadsheet = {
  validRows: BulkImportRowInput[];
  invalidRows: InvalidImportRow[];
};

function normalizeHeader(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export function downloadWorkersTemplateXlsx() {
  const sampleRows = [
    {
      DNI: "74567890",
      "Nombre Completo": "Luis Miguel Paredes Soto",
      Telefono: "956334455",
      Labor: "Cosecha",
      Cultivos: "Uva, Arándano",
    },
    {
      DNI: "75678901",
      "Nombre Completo": "Ana Lucía Flores Vega",
      Telefono: "956667788",
      Labor: "Poda",
      Cultivos: "Uva",
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  worksheet["!cols"] = [
    { wch: 12 },
    { wch: 32 },
    { wch: 14 },
    { wch: 16 },
    { wch: 24 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Trabajadores");
  XLSX.writeFile(workbook, "plantilla-trabajadores-manuelita.xlsx");
}

export async function parseWorkersSpreadsheet(file: File): Promise<ParsedWorkersSpreadsheet> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { validRows: [], invalidRows: [{ rowNumber: 1, reason: "El archivo no tiene hojas.", rawDni: "", rawName: "" }] };
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: false,
  });

  const validRows: BulkImportRowInput[] = [];
  const invalidRows: InvalidImportRow[] = [];

  rawObjects.forEach((rawRow, idx) => {
    const rowNumber = idx + 2; // +1 encabezado, +1 índice base 1
    const mapped: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawRow)) {
      mapped[normalizeHeader(k)] = String(v ?? "").trim();
    }

    const rawDni = (
      mapped.dni ??
      mapped.documento ??
      mapped.nrodocumento ??
      mapped.numerodni ??
      ""
    )
      .replace(/\D/g, "")
      .padStart(mapped.dni && mapped.dni.replace(/\D/g, "").length === 7 ? 8 : 0, "0");

    const fullName =
      mapped.nombrecompleto ??
      mapped.nombresyapellidos ??
      mapped.trabajador ??
      mapped.nombre ??
      mapped.nombres ??
      "";

    const phone =
      (mapped.telefono ?? mapped.celular ?? mapped.whatsapp ?? "").replace(/[^\d+]/g, "") || null;
    const labor = mapped.labor ?? mapped.actividad ?? mapped.area ?? mapped.cargo ?? null;
    const cropsRaw = mapped.cultivos ?? mapped.cultivo ?? "";
    const crops = cropsRaw
      ? cropsRaw
          .split(/[,;/]/)
          .map((c) => c.trim())
          .filter(Boolean)
      : [];

    if (!rawDni && !fullName) {
      return; // Omitir filas vacías
    }

    if (!/^\d{8}$/.test(rawDni)) {
      invalidRows.push({
        rowNumber,
        reason: "DNI debe tener 8 dígitos.",
        rawDni,
        rawName: fullName,
      });
      return;
    }

    if (fullName.trim().length < 2) {
      invalidRows.push({
        rowNumber,
        reason: "Nombre completo faltante.",
        rawDni,
        rawName: fullName,
      });
      return;
    }

    validRows.push({
      dni: rawDni,
      fullName: fullName.trim().slice(0, 150),
      phone: phone ? phone.slice(0, 20) : null,
      labor: labor ? labor.trim().slice(0, 60) : null,
      crops,
    });
  });

  return { validRows, invalidRows };
}

export function exportConfirmationsToXlsx(
  convocatoriaTitle: string,
  rows: ConvocatoriaConfirmationItem[]
) {
  const exportRows = rows.map((item, idx) => ({
    "#": idx + 1,
    DNI: item.dni,
    "Nombre Completo": item.fullName,
    "Teléfono / WhatsApp": item.phone ?? "",
    Labor: item.labor ?? "",
    Cultivos: item.crops.join(", "),
    "Confirmado el": new Date(item.confirmedAt).toLocaleString("es-PE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    "Asistió (QR)": item.checkedInAt ? "SÍ" : "NO",
    "Hora de ingreso": item.checkedInAt
      ? new Date(item.checkedInAt).toLocaleString("es-PE", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "",
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  worksheet["!cols"] = [
    { wch: 5 },
    { wch: 12 },
    { wch: 32 },
    { wch: 18 },
    { wch: 15 },
    { wch: 22 },
    { wch: 20 },
    { wch: 13 },
    { wch: 20 },
  ];

  const slug = convocatoriaTitle
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Confirmados");
  XLSX.writeFile(workbook, `confirmados-${slug || "convocatoria"}.xlsx`);
}

export function formatConfirmationsForWhatsApp(
  convocatoriaTitle: string,
  startDate: Date,
  maxCapacity: number,
  rows: ConvocatoriaConfirmationItem[]
): string {
  const dateStr = new Date(startDate).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const checkedInCount = rows.filter((r) => Boolean(r.checkedInAt)).length;
  const attendanceSuffix =
    checkedInCount > 0 ? ` | Ingresaron: *${checkedInCount}/${rows.length}*` : "";

  const header =
    `📋 *LISTA DE CONFIRMADOS — FUNDO MANUELITA*\n` +
    `📌 *${convocatoriaTitle}*\n` +
    `📅 Inicio: ${dateStr} | Aforo: *${rows.length}/${maxCapacity}*${attendanceSuffix}\n` +
    `────────────────────\n`;

  const lines = rows.map((item, idx) => {
    const laborText = item.labor ? ` • ${item.labor}` : "";
    const phoneText = item.phone ? ` • ${item.phone}` : "";
    const prefix = checkedInCount > 0 ? (item.checkedInAt ? "✅ " : "⏳ ") : "";
    return `${prefix}${idx + 1}. ${item.fullName} (DNI ${item.dni}${laborText}${phoneText})`;
  });

  return `${header}${lines.join("\n")}`;
}
