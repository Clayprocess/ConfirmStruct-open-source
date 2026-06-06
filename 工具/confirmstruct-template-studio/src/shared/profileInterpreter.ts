import { CONFIRMSTRUCT_SECTION_LABELS } from "./confirmstructStandards.js";
import { getStandardColumns, type ConfirmStructSectionId, type ProfileSection, type TemplateStudioProfile } from "./profile.js";
import { detectRowBoundariesFromLines, groupItemsByRowBoundaries } from "./tableGridGeometry.js";
import type { SectionTable, StudioDocument, StudioPage, StudioTextItem } from "./studioDocument.js";

export interface InterpretedSection {
  sectionId: ConfirmStructSectionId;
  label: string;
  enabled: boolean;
  hidden: boolean;
  debug: string[];
  table: SectionTable;
}

export interface InterpretationResult {
  profileId: string;
  profileName: string;
  bankName: string;
  pdfName: string;
  firstPageText?: string;
  documentText?: string;
  sections: Partial<Record<ConfirmStructSectionId, InterpretedSection>>;
}

export function interpretProfile(document: StudioDocument, profile: TemplateStudioProfile): InterpretationResult {
  const sections: Partial<Record<ConfirmStructSectionId, InterpretedSection>> = {};

  for (const section of profile.sections) {
    if (!section.enabled) continue;
    const interpreted = interpretSection(document, profile, section);
    sections[section.sectionId] = interpreted;
  }

  return {
    profileId: profile.profileId,
    profileName: profile.profileName,
    bankName: profile.bankName,
    pdfName: document.fileName,
    firstPageText: buildPageText(document.pages.find((page) => page.pageNumber === 1), profile),
    documentText: document.pages.map((page) => buildPageText(page, profile)).filter(Boolean).join("\n"),
    sections
  };
}

function interpretSection(document: StudioDocument, profile: TemplateStudioProfile, section: ProfileSection): InterpretedSection {
  const debug = [`mode=${section.extractionMode}`];
  const page = document.pages.find((candidate) => candidate.pageNumber === section.region.page);
  if (!page) {
    return buildInterpreted(section, true, debug.concat(`page ${section.region.page} not found`), {
      columns: getOutputColumns(section),
      rows: []
    });
  }

  const items = getItemsInsideRegion(getFilteredPageItems(page, profile), section.region);
  const allText = items.map((item) => item.text).join("").trim();
  if (shouldHideByEmptyRules(allText, section.emptyRules.hideWhenContainsOnly)) {
    return buildInterpreted(section, true, debug.concat("hidden by emptyRules"), {
      columns: getOutputColumns(section),
      rows: []
    });
  }

  if (section.extractionMode === "text-block") {
    return buildInterpreted(section, false, debug, buildTextBlockTable(section, items));
  }

  const rowBoundaries = getRowBoundaries(page, section);
  if (rowBoundaries.length >= 2) debug.push(section.rowRules.rowBoundarySource === "manual" ? "rows=manual" : "rows=grid-lines");
  const table = buildColumnTable(section, items, rowBoundaries);
  return buildInterpreted(section, false, debug, table);
}

function buildInterpreted(section: ProfileSection, hidden: boolean, debug: string[], table: SectionTable): InterpretedSection {
  return {
    sectionId: section.sectionId,
    label: CONFIRMSTRUCT_SECTION_LABELS[section.sectionId],
    enabled: section.enabled,
    hidden,
    debug,
    table
  };
}

function getOutputColumns(section: ProfileSection): string[] {
  return section.outputColumns?.length ? section.outputColumns.slice() : getStandardColumns(section.sectionId);
}

function getItemsInsideRegion(items: StudioTextItem[], region: ProfileSection["region"]): StudioTextItem[] {
  if (!region.width || !region.height) return [];
  const x2 = region.x + region.width;
  const y2 = region.y + region.height;
  return items
    .filter((item) => {
      const xMid = item.x + item.width / 2;
      const yMid = item.y + item.height / 2;
      return xMid >= region.x && xMid <= x2 && yMid >= region.y && yMid <= y2;
    })
    .sort((a, b) => a.y === b.y ? a.x - b.x : a.y - b.y);
}

function shouldHideByEmptyRules(text: string, tokens: string[]): boolean {
  const normalizedText = normalizeLoose(text);
  if (!normalizedText) return true;
  return tokens.some((token) => normalizeLoose(token) === normalizedText);
}

function buildTextBlockTable(section: ProfileSection, items: StudioTextItem[]): SectionTable {
  const text = groupItemsByRows(items).map((row) => row.map((item) => item.text).join("")).join("\n").trim();
  const columns = getOutputColumns(section);
  if (columns.length === 1) return { columns, rows: text ? [[text]] : [] };
  const row = columns.map((_, index) => index === 0 ? text : "");
  return { columns, rows: text ? [row] : [] };
}

function buildColumnTable(section: ProfileSection, items: StudioTextItem[], rowBoundaries: number[] = []): SectionTable {
  const columns = getOutputColumns(section);
  const rules = section.columnRules.columns;
  if (!rules.length) {
    return buildTextBlockTable(section, items);
  }

  const targetIndexes = rules.map((rule) => columns.indexOf(rule.targetName));
  const rowGroups = rowBoundaries.length >= 2
    ? groupItemsByRowBoundaries(items, rowBoundaries, section.rowRules.headerRows)
    : groupItemsByRows(items);
  const rows = rowGroups.map((rowItems) => {
    const row = Array.from({ length: columns.length }, () => "");
    for (let ruleIndex = 0; ruleIndex < rules.length; ruleIndex++) {
      const rule = rules[ruleIndex];
      const targetIndex = targetIndexes[ruleIndex];
      if (targetIndex < 0) continue;
      const value = rowItems
        .filter((item) => {
          const xMid = item.x + item.width / 2;
          return xMid >= rule.xStart && xMid <= rule.xEnd;
        })
        .sort((a, b) => a.x - b.x)
        .map((item) => item.text)
        .join("")
        .trim();
      row[targetIndex] = value;
    }
    return row;
  }).filter((row) => row.some((cell) => cell.trim()));

  return { columns, rows };
}

function getRowBoundaries(page: StudioPage, section: ProfileSection): number[] {
  if (section.rowRules.rowBoundaries && section.rowRules.rowBoundaries.length >= 2) {
    return section.rowRules.rowBoundaries.slice().sort((a, b) => a - b);
  }
  if (section.extractionMode === "text-block") {
    return [];
  }
  return detectRowBoundariesFromLines(page.lines, section.region);
}

function groupItemsByRows(items: StudioTextItem[]): StudioTextItem[][] {
  const rows: StudioTextItem[][] = [];
  const yTolerance = 6;
  for (const item of items.slice().sort((a, b) => a.y === b.y ? a.x - b.x : a.y - b.y)) {
    const row = rows.find((candidate) => Math.abs(candidate[0].y - item.y) <= yTolerance);
    if (row) row.push(item);
    else rows.push([item]);
  }
  return rows.map((row) => row.sort((a, b) => a.x - b.x));
}

function buildPageText(page: StudioPage | undefined, profile: TemplateStudioProfile): string {
  if (!page) return "";
  return groupItemsByRows(getFilteredPageItems(page, profile))
    .map((row) => row.map((item) => item.text).join(""))
    .join("\n")
    .trim();
}

function getFilteredPageItems(page: StudioPage, profile: TemplateStudioProfile): StudioTextItem[] {
  const topCutoff = Math.max(0, profile.pageFilters.headerCutoffYPt || 0);
  const bottomCutoff = Math.max(0, profile.pageFilters.footerCutoffYPt || 0);
  const endMarkers = profile.pageFilters.endMarkers.map((marker) => marker.trim()).filter(Boolean);
  const spatialItems = page.textItems.filter((item) => {
    const yMid = item.y + item.height / 2;
    if (topCutoff > 0 && yMid < topCutoff) return false;
    if (bottomCutoff > 0 && yMid > page.height - bottomCutoff) return false;
    return true;
  });

  if (!endMarkers.length) return spatialItems;

  const rows = groupItemsByRows(spatialItems);
  const markerRowIndex = rows.findIndex((row) => {
    const rowText = normalizeLoose(row.map((item) => item.text).join(""));
    return endMarkers.some((marker) => rowText.includes(normalizeLoose(marker)));
  });
  const keptRows = markerRowIndex >= 0 ? rows.slice(0, markerRowIndex) : rows;
  return keptRows.flat();
}

function normalizeLoose(value: string): string {
  return String(value || "")
    .replace(/[\s\u3000]/g, "")
    .replace(/[。；;，,、]/g, "")
    .trim();
}
