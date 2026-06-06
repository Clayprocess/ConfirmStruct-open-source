import fs from "node:fs/promises";
import path from "node:path";
import { writeFileAtomically } from "./atomicWrite.js";

const BYTES_PER_MIB = 1024 * 1024;
export const MAX_EXCEL_EXPORT_FILES = 16;
export const MAX_EXCEL_FILE_BYTES = 25 * BYTES_PER_MIB;
export const MAX_EXCEL_TOTAL_BYTES = 128 * BYTES_PER_MIB;

export interface FileNamePlan {
  originalFileName: string;
  fileName: string;
  renamed: boolean;
}

export interface ExcelDiskPayload {
  fileName: string;
  bytes: number[];
}

export interface ExcelSaveManyResult {
  ok: boolean;
  canceled: boolean;
  dir?: string;
  count: number;
  renamedCount: number;
  files: string[];
  errorMessage?: string;
}

export interface ExcelPayloadLimits {
  maxFiles: number;
  maxFileBytes: number;
  maxTotalBytes: number;
}

export function getAutomatedExcelExportDirectory(env: Record<string, string | undefined>): string | undefined {
  if (env.CONFIRMSTRUCT_STUDIO_ALLOW_AUTOMATED_EXPORT !== "1") return undefined;
  const value = env.CONFIRMSTRUCT_STUDIO_EXPORT_DIR?.trim();
  return value || undefined;
}

export function allocateUniqueFileNames(fileNames: string[], existingFileNames: Iterable<string>): FileNamePlan[] {
  const usedNames = new Set(Array.from(existingFileNames));
  return fileNames.map((originalFileName) => {
    const safeOriginalFileName = sanitizeExcelOutputFileName(originalFileName);
    const fileName = nextAvailableFileName(safeOriginalFileName, usedNames);
    usedNames.add(fileName);
    return {
      originalFileName,
      fileName,
      renamed: fileName !== originalFileName
    };
  });
}

export async function saveExcelPayloadsToDirectory(
  dir: string,
  payloads: ExcelDiskPayload[]
): Promise<ExcelSaveManyResult> {
  let count = 0;
  let renamedCount = 0;
  const files: string[] = [];

  try {
    validateExcelPayloadsForExport(payloads);
    const existingFileNames = await fs.readdir(dir);
    const fileNamePlan = allocateUniqueFileNames(payloads.map((payload) => payload.fileName), existingFileNames);
    renamedCount = fileNamePlan.filter((item) => item.renamed).length;

    for (let index = 0; index < payloads.length; index++) {
      const payload = payloads[index];
      const outputName = fileNamePlan[index].fileName;
      const outputPath = resolveOutputPathInsideDirectory(dir, outputName);
      await writeFileAtomically(outputPath, Buffer.from(payload.bytes), { overwrite: false });
      files.push(outputName);
      count += 1;
    }

    return { ok: true, canceled: false, dir, count, renamedCount, files };
  } catch (error) {
    return {
      ok: false,
      canceled: false,
      dir,
      count,
      renamedCount,
      files,
      errorMessage: `Excel 导出失败：${getErrorMessage(error)}`
    };
  }
}

export function validateExcelPayloadsForExport(
  payloads: ExcelDiskPayload[],
  limits: ExcelPayloadLimits = {
    maxFiles: MAX_EXCEL_EXPORT_FILES,
    maxFileBytes: MAX_EXCEL_FILE_BYTES,
    maxTotalBytes: MAX_EXCEL_TOTAL_BYTES
  }
): void {
  if (!Array.isArray(payloads)) {
    throw new Error("Excel 导出数据格式无效。");
  }
  if (payloads.length > limits.maxFiles) {
    throw new Error(`一次最多导出 ${limits.maxFiles} 个 Excel。`);
  }

  let totalBytes = 0;
  for (const payload of payloads) {
    if (!Array.isArray(payload.bytes)) {
      throw new Error(`Excel 导出数据格式无效：${payload.fileName || "未命名文件"}。`);
    }
    const fileBytes = payload.bytes.length;
    if (fileBytes > limits.maxFileBytes) {
      throw new Error(`单个 Excel 文件过大，当前上限为 ${formatMib(limits.maxFileBytes)}：${payload.fileName}。`);
    }
    totalBytes += fileBytes;
    if (totalBytes > limits.maxTotalBytes) {
      throw new Error(`Excel 导出总大小过大，当前上限为 ${formatMib(limits.maxTotalBytes)}。`);
    }
  }
}

function sanitizeExcelOutputFileName(fileName: string): string {
  const normalizedSeparators = String(fileName || "").replace(/\\/g, "/");
  const baseName = path.posix.basename(normalizedSeparators).trim();
  const withoutControlOrInvalid = baseName
    .replace(/[\x00-\x1f<>:"/\\|?*]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const safeName = withoutControlOrInvalid && withoutControlOrInvalid !== "." && withoutControlOrInvalid !== ".."
    ? withoutControlOrInvalid
    : "ConfirmStruct.xlsx";
  return safeName.toLowerCase().endsWith(".xlsx") ? safeName : `${safeName}.xlsx`;
}

function resolveOutputPathInsideDirectory(dir: string, fileName: string): string {
  const directory = path.resolve(dir);
  const outputPath = path.resolve(directory, fileName);
  const relative = path.relative(directory, outputPath);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`拒绝写入导出目录之外的文件：${fileName}`);
  }
  return outputPath;
}

function nextAvailableFileName(fileName: string, usedNames: Set<string>): string {
  if (!usedNames.has(fileName)) return fileName;

  const extension = path.extname(fileName);
  const baseName = extension ? fileName.slice(0, -extension.length) : fileName;
  let counter = 1;
  let candidate = `${baseName} (${counter})${extension}`;
  while (usedNames.has(candidate)) {
    counter += 1;
    candidate = `${baseName} (${counter})${extension}`;
  }
  return candidate;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function formatMib(bytes: number): string {
  return `${Math.floor(bytes / BYTES_PER_MIB)} MB`;
}
