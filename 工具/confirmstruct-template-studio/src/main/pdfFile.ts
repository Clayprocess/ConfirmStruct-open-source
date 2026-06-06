import fs from "node:fs/promises";
import path from "node:path";

const BYTES_PER_MIB = 1024 * 1024;
export const MAX_PDF_FILE_BYTES = 100 * BYTES_PER_MIB;

export interface OpenPdfFileResult {
  ok: boolean;
  canceled: boolean;
  filePath?: string;
  fileName?: string;
  data?: ArrayBuffer;
  errorMessage?: string;
}

export async function readPdfFileForRenderer(filePath: string): Promise<OpenPdfFileResult> {
  try {
    const stats = await fs.stat(filePath);
    if (stats.size > MAX_PDF_FILE_BYTES) {
      return {
        ok: false,
        canceled: false,
        filePath,
        fileName: path.basename(filePath),
        errorMessage: `PDF 打开失败：文件过大，当前上限为 ${formatMib(MAX_PDF_FILE_BYTES)}。`
      };
    }

    const bytes = await fs.readFile(filePath);
    if (!hasPdfHeader(bytes)) {
      return {
        ok: false,
        canceled: false,
        filePath,
        fileName: path.basename(filePath),
        errorMessage: "PDF 打开失败：文件不是有效 PDF。"
      };
    }

    return {
      ok: true,
      canceled: false,
      filePath,
      fileName: path.basename(filePath),
      data: toArrayBuffer(bytes)
    };
  } catch (error) {
    return {
      ok: false,
      canceled: false,
      filePath,
      fileName: path.basename(filePath),
      errorMessage: `PDF 打开失败：${getErrorMessage(error)}`
    };
  }
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function formatMib(bytes: number): string {
  return `${Math.floor(bytes / BYTES_PER_MIB)} MB`;
}

function hasPdfHeader(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, 1024);
  for (let index = 0; index <= limit - 5; index += 1) {
    if (
      bytes[index] === 37 &&
      bytes[index + 1] === 80 &&
      bytes[index + 2] === 68 &&
      bytes[index + 3] === 70 &&
      bytes[index + 4] === 45
    ) {
      return true;
    }
  }
  return false;
}
