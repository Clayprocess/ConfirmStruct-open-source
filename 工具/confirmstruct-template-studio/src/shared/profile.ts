import {
  CONFIRMSTRUCT_SECTION_IDS,
  type ConfirmStructSectionId,
  getStandardColumns,
  isConfirmStructSectionId
} from "./confirmstructStandards.js";

export { CONFIRMSTRUCT_SECTION_IDS, getStandardColumns };
export type { ConfirmStructSectionId };

export const EXTRACTION_MODES = [
  "grid-lines",
  "manual-region-table",
  "coordinate-columns",
  "text-block"
] as const;

export type ExtractionMode = (typeof EXTRACTION_MODES)[number];

export interface Region {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ProfileColumnRule {
  sourceName: string;
  targetName: string;
  xStart: number;
  xEnd: number;
}

export interface ProfileSection {
  sectionId: ConfirmStructSectionId;
  enabled: boolean;
  titleAnchors: string[];
  extractionMode: ExtractionMode;
  region: Region;
  columnRules: {
    columns: ProfileColumnRule[];
  };
  rowRules: {
    headerRows: number;
    mergeContinuationRows: boolean;
    rowBoundaries?: number[];
    rowBoundarySource?: "grid-lines" | "manual" | "text-rows";
  };
  emptyRules: {
    hideWhenContainsOnly: string[];
  };
  outputColumns: string[];
  sampleEvidence: Array<{
    pdfName: string;
    page: number;
    region: Partial<Region>;
  }>;
}

export interface TemplateStudioProfile {
  profileId: string;
  profileName: string;
  bankName: string;
  version: 1;
  detectors: {
    firstPageKeywords: string[];
    requiredKeywords: string[];
  };
  pageFilters: {
    headerCutoffYPt: number;
    footerCutoffYPt: number;
    endMarkers: string[];
  };
  sections: ProfileSection[];
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

export function createDefaultProfile(input: { profileName: string; bankName: string }): TemplateStudioProfile {
  const nowId = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `profile-${Date.now().toString(36)}`;

  return {
    profileId: nowId,
    profileName: input.profileName.trim() || "未命名模板",
    bankName: input.bankName.trim() || "未知银行",
    version: 1,
    detectors: {
      firstPageKeywords: [],
      requiredKeywords: []
    },
    pageFilters: {
      headerCutoffYPt: 0,
      footerCutoffYPt: 0,
      endMarkers: []
    },
    sections: CONFIRMSTRUCT_SECTION_IDS.map((sectionId) => ({
      sectionId,
      enabled: false,
      titleAnchors: [],
      extractionMode: sectionId === "s14" ? "text-block" : "coordinate-columns",
      region: { page: 1, x: 0, y: 0, width: 0, height: 0 },
      columnRules: { columns: [] },
      rowRules: {
        headerRows: 1,
        mergeContinuationRows: false,
        rowBoundaries: [],
        rowBoundarySource: "text-rows"
      },
      emptyRules: {
        hideWhenContainsOnly: ["无", "无此事项信息"]
      },
      outputColumns: getStandardColumns(sectionId),
      sampleEvidence: []
    }))
  };
}

export function validateProfile(value: unknown): ValidationResult {
  const errors: string[] = [];
  const profile = value as Partial<TemplateStudioProfile>;

  if (!profile || typeof profile !== "object") {
    return { ok: false, errors: ["profile must be an object"] };
  }
  if (!profile.profileName || typeof profile.profileName !== "string") {
    errors.push("profileName must be a non-empty string");
  }
  if (!profile.bankName || typeof profile.bankName !== "string") {
    errors.push("bankName must be a non-empty string");
  }
  if (profile.version !== 1) {
    errors.push("version must be 1");
  }
  if (!isObject(profile.detectors)) {
    errors.push("detectors must be an object");
  } else {
    validateStringArray(profile.detectors.firstPageKeywords, "detectors.firstPageKeywords", errors);
    validateStringArray(profile.detectors.requiredKeywords, "detectors.requiredKeywords", errors);
  }
  if (!isObject(profile.pageFilters)) {
    errors.push("pageFilters must be an object");
  } else {
    validateFiniteNumber(profile.pageFilters.headerCutoffYPt, "pageFilters.headerCutoffYPt", errors);
    validateFiniteNumber(profile.pageFilters.footerCutoffYPt, "pageFilters.footerCutoffYPt", errors);
    validateStringArray(profile.pageFilters.endMarkers, "pageFilters.endMarkers", errors);
  }
  if (!Array.isArray(profile.sections)) {
    errors.push("sections must be an array");
  } else {
    if (profile.sections.length !== CONFIRMSTRUCT_SECTION_IDS.length) {
      errors.push(`sections must contain exactly ${CONFIRMSTRUCT_SECTION_IDS.length} ConfirmStruct sections`);
    }
    const seenSectionIds = new Set<string>();
    profile.sections.forEach((section, index) => {
      const sectionPath = `sections[${index}]`;
      if (!section || typeof section !== "object") {
        errors.push(`${sectionPath} must be an object`);
        return;
      }
      const sectionId = String((section as Partial<ProfileSection>).sectionId || "");
      if (!isConfirmStructSectionId(sectionId)) {
        errors.push(`${sectionPath}.sectionId must be one of ${CONFIRMSTRUCT_SECTION_IDS.join(", ")}`);
      } else if (seenSectionIds.has(sectionId)) {
        errors.push(`${sectionPath}.sectionId must be unique`);
      } else {
        seenSectionIds.add(sectionId);
      }
      const mode = String((section as Partial<ProfileSection>).extractionMode || "");
      if (!(EXTRACTION_MODES as readonly string[]).includes(mode)) {
        errors.push(`${sectionPath}.extractionMode must be one of ${EXTRACTION_MODES.join(", ")}`);
      }
      const enabled = (section as Partial<ProfileSection>).enabled;
      if (typeof enabled !== "boolean") {
        errors.push(`${sectionPath}.enabled must be boolean`);
      }
      validateStringArray((section as Partial<ProfileSection>).titleAnchors, `${sectionPath}.titleAnchors`, errors);
      validateRegion((section as Partial<ProfileSection>).region, `${sectionPath}.region`, errors);
      validateColumnRules((section as Partial<ProfileSection>).columnRules, `${sectionPath}.columnRules`, errors);
      validateRowRules((section as Partial<ProfileSection>).rowRules, `${sectionPath}.rowRules`, errors);
      validateEmptyRules((section as Partial<ProfileSection>).emptyRules, `${sectionPath}.emptyRules`, errors);
      validateStringArray((section as Partial<ProfileSection>).outputColumns, `${sectionPath}.outputColumns`, errors);
      validateSampleEvidence((section as Partial<ProfileSection>).sampleEvidence, `${sectionPath}.sampleEvidence`, errors);
    });
  }

  return { ok: errors.length === 0, errors };
}

export function normalizeProfile(value: unknown): TemplateStudioProfile {
  const result = validateProfile(value);
  if (!result.ok) {
    throw new Error(result.errors.join("\n"));
  }
  return value as TemplateStudioProfile;
}

function validateRegion(value: unknown, path: string, errors: string[]) {
  if (!isObject(value)) {
    errors.push(`${path} must be an object`);
    return;
  }
  validateFiniteNumber(value.page, `${path}.page`, errors);
  validateFiniteNumber(value.x, `${path}.x`, errors);
  validateFiniteNumber(value.y, `${path}.y`, errors);
  validateFiniteNumber(value.width, `${path}.width`, errors);
  validateFiniteNumber(value.height, `${path}.height`, errors);
}

function validateColumnRules(value: unknown, path: string, errors: string[]) {
  if (!isObject(value)) {
    errors.push(`${path} must be an object`);
    return;
  }
  if (!Array.isArray(value.columns)) {
    errors.push(`${path}.columns must be an array`);
    return;
  }
  value.columns.forEach((column, index) => {
    const columnPath = `${path}.columns[${index}]`;
    if (!isObject(column)) {
      errors.push(`${columnPath} must be an object`);
      return;
    }
    validateString(column.sourceName, `${columnPath}.sourceName`, errors);
    validateString(column.targetName, `${columnPath}.targetName`, errors);
    validateFiniteNumber(column.xStart, `${columnPath}.xStart`, errors);
    validateFiniteNumber(column.xEnd, `${columnPath}.xEnd`, errors);
  });
}

function validateRowRules(value: unknown, path: string, errors: string[]) {
  if (!isObject(value)) {
    errors.push(`${path} must be an object`);
    return;
  }
  validateFiniteNumber(value.headerRows, `${path}.headerRows`, errors);
  if (typeof value.mergeContinuationRows !== "boolean") {
    errors.push(`${path}.mergeContinuationRows must be boolean`);
  }
  if (value.rowBoundaries !== undefined) {
    validateFiniteNumberArray(value.rowBoundaries, `${path}.rowBoundaries`, errors);
  }
  if (
    value.rowBoundarySource !== undefined
    && value.rowBoundarySource !== "grid-lines"
    && value.rowBoundarySource !== "manual"
    && value.rowBoundarySource !== "text-rows"
  ) {
    errors.push(`${path}.rowBoundarySource must be one of grid-lines, manual, text-rows`);
  }
}

function validateEmptyRules(value: unknown, path: string, errors: string[]) {
  if (!isObject(value)) {
    errors.push(`${path} must be an object`);
    return;
  }
  validateStringArray(value.hideWhenContainsOnly, `${path}.hideWhenContainsOnly`, errors);
}

function validateSampleEvidence(value: unknown, path: string, errors: string[]) {
  if (!Array.isArray(value)) {
    errors.push(`${path} must be an array`);
    return;
  }
  value.forEach((item, index) => {
    const itemPath = `${path}[${index}]`;
    if (!isObject(item)) {
      errors.push(`${itemPath} must be an object`);
      return;
    }
    validateString(item.pdfName, `${itemPath}.pdfName`, errors);
    validateFiniteNumber(item.page, `${itemPath}.page`, errors);
    if (!isObject(item.region)) {
      errors.push(`${itemPath}.region must be an object`);
    }
  });
}

function validateString(value: unknown, path: string, errors: string[]) {
  if (typeof value !== "string") {
    errors.push(`${path} must be a string`);
  }
}

function validateStringArray(value: unknown, path: string, errors: string[]) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    errors.push(`${path} must be an array of strings`);
  }
}

function validateFiniteNumber(value: unknown, path: string, errors: string[]) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    errors.push(`${path} must be a finite number`);
  }
}

function validateFiniteNumberArray(value: unknown, path: string, errors: string[]) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "number" || !Number.isFinite(item))) {
    errors.push(`${path} must be an array of finite numbers`);
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
