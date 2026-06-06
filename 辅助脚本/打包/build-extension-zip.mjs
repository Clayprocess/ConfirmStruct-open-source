import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

const rootDir = process.cwd();
const extensionDir = path.join(rootDir, "插件源码/confirmstruct-extension");
const outputDir = path.join(rootDir, "发布");
const manifestPath = path.join(extensionDir, "manifest.json");

async function readExtensionVersion() {
  const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  if (!/^\d+\.\d+\.\d+$/.test(manifest.version || "")) {
    throw new Error(`manifest.json version 非法：${manifest.version || "(empty)"}`);
  }
  return manifest.version;
}

async function ensureExtensionReady() {
  const requiredFiles = [
    "manifest.json",
    "background.js",
    "page-pdf-preview-capture.js",
    "shared/company-upload-mapping.js",
    "content-state.js",
    "content.js",
    "content.css",
    "company-upload-adapter.js",
    "offscreen/parser.html",
    "offscreen/parser-runtime.js",
    "core/confirmstruct-core-bundle.js",
    "vendor/pdfjs/pdf.min.js",
    "vendor/pdfjs/pdf.worker.min.js",
    "vendor/xlsx/xlsx.full.min.js"
  ];
  for (const relativePath of requiredFiles) {
    const stat = await fs.stat(path.join(extensionDir, relativePath)).catch(() => null);
    if (!stat?.isFile()) throw new Error(`插件缺少必要文件：${relativePath}`);
  }
}

function runZip(outputPath) {
  return new Promise((resolve, reject) => {
    const child = spawn("zip", [
      "-qr",
      outputPath,
      ".",
      "-x",
      "tests/*",
      "-x",
      ".DS_Store",
      "-x",
      "__MACOSX/*"
    ], { cwd: extensionDir, stdio: ["ignore", "pipe", "pipe"] });

    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr || `zip 退出码：${code}`));
    });
  });
}

async function main() {
  await ensureExtensionReady();
  const version = await readExtensionVersion();
  const outputPath = path.join(outputDir, `ConfirmStruct-extension-v${version}.zip`);
  await fs.mkdir(outputDir, { recursive: true });
  await fs.rm(outputPath, { force: true });
  await runZip(outputPath);
  const stat = await fs.stat(outputPath);
  console.log(`已生成插件包：${path.relative(rootDir, outputPath)} (${stat.size} bytes)`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
