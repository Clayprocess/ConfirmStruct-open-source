import { spawn } from "node:child_process";
import http from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";

const cwd = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";
const electronBin = path.join(cwd, "node_modules", ".bin", isWindows ? "electron.cmd" : "electron");
const viteBin = path.join(cwd, "node_modules", ".bin", isWindows ? "vite.cmd" : "vite");

const rendererUrl = "http://127.0.0.1:5173";
const vite = spawn(viteBin, ["--host", "127.0.0.1", "--port", "5173", "--strictPort"], { cwd, stdio: "inherit" });

await waitForUrl(rendererUrl, 15000);

const electron = spawn(electronBin, ["."], {
  cwd,
  stdio: "inherit",
  env: {
    ...process.env,
    ELECTRON_RENDERER_URL: rendererUrl
  }
});

function shutdown() {
  vite.kill();
  electron.kill();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
electron.on("exit", () => {
  vite.kill();
});

function waitForUrl(url, timeoutMs) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const request = http.get(url, (response) => {
        response.resume();
        resolve();
      });
      request.on("error", () => {
        if (Date.now() - startedAt > timeoutMs) {
          reject(new Error(`Timed out waiting for ${url}`));
          return;
        }
        setTimeout(check, 250);
      });
    };
    check();
  });
}
