export {};

declare global {
  interface Window {
    studioApi?: {
      openPdfFile(): Promise<{
        ok: boolean;
        canceled: boolean;
        filePath?: string;
        fileName?: string;
        data?: ArrayBuffer;
        errorMessage?: string;
      }>;
      saveProfile(content: string, defaultPath?: string): Promise<{
        ok: boolean;
        canceled: boolean;
        filePath?: string;
        errorMessage?: string;
      }>;
      openProfile(): Promise<{
        ok: boolean;
        canceled: boolean;
        filePath?: string;
        content?: string;
        errorMessage?: string;
      }>;
      saveExcelPayloads(payloads: Array<{ fileName: string; bytes: number[] }>): Promise<{
        ok: boolean;
        canceled: boolean;
        dir?: string;
        count: number;
        renamedCount?: number;
        files?: string[];
        errorMessage?: string;
      }>;
      getRuntimeDiagnostics(): Promise<{
        appName: string;
        appVersion: string;
        platform: string;
        arch: string;
        electron: string;
        chromium: string;
        node: string;
      }>;
      copyDiagnosticsText(text: string): Promise<{ ok: boolean; errorMessage?: string }>;
    };
  }
}
