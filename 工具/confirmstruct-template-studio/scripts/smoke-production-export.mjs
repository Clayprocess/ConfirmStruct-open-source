import fs from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { buildExcelPayloads } from "../dist/shared/excelExporter.js";
import { interpretProfile } from "../dist/shared/profileInterpreter.js";
import { buildProductionExportSummary, createProductionRunProfile } from "../dist/shared/productionRun.js";
import { saveExcelPayloadsToDirectory } from "../dist/main/fileOutput.js";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx");
const outputDir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-production-smoke-"));

try {
  const profile = createProductionRunProfile({ profileName: "生产导出烟测", bankName: "烟测银行" });
  profile.pageFilters.headerCutoffYPt = 60;
  profile.pageFilters.footerCutoffYPt = 60;
  profile.pageFilters.endMarkers = ["以下无正文"];
  const depositSection = profile.sections.find((section) => section.sectionId === "s1");
  const noteSection = profile.sections.find((section) => section.sectionId === "s14");
  if (!depositSection || !noteSection) {
    throw new Error("Missing required ConfirmStruct smoke sections.");
  }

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

  Object.assign(noteSection, {
    enabled: true,
    extractionMode: "text-block",
    region: { page: 1, x: 40, y: 300, width: 360, height: 80 },
    outputColumns: ["内容"],
    columnRules: { columns: [] },
    rowRules: {
      headerRows: 0,
      mergeContinuationRows: false,
      rowBoundaries: [],
      rowBoundarySource: "text-rows"
    }
  });

  const document = {
    fileName: "smoke-unknown-bank.pdf",
    pages: [
      {
        pageNumber: 1,
        width: 600,
        height: 800,
        textItems: [
          { text: "重复页眉", x: 80, y: 20, width: 80, height: 10 },
          { text: "表头", x: 80, y: 108, width: 40, height: 10 },
          { text: "账户A", x: 80, y: 138, width: 48, height: 10 },
          { text: "62220001", x: 180, y: 138, width: 80, height: 10 },
          { text: "CNY", x: 320, y: 138, width: 32, height: 10 },
          { text: "账户B", x: 80, y: 168, width: 48, height: 10 },
          { text: "62220002", x: 180, y: 168, width: 80, height: 10 },
          { text: "USD", x: 320, y: 168, width: 32, height: 10 },
          { text: "补充说明内容", x: 80, y: 320, width: 120, height: 12 },
          { text: "以下无正文", x: 80, y: 340, width: 96, height: 12 },
          { text: "签章脚注", x: 80, y: 360, width: 80, height: 12 },
          { text: "页脚编号", x: 80, y: 760, width: 80, height: 10 }
        ],
        lines: [
          { orientation: "horizontal", x1: 40, y1: 100, x2: 400, y2: 100 },
          { orientation: "horizontal", x1: 40, y1: 130, x2: 400, y2: 130 },
          { orientation: "horizontal", x1: 40, y1: 160, x2: 400, y2: 160 },
          { orientation: "horizontal", x1: 40, y1: 190, x2: 400, y2: 190 }
        ]
      }
    ]
  };

  const interpretation = interpretProfile(document, profile);
  if (interpretation.documentText?.includes("重复页眉") || interpretation.documentText?.includes("签章脚注") || interpretation.documentText?.includes("页脚编号")) {
    throw new Error(`Page filters did not remove header/footer/end-marker text: ${interpretation.documentText}`);
  }
  const summary = buildProductionExportSummary(profile, interpretation);
  if (!summary.canExport || summary.exportCount !== 2 || summary.rowsToExport !== 3) {
    throw new Error(`Unexpected export summary: ${JSON.stringify(summary)}`);
  }

  const payloads = buildExcelPayloads(interpretation);
  if (payloads.length !== 2) {
    throw new Error(`Expected 2 Excel payloads, got ${payloads.length}.`);
  }

  const saveResult = await saveExcelPayloadsToDirectory(
    outputDir,
    payloads.map((payload) => ({
      fileName: payload.fileName,
      bytes: Array.from(new Uint8Array(payload.arrayBuffer))
    }))
  );
  if (!saveResult.ok || saveResult.count !== 2) {
    throw new Error(saveResult.errorMessage || `Unexpected save result: ${JSON.stringify(saveResult)}`);
  }

  const depositFile = saveResult.files.find((fileName) => fileName.startsWith("s1_"));
  const noteFile = saveResult.files.find((fileName) => fileName.startsWith("s14_"));
  if (!depositFile || !noteFile) {
    throw new Error(`Expected s1 and s14 Excel files, got ${saveResult.files.join(", ")}`);
  }

  assertSheetRows(path.join(outputDir, depositFile), [
    ["账户名称", "银行账号", "币种"],
    ["账户A", "62220001", "CNY"],
    ["账户B", "62220002", "USD"]
  ]);
  assertSheetRows(path.join(outputDir, noteFile), [
    ["内容"],
    ["补充说明内容"]
  ]);

  console.log(`Production export smoke test passed: ${saveResult.count} Excel files exported.`);
} finally {
  if (process.env.KEEP_CONFIRMSTRUCT_SMOKE_OUTPUT !== "1") {
    await fs.rm(outputDir, { recursive: true, force: true });
  } else {
    console.log(`Smoke output kept at ${outputDir}`);
  }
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
