import fs from "node:fs/promises";
import { writeFileAtomically } from "./atomicWrite.js";

const BYTES_PER_MIB = 1024 * 1024;
export const MAX_PROFILE_FILE_BYTES = 5 * BYTES_PER_MIB;

export interface SaveProfileFileResult {
  ok: boolean;
  canceled: boolean;
  filePath?: string;
  errorMessage?: string;
}

export interface OpenProfileFileResult {
  ok: boolean;
  canceled: boolean;
  filePath?: string;
  content?: string;
  errorMessage?: string;
}

export async function writeProfileFileForRenderer(filePath: string, content: string): Promise<SaveProfileFileResult> {
  try {
    if (Buffer.byteLength(content, "utf8") > MAX_PROFILE_FILE_BYTES) {
      throw new Error(`文件过大，当前上限为 ${formatMib(MAX_PROFILE_FILE_BYTES)}。`);
    }
    await writeFileAtomically(filePath, content, "utf8");
    return { ok: true, canceled: false, filePath };
  } catch (error) {
    return {
      ok: false,
      canceled: false,
      filePath,
      errorMessage: `模板保存失败：${getErrorMessage(error)}`
    };
  }
}

export async function readProfileFileForRenderer(filePath: string): Promise<OpenProfileFileResult> {
  try {
    const stats = await fs.stat(filePath);
    if (stats.size > MAX_PROFILE_FILE_BYTES) {
      return {
        ok: false,
        canceled: false,
        filePath,
        errorMessage: `模板读取失败：文件过大，当前上限为 ${formatMib(MAX_PROFILE_FILE_BYTES)}。`
      };
    }

    return {
      ok: true,
      canceled: false,
      filePath,
      content: await fs.readFile(filePath, "utf8")
    };
  } catch (error) {
    return {
      ok: false,
      canceled: false,
      filePath,
      errorMessage: `模板读取失败：${getErrorMessage(error)}`
    };
  }
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function formatMib(bytes: number): string {
  return `${Math.floor(bytes / BYTES_PER_MIB)} MB`;
}
