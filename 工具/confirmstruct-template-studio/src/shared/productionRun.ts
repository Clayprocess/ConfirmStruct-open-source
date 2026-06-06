import {
  CONFIRMSTRUCT_SECTION_IDS,
  CONFIRMSTRUCT_SECTION_LABELS
} from "./confirmstructStandards.js";
import type { InterpretedSection, InterpretationResult } from "./profileInterpreter.js";
import { createDefaultProfile, type ProfileSection, type TemplateStudioProfile } from "./profile.js";

export type ProductionSectionStatus =
  | "not-configured"
  | "missing-region"
  | "invalid-columns"
  | "ready"
  | "empty"
  | "hidden";

export interface ProductionSectionSummary {
  sectionId: string;
  label: string;
  status: ProductionSectionStatus;
  statusText: string;
  rowCount: number;
  columnCount: number;
  willExport: boolean;
  blocksExport: boolean;
  warnings: string[];
}

export interface ProductionExportSummary {
  pdfName: string;
  bankName: string;
  documentBlockers: string[];
  totalSections: number;
  exportCount: number;
  rowsToExport: number;
  blockingCount: number;
  warningCount: number;
  canExport: boolean;
  sections: ProductionSectionSummary[];
}

export function createProductionRunProfile(input: { profileName?: string; bankName?: string } = {}): TemplateStudioProfile {
  return createDefaultProfile({
    profileName: input.profileName || "当前整理",
    bankName: input.bankName || "未知银行"
  });
}

export function buildProductionExportSummary(
  profile: TemplateStudioProfile,
  interpretation: InterpretationResult | null
): ProductionExportSummary {
  const documentBlockers = buildDocumentBlockers(profile, interpretation);
  const sections = CONFIRMSTRUCT_SECTION_IDS.map((sectionId): ProductionSectionSummary => {
    const profileSection = profile.sections.find((section) => section.sectionId === sectionId);
    const interpretedSection = interpretation?.sections[sectionId];
    const label = CONFIRMSTRUCT_SECTION_LABELS[sectionId];

    if (!profileSection?.enabled) {
      return buildSectionSummary(sectionId, label, "not-configured", 0, 0);
    }
    if (!profileSection.region.width || !profileSection.region.height) {
      return buildSectionSummary(sectionId, label, "missing-region", 0, 0);
    }
    if (!hasValidColumnRules(profileSection)) {
      return buildSectionSummary(sectionId, label, "invalid-columns", 0, profileSection.outputColumns.length);
    }
    if (interpretedSection?.hidden) {
      return buildSectionSummary(sectionId, label, "hidden", 0, interpretedSection.table.columns.length);
    }
    if (!interpretedSection || interpretedSection.table.rows.length === 0) {
      return buildSectionSummary(sectionId, label, "empty", 0, interpretedSection?.table.columns.length || profileSection.outputColumns.length);
    }
    return buildSectionSummary(
      sectionId,
      label,
      "ready",
      interpretedSection.table.rows.length,
      interpretedSection.table.columns.length,
      buildSectionWarnings(profileSection, interpretedSection)
    );
  });

  const exportCount = sections.filter((section) => section.willExport).length;
  const blockingCount = sections.filter((section) => section.blocksExport).length + documentBlockers.length;
  const warningCount = sections.reduce((sum, section) => sum + section.warnings.length, 0);

  return {
    pdfName: interpretation?.pdfName || "",
    bankName: profile.bankName,
    documentBlockers,
    totalSections: sections.length,
    exportCount,
    rowsToExport: sections.reduce((sum, section) => sum + section.rowCount, 0),
    blockingCount,
    warningCount,
    canExport: exportCount > 0 && blockingCount === 0,
    sections
  };
}

function buildDocumentBlockers(
  profile: TemplateStudioProfile,
  interpretation: InterpretationResult | null
): string[] {
  if (!interpretation) return [];
  const blockers: string[] = [];
  const documentText = normalizeLoose(interpretation.documentText || "");
  const firstPageText = normalizeLoose(interpretation.firstPageText || "");
  const missingRequiredKeywords = findMissingKeywords(profile.detectors.requiredKeywords, documentText);
  const missingFirstPageKeywords = findMissingKeywords(profile.detectors.firstPageKeywords, firstPageText);

  if (missingRequiredKeywords.length) {
    blockers.push(`缺少必需关键词：${missingRequiredKeywords.join("、")}`);
  }
  if (missingFirstPageKeywords.length) {
    blockers.push(`首页缺少识别关键词：${missingFirstPageKeywords.join("、")}`);
  }
  return blockers;
}

function findMissingKeywords(keywords: string[], normalizedText: string): string[] {
  return keywords
    .map((keyword) => keyword.trim())
    .filter(Boolean)
    .filter((keyword) => !normalizedText.includes(normalizeLoose(keyword)));
}

function hasValidColumnRules(section: ProfileSection): boolean {
  if (section.extractionMode === "text-block") return true;
  if (!section.columnRules.columns.length) return false;
  const outputColumns = new Set(section.outputColumns);
  let mappedColumnCount = 0;
  for (const column of section.columnRules.columns) {
    const hasValidRange = Number.isFinite(column.xStart)
      && Number.isFinite(column.xEnd)
      && column.xEnd > column.xStart;
    if (!hasValidRange) return false;
    if (!column.targetName) continue;
    if (!outputColumns.has(column.targetName)) return false;
    mappedColumnCount++;
  }
  return mappedColumnCount > 0;
}

function buildSectionSummary(
  sectionId: string,
  label: string,
  status: ProductionSectionStatus,
  rowCount: number,
  columnCount: number,
  warnings: string[] = []
): ProductionSectionSummary {
  return {
    sectionId,
    label,
    status,
    statusText: STATUS_TEXT[status],
    rowCount,
    columnCount,
    willExport: status === "ready",
    blocksExport: status === "missing-region" || status === "invalid-columns",
    warnings
  };
}

function buildSectionWarnings(section: ProfileSection, interpretedSection: InterpretedSection): string[] {
  if (section.extractionMode === "text-block") return [];
  if (section.rowRules.rowBoundaries && section.rowRules.rowBoundaries.length >= 2) return [];
  if (interpretedSection.debug.includes("rows=grid-lines")) {
    return ["已用 PDF 真实行线自动分行，建议确认行线后再导出"];
  }
  return ["未确认行线，当前按文本行分组导出"];
}

const STATUS_TEXT: Record<ProductionSectionStatus, string> = {
  "not-configured": "未配置",
  "missing-region": "缺少区域",
  "invalid-columns": "列映射异常",
  "ready": "将导出",
  "empty": "无结果",
  "hidden": "空值隐藏"
};

function normalizeLoose(value: string): string {
  return String(value || "")
    .replace(/[\s\u3000]/g, "")
    .replace(/[。；;，,、]/g, "")
    .trim();
}
