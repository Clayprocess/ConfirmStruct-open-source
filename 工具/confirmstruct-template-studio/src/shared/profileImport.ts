import { normalizeProfile, type TemplateStudioProfile } from "./profile.js";

export type ProfileImportResult =
  | { ok: true; profile: TemplateStudioProfile }
  | { ok: false; message: string };

export function parseProfileContent(content: string): ProfileImportResult {
  let value: unknown;
  try {
    value = JSON.parse(content);
  } catch (error) {
    return {
      ok: false,
      message: `模板 JSON 无法解析：${getErrorMessage(error)}`
    };
  }

  try {
    return {
      ok: true,
      profile: normalizeProfile(value)
    };
  } catch (error) {
    return {
      ok: false,
      message: `模板结构不符合要求：${getErrorMessage(error)}`
    };
  }
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
