import { _electron as electron } from "playwright-core";
import electronPath from "electron";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pageWidth = 600;
const pageHeight = 800;
const pdfScale = 1.35;
const tableRegion = { x: 40, y: 100, width: 440, height: 90 };
const expectedRows = [
  ["账户名称", "银行账号", "币种", "注销账户日"],
  ["AcctA", "62220001", "CNY", "2026-01-01"],
  ["AcctB", "62220002", "USD", "2026-02-01"]
];

const outputDir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-ui-export-"));
const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-ui-smoke-profile-"));
const pdfPath = path.join(outputDir, "ui-production-flow.pdf");
await fs.writeFile(pdfPath, createSmokePdf());

const app = await electron.launch({
  executablePath: electronPath,
  args: [root, `--user-data-dir=${userDataDir}`],
  cwd: root,
  env: {
    ...process.env,
    CONFIRMSTRUCT_STUDIO_ALLOW_AUTOMATED_EXPORT: "1",
    CONFIRMSTRUCT_STUDIO_EXPORT_DIR: outputDir,
    ELECTRON_DISABLE_SECURITY_WARNINGS: "true"
  },
  timeout: 20000
});

try {
  const window = await app.firstWindow({ timeout: 20000 });
  await window.waitForLoadState("domcontentloaded", { timeout: 20000 });
  await window.waitForSelector("text=ConfirmStruct Template Studio", { timeout: 20000 });

  await window.getByRole("button", { name: /注销的银行存款账户/ }).click();
  await window.locator("#pdfInput").setInputFiles(pdfPath);
  await window.waitForFunction(() => document.querySelector("#pdfCanvas")?.dataset.loaded === "true", null, { timeout: 20000 });
  await window.locator("#extractionModeInput").selectOption("grid-lines");

  await drawTableRegion(window, tableRegion);
  await window.locator("#detectColumnsBtn").click();
  await window.locator("input[value='注销账户日']").waitFor({ timeout: 20000 });
  await window.locator("#pointColumnLineBtn").click();
  await clickTablePoint(window, 120, 118);
  await window.locator("input[value='源列 5']").waitFor({ timeout: 20000 });
  await window.locator("#pointColumnLineBtn").click();
  await clickTablePoint(window, 120, 118);
  await window.locator("#deleteSelectedColumnLineBtn").click();
  await window.locator("input[value='源列 5']").waitFor({ state: "detached", timeout: 20000 });
  await window.locator("#pointColumnLineBtn").click();
  await clickTablePoint(window, 120, 118);
  await window.locator("input[value='源列 5']").waitFor({ timeout: 20000 });
  await window.locator("#pointRowLineBtn").click();
  await clickTablePoint(window, tableRegion.x + 20, 130);
  await clickTablePoint(window, tableRegion.x + 20, 160);
  await window.waitForSelector("text=行线：4 条", { timeout: 20000 });
  await window.locator("#pointRowLineBtn").click();
  await clickTablePoint(window, tableRegion.x + 20, 130);
  await window.locator("#deleteSelectedRowLineBtn").click();
  await window.waitForSelector("text=行线：3 条", { timeout: 20000 });
  await window.locator("#pointRowLineBtn").click();
  await clickTablePoint(window, tableRegion.x + 20, 130);
  await window.waitForSelector("text=行线：4 条", { timeout: 20000 });

  await window.waitForSelector("text=AcctA", { timeout: 20000 });
  await window.locator("#requiredKeywordsInput").fill("不存在关键字");
  await window.locator("#exportExcelBtn").click();
  await window.waitForSelector("text=缺少必需关键词：不存在关键字", { timeout: 20000 });
  if (await window.locator("#confirmExportBtn").isEnabled()) {
    throw new Error("Expected export confirmation to be disabled when required keywords are missing.");
  }
  await window.locator("#requiredKeywordsInput").fill("");
  await window.locator("#exportExcelBtn").click();
  await window.locator("#confirmExportBtn").click();
  await window.waitForSelector("text=已导出 1 个 Excel", { timeout: 20000 });

  const exportedFiles = (await fs.readdir(outputDir)).filter((fileName) => fileName.endsWith(".xlsx"));
  if (exportedFiles.length !== 1) {
    throw new Error(`Expected one exported Excel file, got ${JSON.stringify(exportedFiles)}.`);
  }
  assertSheetRows(path.join(outputDir, exportedFiles[0]), expectedRows);
  console.log("Electron production-flow smoke test passed: UI configured a real PDF and exported Excel.");
} catch (error) {
  const screenshotPath = path.join(root, "output", "playwright", "electron-production-flow-smoke-failure.png");
  await fs.mkdir(path.dirname(screenshotPath), { recursive: true });
  const pages = app.windows();
  if (pages[0]) await pages[0].screenshot({ path: screenshotPath });
  throw error;
} finally {
  await closeElectronApp(app);
  await fs.rm(userDataDir, { recursive: true, force: true });
  if (process.env.KEEP_CONFIRMSTRUCT_SMOKE_OUTPUT !== "1") {
    await fs.rm(outputDir, { recursive: true, force: true });
  } else {
    console.log(`Smoke output kept at ${outputDir}`);
  }
}

async function drawTableRegion(window, region) {
  await window.evaluate(({ region, pdfScale }) => {
    const overlay = document.querySelector("#overlay");
    if (!overlay) throw new Error("PDF overlay is not available.");
    const box = overlay.getBoundingClientRect();
    const start = {
      x: box.left + region.x * pdfScale,
      y: box.top + region.y * pdfScale
    };
    const end = {
      x: box.left + (region.x + region.width) * pdfScale,
      y: box.top + (region.y + region.height) * pdfScale
    };
    const common = {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: 1,
      pointerType: "mouse",
      isPrimary: true,
      buttons: 1
    };
    overlay.dispatchEvent(new PointerEvent("pointerdown", { ...common, clientX: start.x, clientY: start.y }));
    overlay.dispatchEvent(new PointerEvent("pointermove", { ...common, clientX: end.x, clientY: end.y }));
    overlay.dispatchEvent(new PointerEvent("pointerup", { ...common, clientX: end.x, clientY: end.y, buttons: 0 }));
  }, { region, pdfScale });
}

async function clickTablePoint(window, x, y) {
  await window.evaluate(({ x, y, pdfScale }) => {
    const overlay = document.querySelector("#overlay");
    if (!overlay) throw new Error("PDF overlay is not available.");
    const box = overlay.getBoundingClientRect();
    const common = {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: 2,
      pointerType: "mouse",
      isPrimary: true
    };
    const clientX = box.left + x * pdfScale;
    const clientY = box.top + y * pdfScale;
    const target = document.elementFromPoint(clientX, clientY) || overlay;
    target.dispatchEvent(new PointerEvent("pointerdown", { ...common, clientX, clientY, buttons: 1 }));
    overlay.dispatchEvent(new PointerEvent("pointerup", { ...common, clientX, clientY, buttons: 0 }));
  }, { x, y, pdfScale });
}

async function closeElectronApp(app) {
  const process = app.process();
  const exited = new Promise((resolve) => process.once("exit", resolve));
  try {
    await app.evaluate(({ app }) => app.exit(0));
  } catch {
    if (!process.killed) process.kill();
  }
  await Promise.race([
    exited,
    new Promise((resolve) => setTimeout(resolve, 2000))
  ]);
  if (process.exitCode === null && !process.killed) process.kill();
}

function createSmokePdf() {
  const xLines = [40, 150, 260, 370, 480];
  const content = [
    "q",
    "0 0 0 RG",
    "1 w",
    ...xLines.map((x) => line(x, 100, x, 190)),
    "0 0 0 rg",
    ...["H1", "H2", "H3", "H4"].map((value, index) => text(value, xLines[index] + 8, 108)),
    ...["AcctA", "62220001", "CNY", "2026-01-01"].map((value, index) => text(value, xLines[index] + 8, 138)),
    ...["AcctB", "62220002", "USD", "2026-02-01"].map((value, index) => text(value, xLines[index] + 8, 168)),
    "Q"
  ].join("\n");

  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(content, "utf8")} >>\nstream\n${content}\nendstream`
  ];

  return Buffer.from(writePdf(objects), "binary");
}

function writePdf(objects) {
  let body = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index++) {
    offsets.push(Buffer.byteLength(body, "binary"));
    body += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(body, "binary");
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index < offsets.length; index++) {
    body += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return body;
}

function line(x1, y1, x2, y2) {
  return `${x1} ${toPdfY(y1)} m ${x2} ${toPdfY(y2)} l S`;
}

function text(value, x, y) {
  return `BT /F1 12 Tf ${x} ${toPdfY(y + 10)} Td (${escapePdfString(value)}) Tj ET`;
}

function toPdfY(topY) {
  return pageHeight - topY;
}

function escapePdfString(value) {
  return String(value).replace(/[\\()]/g, "\\$&");
}

function assertSheetRows(filePath, expected) {
  const workbook = XLSX.readFile(filePath);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: "" });
  const normalizedRows = rows.slice(0, expected.length).map((row) => row.slice(0, expected[0].length));
  if (JSON.stringify(normalizedRows) !== JSON.stringify(expected)) {
    throw new Error(`Unexpected workbook rows for ${path.basename(filePath)}: ${JSON.stringify(normalizedRows)}`);
  }
}
