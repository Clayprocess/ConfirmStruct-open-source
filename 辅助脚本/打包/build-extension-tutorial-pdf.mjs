import fs from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const EDGE_BIN = "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge";
const rootDir = process.cwd();
const outputDir = path.join(rootDir, "发布");
const manifestPath = path.join(rootDir, "插件源码/confirmstruct-extension/manifest.json");

async function readExtensionVersion() {
  const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  if (!/^\d+\.\d+\.\d+$/.test(manifest.version || "")) {
    throw new Error(`manifest.json version 非法：${manifest.version || "(empty)"}`);
  }
  return manifest.version;
}

function contentTypeFor(filePath) {
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  if (filePath.endsWith(".css")) return "text/css; charset=utf-8";
  if (filePath.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (filePath.endsWith(".png")) return "image/png";
  if (filePath.endsWith(".jpg") || filePath.endsWith(".jpeg")) return "image/jpeg";
  return "application/octet-stream";
}

async function startStaticServer(rootPath) {
  const server = http.createServer(async (req, res) => {
    try {
      const rawPath = decodeURIComponent((req.url || "/").split("?")[0] || "/");
      const filePath = path.normalize(path.join(rootPath, `.${rawPath}`));
      if (!filePath.startsWith(rootPath)) {
        res.writeHead(403);
        res.end("FORBIDDEN");
        return;
      }
      const content = await fs.readFile(filePath);
      res.writeHead(200, { "Content-Type": contentTypeFor(filePath) });
      res.end(content);
    } catch (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(`NOT_FOUND: ${error.message}`);
    }
  });

  await new Promise((resolve, reject) => {
    server.listen(0, "127.0.0.1", (error) => error ? reject(error) : resolve());
  });

  const address = server.address();
  if (!address || typeof address === "string") throw new Error("静态服务启动失败。");
  return {
    port: address.port,
    close: () => new Promise((resolve) => server.close(resolve))
  };
}

async function allocateTcpPort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.listen(0, "127.0.0.1", (error) => error ? reject(error) : resolve());
  });
  const address = server.address();
  await new Promise((resolve) => server.close(resolve));
  if (!address || typeof address === "string") throw new Error("调试端口分配失败。");
  return address.port;
}

async function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        body += chunk;
      });
      res.on("end", () => {
        if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`请求失败：${res.statusCode} ${url}`));
          return;
        }
        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(error);
        }
      });
    });
    req.on("error", reject);
    req.setTimeout(1000, () => {
      req.destroy(new Error(`请求超时：${url}`));
    });
  });
}

async function waitFor(fn, timeoutMs = 30000, intervalMs = 500) {
  const startedAt = Date.now();
  let lastError = null;
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const result = await fn();
      if (result) return result;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  if (lastError) throw lastError;
  throw new Error("等待超时。");
}

function launchEdge(url, remoteDebuggingPort) {
  const child = spawn(EDGE_BIN, [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    `--user-data-dir=${path.join(os.tmpdir(), `confirmstruct-tutorial-pdf-${Date.now()}`)}`,
    `--remote-debugging-port=${remoteDebuggingPort}`,
    url
  ], { stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr += String(chunk);
  });
  child.getStderr = () => stderr;
  return child;
}

function createCdpClient(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let seq = 0;
  const pending = new Map();

  return new Promise((resolve, reject) => {
    ws.addEventListener("open", () => {
      resolve({
        async send(method, params = {}) {
          const id = ++seq;
          const result = new Promise((resolveCommand, rejectCommand) => {
            pending.set(id, { resolve: resolveCommand, reject: rejectCommand });
          });
          ws.send(JSON.stringify({ id, method, params }));
          return result;
        },
        close() {
          ws.close();
        }
      });
    });

    ws.addEventListener("message", (event) => {
      const payload = JSON.parse(String(event.data));
      if (!payload.id) return;
      const entry = pending.get(payload.id);
      if (!entry) return;
      pending.delete(payload.id);
      if (payload.error) entry.reject(new Error(payload.error.message || "CDP 调用失败"));
      else entry.resolve(payload.result);
    });

    ws.addEventListener("error", (event) => {
      reject(event.error || new Error("WebSocket 连接失败"));
    });
  });
}

async function main() {
  const version = await readExtensionVersion();
  const htmlName = `ConfirmStruct-extension-v${version}-使用教程.html`;
  const pdfName = `ConfirmStruct-extension-v${version}-使用教程.pdf`;
  const htmlPath = path.join(outputDir, htmlName);
  const pdfPath = path.join(outputDir, pdfName);

  const stat = await fs.stat(htmlPath).catch(() => null);
  if (!stat?.isFile()) throw new Error(`教程 HTML 不存在：${path.relative(rootDir, htmlPath)}`);

  const server = await startStaticServer(outputDir);
  const url = `http://127.0.0.1:${server.port}/${encodeURIComponent(htmlName)}`;
  const remoteDebuggingPort = await allocateTcpPort();
  const edge = launchEdge(url, remoteDebuggingPort);
  try {
    const target = await waitFor(async () => {
      const list = await fetchJson(`http://127.0.0.1:${remoteDebuggingPort}/json/list`);
      return list.find((item) => item.url === url && item.webSocketDebuggerUrl) || null;
    }).catch((error) => {
      const stderr = typeof edge.getStderr === "function" ? edge.getStderr() : "";
      throw new Error(`${error.message || error}${stderr ? `\nEdge stderr:\n${stderr}` : ""}`);
    });

    const client = await createCdpClient(target.webSocketDebuggerUrl);
    try {
      await client.send("Page.enable");
      await client.send("Runtime.evaluate", {
        expression: "document.fonts ? document.fonts.ready : Promise.resolve()",
        awaitPromise: true
      });
      const printed = await client.send("Page.printToPDF", {
        printBackground: true,
        preferCSSPageSize: true,
        marginTop: 0,
        marginBottom: 0,
        marginLeft: 0,
        marginRight: 0
      });
      if (!printed?.data) throw new Error("Page.printToPDF 未返回 PDF 数据。");
      await fs.writeFile(pdfPath, Buffer.from(printed.data, "base64"));
      const pdfStat = await fs.stat(pdfPath);
      console.log(`已生成教程 PDF：${path.relative(rootDir, pdfPath)} (${pdfStat.size} bytes)`);
    } finally {
      client.close();
    }
  } finally {
    if (!edge.killed) edge.kill("SIGTERM");
    await server.close();
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
