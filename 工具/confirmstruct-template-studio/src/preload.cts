import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("studioApi", {
  openPdfFile: () => ipcRenderer.invoke("pdf:open"),
  saveProfile: (content: string, defaultPath?: string) =>
    ipcRenderer.invoke("profile:save", { content, defaultPath }),
  openProfile: () => ipcRenderer.invoke("profile:open"),
  saveExcelPayloads: (payloads: Array<{ fileName: string; bytes: number[] }>) =>
    ipcRenderer.invoke("excel:saveMany", payloads),
  getRuntimeDiagnostics: () => ipcRenderer.invoke("diagnostics:getRuntime"),
  copyDiagnosticsText: (text: string) => ipcRenderer.invoke("diagnostics:copyText", text)
});
