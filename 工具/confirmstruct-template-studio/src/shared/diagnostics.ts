import type { ProductionExportSummary } from "./productionRun.js";

export interface RuntimeDiagnostics {
  appName: string;
  appVersion: string;
  platform: string;
  arch: string;
  electron: string;
  chromium: string;
  node: string;
}

export interface StudioDiagnosticsInput {
  generatedAt?: string;
  runtime: RuntimeDiagnostics;
  profileName: string;
  bankName: string;
  isDirty: boolean;
  selectedSectionId: string;
  currentPage: number;
  pdf: {
    fileName: string;
    pageCount: number;
    textItemCount: number;
    lineCount: number;
    readinessMessage: string;
  } | null;
  exportSummary: ProductionExportSummary | null;
}

export function formatStudioDiagnostics(input: StudioDiagnosticsInput): string {
  const lines = [
    "ConfirmStruct Template Studio Diagnostics",
    `Generated At: ${input.generatedAt || new Date().toISOString()}`,
    `App: ${input.runtime.appName} ${input.runtime.appVersion}`,
    `Runtime: ${input.runtime.platform} ${input.runtime.arch}, Electron ${input.runtime.electron}, Chromium ${input.runtime.chromium}, Node ${input.runtime.node}`,
    `Profile: ${input.profileName}, bank=${input.bankName || "未知银行"}, dirty=${input.isDirty}, selectedSection=${input.selectedSectionId}, currentPage=${input.currentPage}`
  ];

  if (input.pdf) {
    lines.push(`PDF: ${input.pdf.fileName}, pages=${input.pdf.pageCount}, textItems=${input.pdf.textItemCount}, lines=${input.pdf.lineCount}`);
    lines.push(`PDF Readiness: ${input.pdf.readinessMessage}`);
  } else {
    lines.push("PDF: not loaded");
  }

  const summary = input.exportSummary;
  if (summary) {
    lines.push(`Export: canExport=${summary.canExport}, exportCount=${summary.exportCount}, rowsToExport=${summary.rowsToExport}, blockers=${summary.blockingCount}, warnings=${summary.warningCount}`);
    if (summary.documentBlockers.length) {
      lines.push(`Document Blockers: ${summary.documentBlockers.join(" | ")}`);
    }
    lines.push("Sections:");
    for (const section of summary.sections) {
      lines.push(`- Section ${section.sectionId} ${section.label}: ${section.status}, rows=${section.rowCount}, columns=${section.columnCount}, warnings=${section.warnings.length}`);
    }
  } else {
    lines.push("Export: not previewed");
  }

  return `${lines.join("\n")}\n`;
}
