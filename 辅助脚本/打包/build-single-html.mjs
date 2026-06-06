import fs from "node:fs/promises";
import path from "node:path";
import { readConfirmStructScriptBundle } from "../lib/confirmstruct-sources.mjs";

const rootDir = process.cwd();
const shellPath = path.join(rootDir, "开发源码/页面层/app-shell.html");
const cssPath = path.join(rootDir, "开发源码/样式/app.css");
const pdfJsPath = path.join(rootDir, "插件源码/confirmstruct-extension/vendor/pdfjs/pdf.min.js");
const pdfWorkerPath = path.join(rootDir, "插件源码/confirmstruct-extension/vendor/pdfjs/pdf.worker.min.js");
const xlsxPath = path.join(rootDir, "插件源码/confirmstruct-extension/vendor/xlsx/xlsx.full.min.js");
const outputPath = path.join(rootDir, "ConfirmStruct.html");

const [shellHtml, cssContent, scriptBundle, pdfJsContent, pdfWorkerContent, xlsxContent] = await Promise.all([
  fs.readFile(shellPath, "utf8"),
  fs.readFile(cssPath, "utf8"),
  readConfirmStructScriptBundle(rootDir),
  fs.readFile(pdfJsPath, "utf8"),
  fs.readFile(pdfWorkerPath, "utf8"),
  fs.readFile(xlsxPath, "utf8")
]);

function inlineScript(content) {
  return content.trim().replaceAll("</script", "<\\/script");
}

const outputHtml = shellHtml
  // Use replacement callbacks so "$`" / "$'" inside bundled JS are not treated
  // as String.replace replacement tokens.
  .replace("__INLINE_PDFJS__", () => inlineScript(pdfJsContent))
  .replace("__INLINE_PDFJS_WORKER_JSON__", () => JSON.stringify(pdfWorkerContent))
  .replace("__INLINE_XLSX__", () => inlineScript(xlsxContent))
  .replace("__INLINE_CSS__", () => cssContent.trim())
  .replace("__INLINE_SCRIPTS__", () => scriptBundle.trim());

await fs.writeFile(outputPath, outputHtml, "utf8");

console.log(`已生成 ${path.relative(rootDir, outputPath)}`);
