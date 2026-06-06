import * as XLSX from "xlsx";
import { CONFIRMSTRUCT_SECTION_LABELS } from "./confirmstructStandards.js";
import type { InterpretationResult, InterpretedSection } from "./profileInterpreter.js";
import type { SectionTable } from "./studioDocument.js";

export interface ExcelPayload {
  sectionId: string;
  fileName: string;
  rowCount: number;
  columnCount: number;
  arrayBuffer: ArrayBuffer;
}

export function buildExcelPayloads(result: InterpretationResult): ExcelPayload[] {
  const payloads: ExcelPayload[] = [];
  for (const section of Object.values(result.sections)) {
    if (!section || section.hidden || !section.table.rows.length) continue;
    const output = XLSX.write(buildWorkbook(section.table), { bookType: "xlsx", type: "array" });
    payloads.push({
      sectionId: section.sectionId,
      fileName: buildExportFileName(result, section),
      rowCount: section.table.rows.length,
      columnCount: section.table.columns.length,
      arrayBuffer: normalizeArrayBuffer(output)
    });
  }
  return payloads;
}

export function buildWorkbook(table: SectionTable): XLSX.WorkBook {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([table.columns, ...table.rows]);
  sheet["!cols"] = table.columns.map((column) => ({ wch: Math.min(60, Math.max(10, String(column).length + 2)) }));
  XLSX.utils.book_append_sheet(workbook, sheet, "ConfirmStruct");
  return workbook;
}

function buildExportFileName(result: InterpretationResult, section: InterpretedSection): string {
  const sectionName = sanitizeName(normalizeSectionLabel(CONFIRMSTRUCT_SECTION_LABELS[section.sectionId] || section.label)).slice(0, 28);
  const pdfName = sanitizeName(stripExtension(result.pdfName || "PDF")).slice(0, 18) || "PDF";
  const bankName = sanitizeName(result.bankName || "未知银行");
  return `${section.sectionId}_${sectionName || section.sectionId}_${pdfName}_${bankName}_ConfirmStruct.xlsx`;
}

function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "");
}

function normalizeSectionLabel(value: string): string {
  return String(value || "")
    .replace(/^\d+(?:[.．、]\s*)?(?:[（(]\d+[）)]\s*)?/, "")
    .trim();
}

function sanitizeName(value: string): string {
  return value.replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, "");
}

function normalizeArrayBuffer(value: unknown): ArrayBuffer {
  if (value instanceof ArrayBuffer) return value;
  if (ArrayBuffer.isView(value)) {
    const copy = new ArrayBuffer(value.byteLength);
    new Uint8Array(copy).set(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
    return copy;
  }
  throw new Error("无法生成 Excel ArrayBuffer。");
}
