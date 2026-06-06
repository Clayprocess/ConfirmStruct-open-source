import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { buildExcelPayloads } from "../dist/shared/excelExporter.js";
import { loadStudioDocumentFromPdfData } from "../dist/shared/pdfDocumentReader.js";
import { interpretProfile } from "../dist/shared/profileInterpreter.js";
import { buildProductionExportSummary, createProductionRunProfile } from "../dist/shared/productionRun.js";
import { saveExcelPayloadsToDirectory } from "../dist/main/fileOutput.js";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx");
const pageWidth = 600;
const pageHeight = 800;
const outputDir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-real-pdf-smoke-"));
const pdfWarnings = [];
const originalWarn = console.warn;

console.warn = (...args) => {
  const message = args.map((arg) => String(arg)).join(" ");
  if (message.includes("standardFontDataUrl") || message.includes("Unable to load font data")) {
    pdfWarnings.push(message);
  }
  originalWarn(...args);
};

try {
  const pdfBytes = createSmokePdf();
  const pdfPath = path.join(outputDir, "smoke-text-bank.pdf");
  await fs.writeFile(pdfPath, pdfBytes);

  const loaded = await loadStudioDocumentFromPdfData(pdfBytes, "smoke-text-bank.pdf");
  assertNoStandardFontWarning();
  const page = loaded.document.pages[0];
  const text = page.textItems.map((item) => item.text).join(" ");
  if (!text.includes("AccountA") || !text.includes("62220001")) {
    throw new Error(`PDF text layer was not extracted as expected: ${text}`);
  }
  if (page.lines.filter((line) => line.orientation === "horizontal").length < 4) {
    throw new Error(`Expected horizontal table lines, got ${JSON.stringify(page.lines)}`);
  }

  const profile = createProductionRunProfile({ profileName: "真实 PDF 烟测", bankName: "烟测银行" });
  const depositSection = profile.sections.find((section) => section.sectionId === "s1");
  if (!depositSection) throw new Error("Missing s1 section.");
  Object.assign(depositSection, {
    enabled: true,
    extractionMode: "grid-lines",
    region: { page: 1, x: 40, y: 100, width: 360, height: 90 },
    outputColumns: ["账户名称", "银行账号", "币种"],
    columnRules: {
      columns: [
        { sourceName: "账户名称", targetName: "账户名称", xStart: 40, xEnd: 150 },
        { sourceName: "银行账号", targetName: "银行账号", xStart: 150, xEnd: 300 },
        { sourceName: "币种", targetName: "币种", xStart: 300, xEnd: 390 }
      ]
    },
    rowRules: {
      headerRows: 1,
      mergeContinuationRows: false,
      rowBoundaries: [],
      rowBoundarySource: "grid-lines"
    }
  });

  const interpretation = interpretProfile(loaded.document, profile);
  const summary = buildProductionExportSummary(profile, interpretation);
  if (!summary.canExport || summary.exportCount !== 1 || summary.rowsToExport !== 2) {
    throw new Error(`Unexpected real PDF export summary: ${JSON.stringify(summary)}`);
  }

  const payloads = buildExcelPayloads(interpretation);
  const saveResult = await saveExcelPayloadsToDirectory(
    outputDir,
    payloads.map((payload) => ({
      fileName: payload.fileName,
      bytes: Array.from(new Uint8Array(payload.arrayBuffer))
    }))
  );
  if (!saveResult.ok || saveResult.count !== 1) {
    throw new Error(saveResult.errorMessage || `Unexpected save result: ${JSON.stringify(saveResult)}`);
  }

  assertSheetRows(path.join(outputDir, saveResult.files[0]), [
    ["账户名称", "银行账号", "币种"],
    ["AccountA", "62220001", "CNY"],
    ["AccountB", "62220002", "USD"]
  ]);

  console.log("Real PDF smoke test passed: text PDF parsed and exported to Excel.");
} finally {
  console.warn = originalWarn;
  if (process.env.KEEP_CONFIRMSTRUCT_SMOKE_OUTPUT !== "1") {
    await fs.rm(outputDir, { recursive: true, force: true });
  } else {
    console.log(`Smoke output kept at ${outputDir}`);
  }
}

function assertNoStandardFontWarning() {
  if (pdfWarnings.length > 0) {
    throw new Error(`PDF.js standard font warning was emitted: ${pdfWarnings.join(" | ")}`);
  }
}

function createSmokePdf() {
  const content = [
    "q",
    "0 0 0 RG",
    "1 w",
    line(40, 100, 400, 100),
    line(40, 130, 400, 130),
    line(40, 160, 400, 160),
    line(40, 190, 400, 190),
    line(40, 100, 40, 190),
    line(150, 100, 150, 190),
    line(300, 100, 300, 190),
    line(400, 100, 400, 190),
    "0 0 0 rg",
    text("Header", 80, 108),
    text("AccountA", 80, 138),
    text("62220001", 180, 138),
    text("CNY", 320, 138),
    text("AccountB", 80, 168),
    text("62220002", 180, 168),
    text("USD", 320, 168),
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

function assertSheetRows(filePath, expectedRows) {
  const workbook = XLSX.readFile(filePath);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: "" });
  const normalizedRows = rows.slice(0, expectedRows.length).map((row) => row.slice(0, expectedRows[0].length));
  if (JSON.stringify(normalizedRows) !== JSON.stringify(expectedRows)) {
    throw new Error(`Unexpected workbook rows for ${path.basename(filePath)}: ${JSON.stringify(normalizedRows)}`);
  }
}
