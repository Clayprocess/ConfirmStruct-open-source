import { app, BrowserWindow, clipboard, dialog, ipcMain } from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getAutomatedExcelExportDirectory, saveExcelPayloadsToDirectory } from "./fileOutput.js";
import { readPdfFileForRenderer } from "./pdfFile.js";
import { readProfileFileForRenderer, writeProfileFileForRenderer } from "./profileFile.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = Boolean(process.env.ELECTRON_RENDERER_URL);

async function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1180,
    minHeight: 760,
    title: "ConfirmStruct Template Studio",
    backgroundColor: "#f6f3ea",
    webPreferences: {
      preload: path.join(__dirname, "../preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });

  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, url) => {
    if (!isAllowedNavigationUrl(url)) {
      event.preventDefault();
    }
  });

  if (isDev && process.env.ELECTRON_RENDERER_URL) {
    await window.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    await window.loadFile(path.join(__dirname, "../renderer/index.html"));
  }
}

ipcMain.handle("pdf:open", async () => {
  const result = await dialog.showOpenDialog({
    title: "打开文本型 PDF",
    properties: ["openFile"],
    filters: [
      { name: "PDF", extensions: ["pdf"] }
    ]
  });
  if (result.canceled || !result.filePaths[0]) return { ok: true, canceled: true };
  return readPdfFileForRenderer(result.filePaths[0]);
});

ipcMain.handle("profile:save", async (_event, payload: { defaultPath?: string; content: string }) => {
  const result = await dialog.showSaveDialog({
    title: "保存 ConfirmStruct Profile",
    defaultPath: payload.defaultPath || "template.confirmstruct-profile.json",
    filters: [
      { name: "ConfirmStruct Profile", extensions: ["confirmstruct-profile.json", "json"] },
      { name: "JSON", extensions: ["json"] }
    ]
  });
  if (result.canceled || !result.filePath) return { ok: true, canceled: true };
  return writeProfileFileForRenderer(result.filePath, payload.content);
});

ipcMain.handle("profile:open", async () => {
  const result = await dialog.showOpenDialog({
    title: "打开 ConfirmStruct Profile",
    properties: ["openFile"],
    filters: [
      { name: "ConfirmStruct Profile", extensions: ["json"] }
    ]
  });
  if (result.canceled || !result.filePaths[0]) return { ok: true, canceled: true };
  const filePath = result.filePaths[0];
  return readProfileFileForRenderer(filePath);
});

ipcMain.handle("excel:saveMany", async (_event, payloads: Array<{ fileName: string; bytes: number[] }>) => {
  const automatedDir = getAutomatedExcelExportDirectory(process.env);
  if (automatedDir) {
    return saveExcelPayloadsToDirectory(automatedDir, payloads);
  }

  const result = await dialog.showOpenDialog({
    title: "选择 Excel 导出目录",
    properties: ["openDirectory", "createDirectory"]
  });
  if (result.canceled || !result.filePaths[0]) {
    return { ok: true, canceled: true, count: 0, renamedCount: 0, files: [] };
  }
  const dir = result.filePaths[0];
  return saveExcelPayloadsToDirectory(dir, payloads);
});

ipcMain.handle("diagnostics:getRuntime", () => ({
  appName: app.getName(),
  appVersion: app.getVersion(),
  platform: process.platform,
  arch: process.arch,
  electron: process.versions.electron || "",
  chromium: process.versions.chrome || "",
  node: process.versions.node || ""
}));

ipcMain.handle("diagnostics:copyText", (_event, text: string) => {
  clipboard.writeText(String(text || ""));
  return { ok: true };
});

app.whenReady().then(createWindow);
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) void createWindow();
});

function isAllowedNavigationUrl(url: string): boolean {
  if (!url) return false;
  if (!isDev) return url.startsWith("file://");
  const rendererUrl = process.env.ELECTRON_RENDERER_URL;
  if (!rendererUrl) return false;
  try {
    const target = new URL(url);
    const allowed = new URL(rendererUrl);
    return target.origin === allowed.origin;
  } catch {
    return false;
  }
}
