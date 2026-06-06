import { describe, expect, test } from "vitest";
import { formatStudioDiagnostics } from "../shared/diagnostics";
import type { ProductionExportSummary } from "../shared/productionRun";

describe("studio diagnostics", () => {
  test("formats production support diagnostics without local paths or result data", () => {
    const summary: ProductionExportSummary = {
      pdfName: "sample.pdf",
      bankName: "测试银行",
      documentBlockers: ["缺少必需关键词：函证"],
      totalSections: 16,
      exportCount: 1,
      rowsToExport: 2,
      blockingCount: 1,
      warningCount: 1,
      canExport: false,
      sections: [
        {
          sectionId: "s1",
          label: "银行存款",
          status: "ready",
          statusText: "将导出",
          rowCount: 2,
          columnCount: 3,
          willExport: true,
          blocksExport: false,
          warnings: ["已用 PDF 真实行线自动分行，建议确认行线后再导出"]
        }
      ]
    };

    const text = formatStudioDiagnostics({
      generatedAt: "2026-05-31T04:00:00.000Z",
      runtime: {
        appName: "ConfirmStruct Template Studio",
        appVersion: "0.1.0",
        platform: "darwin",
        arch: "arm64",
        electron: "39.8.10",
        chromium: "142.0.7444.0",
        node: "22.20.0"
      },
      profileName: "当前整理",
      bankName: "测试银行",
      isDirty: true,
      selectedSectionId: "s1",
      currentPage: 1,
      pdf: {
        fileName: "sample.pdf",
        pageCount: 2,
        textItemCount: 42,
        lineCount: 16,
        readinessMessage: "已读取 2 页 PDF，识别到 42 个文字块。"
      },
      exportSummary: summary
    });

    expect(text).toContain("ConfirmStruct Template Studio Diagnostics");
    expect(text).toContain("App: ConfirmStruct Template Studio 0.1.0");
    expect(text).toContain("Runtime: darwin arm64, Electron 39.8.10, Chromium 142.0.7444.0, Node 22.20.0");
    expect(text).toContain("PDF: sample.pdf, pages=2, textItems=42, lines=16");
    expect(text).toContain("Export: canExport=false, exportCount=1, rowsToExport=2, blockers=1, warnings=1");
    expect(text).toContain("Section s1 银行存款: ready, rows=2, columns=3, warnings=1");
    expect(text).not.toContain("/Users/");
    expect(text).not.toContain("AccountA");
    expect(text).not.toContain("62220001");
  });
});
