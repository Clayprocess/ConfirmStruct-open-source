import "./styles.css";
import {
  CONFIRMSTRUCT_SECTION_IDS,
  CONFIRMSTRUCT_SECTION_LABELS
} from "../shared/confirmstructStandards";
import { formatStudioDiagnostics, type RuntimeDiagnostics } from "../shared/diagnostics";
import { buildExcelPayloads } from "../shared/excelExporter";
import { interpretProfile, type InterpretationResult } from "../shared/profileInterpreter";
import {
  getStandardColumns,
  type ConfirmStructSectionId,
  type ExtractionMode,
  type ProfileSection,
  type Region,
  type TemplateStudioProfile
} from "../shared/profile";
import { parseProfileContent } from "../shared/profileImport";
import { getPdfLoadErrorMessage, getPdfTextReadiness, type PdfTextReadiness } from "../shared/pdfReadiness";
import { buildProductionExportSummary, createProductionRunProfile, type ProductionExportSummary } from "../shared/productionRun";
import { moveRegion, resizeRegion, type ResizeHandle } from "../shared/regionGeometry";
import type { StudioDocument } from "../shared/studioDocument";
import {
  detectRowBoundariesFromLines,
  fitRowBoundariesToRegion,
  insertRowBoundary,
  insertRowBoundaryAt,
  moveRowBoundary,
  normalizeHeaderRows,
  removeRowBoundary
} from "../shared/tableGridGeometry";
import {
  detectColumnRulesFromLines,
  fitColumnRulesToRegion,
  getColumnBoundaries,
  insertColumnRule,
  insertColumnRuleAt,
  moveColumnBoundary,
  removeColumnRule
} from "../shared/tableSnipGeometry";
import { loadStudioPdf, renderPdfPage, scaleRegionToCanvas, toDocumentRegion } from "./pdfDocument";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("缺少 #app。");

let profile: TemplateStudioProfile = createProductionRunProfile();
let selectedSectionId: ConfirmStructSectionId = "s1";
let studioDocument: StudioDocument | null = null;
let pdfProxy: Awaited<ReturnType<typeof loadStudioPdf>>["pdf"] | null = null;
let currentPage = 1;
let pdfScale = 1.35;
let currentInterpretation: InterpretationResult | null = null;
let currentExportSummary: ProductionExportSummary | null = null;
let currentPdfReadiness: PdfTextReadiness | null = null;
let undoStack: TemplateStudioProfile[] = [];
let redoStack: TemplateStudioProfile[] = [];
let isDirty = false;
let drawStart: { point: Point; beforeProfile: TemplateStudioProfile } | null = null;
let activeColumnBoundary: { index: number; pointerId: number; beforeProfile: TemplateStudioProfile } | null = null;
let selectedColumnBoundaryIndex: number | null = null;
let isColumnInsertMode = false;
let activeRowBoundary: { index: number; pointerId: number; beforeProfile: TemplateStudioProfile } | null = null;
let selectedRowBoundaryIndex: number | null = null;
let isRowInsertMode = false;
let activeRegionDrag: {
  mode: "move" | "resize";
  handle?: ResizeHandle;
  pointerId: number;
  startPoint: Point;
  originalRegion: Region;
  originalColumns: ProfileSection["columnRules"]["columns"];
  originalRows: number[];
  beforeProfile: TemplateStudioProfile;
} | null = null;

interface Point {
  x: number;
  y: number;
}

app.innerHTML = `
  <div class="studio-shell">
    <header class="topbar">
      <div>
        <p class="eyebrow">ConfirmStruct Template Studio</p>
        <h1>通用函证标准化工具</h1>
      </div>
      <div class="topbar-actions">
        <span id="dirtyText" class="dirty-pill">当前整理</span>
        <button id="undoBtn" class="button secondary compact-action" type="button" title="撤销（⌘/Ctrl + Z）" disabled>撤销</button>
        <button id="redoBtn" class="button secondary compact-action" type="button" title="重做（⌘/Ctrl + Shift + Z）" disabled>重做</button>
        <button id="newRunBtn" class="button secondary" type="button">新建整理</button>
        <button id="openPdfBtn" class="button secondary" type="button">打开 PDF</button>
        <input id="pdfInput" type="file" accept="application/pdf" hidden />
        <button id="openProfileBtn" class="button secondary" type="button">套用模板</button>
        <button id="saveProfileBtn" class="button secondary" type="button">另存为模板</button>
        <button id="copyDiagnosticsBtn" class="button secondary" type="button">复制诊断</button>
        <button id="exportExcelBtn" class="button primary" type="button">导出生产文件</button>
      </div>
    </header>

    <main class="workspace">
      <section class="panel pdf-panel">
        <div class="panel-head">
          <div>
            <p class="label">PDF Preview</p>
            <h2 id="pdfTitle">未加载 PDF</h2>
          </div>
          <div class="page-controls">
            <button id="prevPageBtn" class="icon-button" type="button">‹</button>
            <span id="pageText" class="mono">-</span>
            <button id="nextPageBtn" class="icon-button" type="button">›</button>
          </div>
        </div>
        <div id="pdfStage" class="pdf-stage">
          <canvas id="pdfCanvas"></canvas>
          <svg id="overlay" class="overlay"></svg>
          <div id="pdfEmpty" class="pdf-empty">导入 PDF 后，在页面上拖拽框选当前段落区域。</div>
        </div>
      </section>

      <section class="panel sections-panel">
        <div class="panel-head compact">
          <div>
            <p class="label">Sections</p>
            <h2>16 个标准段落</h2>
          </div>
        </div>
        <div id="sectionsNav" class="sections-nav"></div>
      </section>

      <section class="panel config-panel">
        <div class="panel-head">
          <div>
            <p class="label">Current Run</p>
            <h2 id="sectionTitle">整理段落</h2>
          </div>
          <button id="previewBtn" class="button primary" type="button">刷新预览</button>
        </div>
        <div class="form-grid">
          <label>整理名称 <input id="profileNameInput" /></label>
          <label>银行名称 <input id="bankNameInput" /></label>
          <label class="span-2">首页识别关键词 <input id="firstKeywordsInput" placeholder="用顿号或逗号分隔" /></label>
          <label class="span-2">必需关键词 <input id="requiredKeywordsInput" placeholder="用顿号或逗号分隔" /></label>
          <label>页眉裁剪(pt) <input id="headerCutoffInput" type="number" min="0" step="1" /></label>
          <label>页脚裁剪(pt) <input id="footerCutoffInput" type="number" min="0" step="1" /></label>
          <label class="span-2">结束标记 <input id="endMarkersInput" placeholder="如：以下无正文，用顿号或逗号分隔" /></label>
        </div>
        <hr />
        <div id="sectionEditor"></div>
        <div class="preview-head">
          <p class="label">Preview</p>
          <span id="statusText" class="status-pill">等待配置</span>
        </div>
        <div id="previewTable" class="preview-table"></div>
        <div class="export-overview-head">
          <p class="label">Export Overview</p>
          <button id="confirmExportBtn" class="button primary small" type="button" disabled>确认导出</button>
        </div>
        <div id="exportOverview" class="export-overview"></div>
      </section>
    </main>
  </div>
`;

const pdfInput = document.querySelector<HTMLInputElement>("#pdfInput")!;
const sectionsNav = document.querySelector<HTMLDivElement>("#sectionsNav")!;
const sectionEditor = document.querySelector<HTMLDivElement>("#sectionEditor")!;
const previewTable = document.querySelector<HTMLDivElement>("#previewTable")!;
const exportOverview = document.querySelector<HTMLDivElement>("#exportOverview")!;
const statusText = document.querySelector<HTMLSpanElement>("#statusText")!;
const pdfTitle = document.querySelector<HTMLHeadingElement>("#pdfTitle")!;
const pageText = document.querySelector<HTMLSpanElement>("#pageText")!;
const canvas = document.querySelector<HTMLCanvasElement>("#pdfCanvas")!;
const overlay = document.querySelector<SVGSVGElement>("#overlay")!;
const pdfEmpty = document.querySelector<HTMLDivElement>("#pdfEmpty")!;
const dirtyText = document.querySelector<HTMLSpanElement>("#dirtyText")!;
const undoBtn = document.querySelector<HTMLButtonElement>("#undoBtn")!;
const redoBtn = document.querySelector<HTMLButtonElement>("#redoBtn")!;
const openPdfBtn = document.querySelector<HTMLButtonElement>("#openPdfBtn")!;

renderAll();

pdfInput.addEventListener("change", async () => {
  const file = pdfInput.files?.[0];
  if (!file) return;
  await loadPdfFile(file);
});

openPdfBtn.addEventListener("click", () => void openPdf());

async function openPdf() {
  if (!window.studioApi?.openPdfFile) {
    pdfInput.click();
    return;
  }

  setStatus("请选择 PDF...");
  let result: Awaited<ReturnType<NonNullable<typeof window.studioApi>["openPdfFile"]>>;
  try {
    result = await window.studioApi.openPdfFile();
  } catch (error) {
    setStatus(toSingleLineStatus(`PDF 打开失败：${getErrorMessage(error)}`));
    return;
  }
  if (result.canceled) {
    setStatus("已取消打开 PDF");
    return;
  }
  if (!result.ok || !result.data || !result.fileName) {
    setStatus(toSingleLineStatus(result.errorMessage || "PDF 打开失败"));
    return;
  }
  await loadPdfFile(new File([result.data], result.fileName, { type: "application/pdf" }));
}

async function loadPdfFile(file: File) {
  setStatus("正在读取 PDF...");
  try {
    const loaded = await loadStudioPdf(file);
    studioDocument = loaded.document;
    pdfProxy = loaded.pdf;
    currentPdfReadiness = getPdfTextReadiness(studioDocument);
    currentPage = 1;
    clearLineSelections();
    pdfTitle.textContent = file.name;
    pdfEmpty.hidden = true;
    await renderCurrentPage();
    refreshPreview();
    pdfInput.value = "";
  } catch (error) {
    studioDocument = null;
    pdfProxy = null;
    currentPdfReadiness = null;
    currentInterpretation = null;
    currentExportSummary = buildProductionExportSummary(profile, null);
    clearLineSelections();
    pdfInput.value = "";
    pdfTitle.textContent = "未加载 PDF";
    pageText.textContent = "-";
    pdfEmpty.hidden = false;
    canvas.removeAttribute("data-loaded");
    overlay.innerHTML = "";
    renderPreviewTable();
    renderExportOverview();
    setStatus(toSingleLineStatus(getPdfLoadErrorMessage(error)));
  }
}

document.querySelector<HTMLButtonElement>("#prevPageBtn")!.addEventListener("click", async () => {
  if (!studioDocument) return;
  currentPage = Math.max(1, currentPage - 1);
  clearLineSelections();
  await renderCurrentPage();
});

document.querySelector<HTMLButtonElement>("#nextPageBtn")!.addEventListener("click", async () => {
  if (!studioDocument) return;
  currentPage = Math.min(studioDocument.pages.length, currentPage + 1);
  clearLineSelections();
  await renderCurrentPage();
});

document.querySelector<HTMLButtonElement>("#previewBtn")!.addEventListener("click", () => refreshPreview());
document.querySelector<HTMLButtonElement>("#newRunBtn")!.addEventListener("click", () => newProductionRun());
document.querySelector<HTMLButtonElement>("#saveProfileBtn")!.addEventListener("click", () => void saveProfile());
document.querySelector<HTMLButtonElement>("#openProfileBtn")!.addEventListener("click", () => void openProfile());
document.querySelector<HTMLButtonElement>("#copyDiagnosticsBtn")!.addEventListener("click", () => void copyDiagnostics());
document.querySelector<HTMLButtonElement>("#exportExcelBtn")!.addEventListener("click", () => showExportOverview());
document.querySelector<HTMLButtonElement>("#confirmExportBtn")!.addEventListener("click", () => void exportExcel());
undoBtn.addEventListener("click", () => undoProfileChange());
redoBtn.addEventListener("click", () => redoProfileChange());

document.addEventListener("keydown", (event) => {
  const isUndoKey = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z";
  if (!isUndoKey) return;
  event.preventDefault();
  if (event.shiftKey) redoProfileChange();
  else undoProfileChange();
});

window.addEventListener("beforeunload", (event) => {
  if (!isDirty) return;
  event.preventDefault();
  event.returnValue = "";
});
window.addEventListener("resize", () => {
  syncOverlayToCanvas();
  renderOverlay();
});

overlay.addEventListener("pointerdown", (event) => {
  if (!studioDocument) return;
  if (isColumnInsertMode) {
    const point = toDocumentPoint(toOverlayPoint(event));
    const section = getSelectedSection();
    if (section.region.page !== currentPage || !isPointInsideRegion(point, section.region)) {
      setStatus("请在已框选表格区域内点选列线");
      event.preventDefault();
      return;
    }

    const beforeProfile = cloneProfile(profile);
    clearLineSelections();
    const nextColumns = insertColumnRuleAt(
      section.columnRules.columns,
      section.region,
      point.x,
      getMinimumColumnWidth(section)
    );
    if (columnRulesEqual(nextColumns, section.columnRules.columns)) {
      setStatus("列线位置过近，请换一个位置");
      event.preventDefault();
      return;
    }
    section.columnRules.columns = nextColumns;
    recordProfileChange(beforeProfile);
    renderAll();
    refreshPreview();
    setStatus("已按点选位置新增列线");
    event.preventDefault();
    return;
  }

  if (isRowInsertMode) {
    const point = toDocumentPoint(toOverlayPoint(event));
    const section = getSelectedSection();
    if (section.region.page !== currentPage || !isPointInsideRegion(point, section.region)) {
      setStatus("请在已框选表格区域内点选行线");
      event.preventDefault();
      return;
    }

    const beforeProfile = cloneProfile(profile);
    clearLineSelections();
    const nextBoundaries = insertRowBoundaryAt(
      getVisibleRowBoundaries(section),
      section.region,
      point.y,
      getMinimumRowHeight(section)
    );
    if (arraysEqual(nextBoundaries, getVisibleRowBoundaries(section))) {
      setStatus("行线位置过近，请换一个位置");
      event.preventDefault();
      return;
    }
    section.rowRules.rowBoundaries = nextBoundaries;
    section.rowRules.headerRows = normalizeHeaderRows(section.rowRules.headerRows, nextBoundaries);
    section.rowRules.rowBoundarySource = "manual";
    recordProfileChange(beforeProfile);
    renderAll();
    refreshPreview();
    setStatus("已按点选位置新增行线");
    event.preventDefault();
    return;
  }

  const rowBoundaryTarget = (event.target as Element).closest<SVGElement>("[data-row-boundary-index]");
  if (rowBoundaryTarget) {
    const boundaryIndex = Number(rowBoundaryTarget.dataset.rowBoundaryIndex);
    const section = getSelectedSection();
    if (Number.isFinite(boundaryIndex)) {
      const beforeProfile = cloneProfile(profile);
      const rowBoundaries = getVisibleRowBoundaries(section);
      if (rowBoundaries.length >= 3) {
        section.rowRules.rowBoundaries = rowBoundaries;
        section.rowRules.rowBoundarySource = "manual";
        selectedRowBoundaryIndex = boundaryIndex;
        selectedColumnBoundaryIndex = null;
        activeRowBoundary = { index: boundaryIndex, pointerId: event.pointerId, beforeProfile };
        overlay.setPointerCapture(event.pointerId);
        overlay.classList.add("is-resizing-row");
        event.preventDefault();
        return;
      }
    }
  }

  const boundaryTarget = (event.target as Element).closest<SVGElement>("[data-boundary-index]");
  if (boundaryTarget) {
    const boundaryIndex = Number(boundaryTarget.dataset.boundaryIndex);
    if (Number.isFinite(boundaryIndex)) {
      selectedColumnBoundaryIndex = boundaryIndex;
      selectedRowBoundaryIndex = null;
      activeColumnBoundary = { index: boundaryIndex, pointerId: event.pointerId, beforeProfile: cloneProfile(profile) };
      overlay.setPointerCapture(event.pointerId);
      overlay.classList.add("is-resizing-column");
      event.preventDefault();
      return;
    }
  }

  const resizeTarget = (event.target as Element).closest<SVGElement>("[data-resize-handle]");
  if (resizeTarget) {
    const handle = resizeTarget.dataset.resizeHandle as ResizeHandle;
    startRegionDrag(event, "resize", handle);
    return;
  }

  const moveTarget = (event.target as Element).closest<SVGElement>("[data-region-action='move']");
  if (moveTarget) {
    startRegionDrag(event, "move");
    return;
  }

  const point = toOverlayPoint(event);
  clearLineSelections();
  drawStart = { point, beforeProfile: cloneProfile(profile) };
});

overlay.addEventListener("pointermove", (event) => {
  if (activeColumnBoundary) {
    const section = getSelectedSection();
    if (!canEditColumnLines(section)) return;
    const point = toOverlayPoint(event);
    const nextX = point.x / pdfScale;
    section.columnRules.columns = moveColumnBoundary(
      section.columnRules.columns,
      section.region,
      activeColumnBoundary.index,
      nextX,
      getMinimumColumnWidth(section)
    );
    markDirty();
    renderOverlay();
    refreshPreview();
    return;
  }

  if (activeRowBoundary) {
    const section = getSelectedSection();
    const point = toDocumentPoint(toOverlayPoint(event));
    section.rowRules.rowBoundaries = moveRowBoundary(
      section.rowRules.rowBoundaries || [],
      activeRowBoundary.index,
      point.y,
      getMinimumRowHeight(section)
    );
    section.rowRules.rowBoundarySource = "manual";
    markDirty();
    renderOverlay();
    refreshPreview();
    return;
  }

  if (activeRegionDrag) {
    updateActiveRegionDrag(event);
    return;
  }

  if (!drawStart) return;
  const point = toOverlayPoint(event);
  drawOverlayRect(drawStart.point, point, true);
});

overlay.addEventListener("pointerup", (event) => {
  if (activeColumnBoundary) {
    const boundaryIndex = activeColumnBoundary.index;
    if (overlay.hasPointerCapture(event.pointerId)) overlay.releasePointerCapture(event.pointerId);
    recordProfileChange(activeColumnBoundary.beforeProfile);
    activeColumnBoundary = null;
    selectedColumnBoundaryIndex = boundaryIndex;
    selectedRowBoundaryIndex = null;
    overlay.classList.remove("is-resizing-column");
    renderAll();
    refreshPreview();
    setStatus("列线已调整");
    return;
  }

  if (activeRowBoundary) {
    const boundaryIndex = activeRowBoundary.index;
    if (overlay.hasPointerCapture(event.pointerId)) overlay.releasePointerCapture(event.pointerId);
    recordProfileChange(activeRowBoundary.beforeProfile);
    activeRowBoundary = null;
    selectedRowBoundaryIndex = boundaryIndex;
    selectedColumnBoundaryIndex = null;
    overlay.classList.remove("is-resizing-row");
    renderAll();
    refreshPreview();
    setStatus("行线已调整");
    return;
  }

  if (activeRegionDrag) {
    if (overlay.hasPointerCapture(event.pointerId)) overlay.releasePointerCapture(event.pointerId);
    recordProfileChange(activeRegionDrag.beforeProfile);
    activeRegionDrag = null;
    overlay.classList.remove("is-moving-region", "is-resizing-region");
    renderAll();
    refreshPreview();
    return;
  }

  if (!drawStart) return;
  const point = toOverlayPoint(event);
  const rect = normalizeRect(drawStart.point, point);
  const beforeProfile = drawStart.beforeProfile;
  drawStart = null;
  const documentRegion = toDocumentRegion(rect, pdfScale);
  if (documentRegion.width < 4 || documentRegion.height < 4) {
    renderOverlay();
    return;
  }
  const section = getSelectedSection();
  const previousRegion = section.region;
  const previousColumns = section.columnRules.columns.map((column) => ({ ...column }));
  const previousRows = (section.rowRules.rowBoundaries || []).slice();
  clearLineSelections();
  section.enabled = true;
  section.region = { page: currentPage, ...documentRegion };
  if (section.extractionMode === "text-block") {
    section.columnRules.columns = [];
  } else if (previousColumns.length && previousRegion.width) {
    section.columnRules.columns = fitColumnRulesToRegion(previousColumns, previousRegion, section.region);
  } else {
    section.columnRules.columns = buildEvenColumnRules(section.sectionId, section.region.x, section.region.width);
  }
  if (previousRows.length >= 2 && previousRegion.height) {
    section.rowRules.rowBoundaries = fitRowBoundariesToRegion(previousRows, previousRegion, section.region);
    section.rowRules.rowBoundarySource = "manual";
  }
  recordProfileChange(beforeProfile);
  renderAll();
  refreshPreview();
});

overlay.addEventListener("pointercancel", (event) => {
  if (activeColumnBoundary && overlay.hasPointerCapture(event.pointerId)) {
    overlay.releasePointerCapture(event.pointerId);
  }
  if (activeRowBoundary && overlay.hasPointerCapture(event.pointerId)) {
    overlay.releasePointerCapture(event.pointerId);
  }
  if (activeRegionDrag && overlay.hasPointerCapture(event.pointerId)) {
    overlay.releasePointerCapture(event.pointerId);
  }
  if (activeColumnBoundary) profile = activeColumnBoundary.beforeProfile;
  if (activeRowBoundary) profile = activeRowBoundary.beforeProfile;
  if (activeRegionDrag) profile = activeRegionDrag.beforeProfile;
  activeColumnBoundary = null;
  activeRowBoundary = null;
  activeRegionDrag = null;
  clearLineSelections();
  drawStart = null;
  overlay.classList.remove("is-resizing-column", "is-resizing-row", "is-moving-region", "is-resizing-region");
  renderAll();
  refreshPreview();
});

function renderAll() {
  renderProfileInputs();
  renderSectionsNav();
  renderSectionEditor();
  renderOverlay();
  renderExportOverview();
  renderHistoryControls();
}

function renderProfileInputs() {
  const profileNameInput = document.querySelector<HTMLInputElement>("#profileNameInput")!;
  const bankNameInput = document.querySelector<HTMLInputElement>("#bankNameInput")!;
  const firstKeywordsInput = document.querySelector<HTMLInputElement>("#firstKeywordsInput")!;
  const requiredKeywordsInput = document.querySelector<HTMLInputElement>("#requiredKeywordsInput")!;
  const headerCutoffInput = document.querySelector<HTMLInputElement>("#headerCutoffInput")!;
  const footerCutoffInput = document.querySelector<HTMLInputElement>("#footerCutoffInput")!;
  const endMarkersInput = document.querySelector<HTMLInputElement>("#endMarkersInput")!;
  profileNameInput.value = profile.profileName;
  bankNameInput.value = profile.bankName;
  firstKeywordsInput.value = profile.detectors.firstPageKeywords.join("、");
  requiredKeywordsInput.value = profile.detectors.requiredKeywords.join("、");
  headerCutoffInput.value = String(profile.pageFilters.headerCutoffYPt || 0);
  footerCutoffInput.value = String(profile.pageFilters.footerCutoffYPt || 0);
  endMarkersInput.value = profile.pageFilters.endMarkers.join("、");
  bindTrackedInput(profileNameInput, (value) => profile.profileName = value);
  bindTrackedInput(bankNameInput, (value) => profile.bankName = value);
  bindTrackedInput(firstKeywordsInput, (value) => profile.detectors.firstPageKeywords = splitKeywords(value));
  bindTrackedInput(requiredKeywordsInput, (value) => profile.detectors.requiredKeywords = splitKeywords(value));
  bindTrackedInput(headerCutoffInput, (value) => profile.pageFilters.headerCutoffYPt = parseNonNegativeNumber(value), { preview: true });
  bindTrackedInput(footerCutoffInput, (value) => profile.pageFilters.footerCutoffYPt = parseNonNegativeNumber(value), { preview: true });
  bindTrackedInput(endMarkersInput, (value) => profile.pageFilters.endMarkers = splitKeywords(value), { preview: true });
}

function renderSectionsNav() {
  sectionsNav.innerHTML = CONFIRMSTRUCT_SECTION_IDS.map((sectionId) => {
    const section = profile.sections.find((candidate) => candidate.sectionId === sectionId)!;
    const active = sectionId === selectedSectionId ? "is-active" : "";
    const enabled = section.enabled ? "已配置" : "未使用";
    return `
      <button class="section-tab ${active}" data-section="${sectionId}" type="button">
        <span>${CONFIRMSTRUCT_SECTION_LABELS[sectionId]}</span>
        <em>${enabled}</em>
      </button>
    `;
  }).join("");
  sectionsNav.querySelectorAll<HTMLButtonElement>(".section-tab").forEach((button) => {
    button.addEventListener("click", () => {
      selectedSectionId = button.dataset.section as ConfirmStructSectionId;
      isColumnInsertMode = false;
      isRowInsertMode = false;
      clearLineSelections();
      renderAll();
      renderPreviewTable();
    });
  });
}

function renderSectionEditor() {
  const section = getSelectedSection();
  document.querySelector<HTMLHeadingElement>("#sectionTitle")!.textContent = CONFIRMSTRUCT_SECTION_LABELS[selectedSectionId];
  const standardColumns = getStandardColumns(section.sectionId);
  const hasRegion = Boolean(section.region.width && section.region.height);
  const regionText = hasRegion ? `区域：第 ${section.region.page} 页，已框选` : "区域：未框选";
  const rowBoundaries = getVisibleRowBoundaries(section);
  const headerRows = normalizeHeaderRows(section.rowRules.headerRows, rowBoundaries);
  const rowStatus = rowBoundaries.length >= 2 ? `行线：${rowBoundaries.length} 条，${Math.max(0, rowBoundaries.length - 1 - headerRows)} 个数据行区间` : "行线：未识别";
  const canDeleteSelectedColumn = selectedColumnBoundaryIndex !== null
    && selectedColumnBoundaryIndex > 0
    && selectedColumnBoundaryIndex < section.columnRules.columns.length;
  const canDeleteSelectedRow = selectedRowBoundaryIndex !== null
    && selectedRowBoundaryIndex > 0
    && selectedRowBoundaryIndex < rowBoundaries.length - 1;
  const tableEditor = section.extractionMode === "text-block"
    ? `<div class="text-mode-note">整段文本导出不需要列映射。</div>`
    : `
      <div class="table-snip-editor">
        <div class="table-snip-head">
          <div>
            <p class="label">Table Snip</p>
            <strong>PDF 列线</strong>
          </div>
          <div class="snip-actions">
            <button id="addColumnBtn" class="button secondary small" type="button" ${hasRegion ? "" : "disabled"}>新增源列</button>
            <button id="detectColumnsBtn" class="button secondary small" type="button" ${hasRegion ? "" : "disabled"}>识别列线</button>
            <button id="pointColumnLineBtn" class="button secondary small ${isColumnInsertMode ? "is-active" : ""}" type="button" ${hasRegion ? "" : "disabled"}>${isColumnInsertMode ? "点选中" : "点选列线"}</button>
            <button id="deleteSelectedColumnLineBtn" class="button secondary small" type="button" ${canDeleteSelectedColumn ? "" : "disabled"}>删除选中列线</button>
            <button id="detectRowsBtn" class="button secondary small" type="button">识别行线</button>
            <button id="addRowLineBtn" class="button secondary small" type="button" ${hasRegion ? "" : "disabled"}>新增行线</button>
            <button id="pointRowLineBtn" class="button secondary small ${isRowInsertMode ? "is-active" : ""}" type="button" ${hasRegion ? "" : "disabled"}>${isRowInsertMode ? "点选中" : "点选行线"}</button>
            <button id="deleteSelectedRowLineBtn" class="button secondary small" type="button" ${canDeleteSelectedRow ? "" : "disabled"}>删除选中行线</button>
            <button id="removeRowLineBtn" class="button secondary small" type="button" ${rowBoundaries.length > 2 ? "" : "disabled"}>删除末行线</button>
            <button id="evenColumnsBtn" class="button secondary small" type="button">按标准列重置</button>
          </div>
        </div>
        <div class="row-status">${rowStatus}</div>
        <label class="compact-field">表头行数
          <input id="headerRowsInput" type="number" min="0" max="${rowBoundaries.length >= 2 ? Math.max(0, rowBoundaries.length - 2) : 5}" step="1" value="${headerRows}" />
        </label>
        <div class="columns-editor">
          ${section.columnRules.columns.length ? section.columnRules.columns.map((column, index) => `
            <div class="column-row">
              <span class="column-index">${index + 1}</span>
              <input data-col-index="${index}" data-field="sourceName" value="${escapeAttr(column.sourceName)}" title="样本文档里的原始列名" />
              <select data-col-index="${index}" data-field="targetName" title="导出到 ConfirmStruct 的标准列">
                <option value="" ${column.targetName ? "" : "selected"}>不导出</option>
                ${standardColumns.map((target) => `<option value="${escapeAttr(target)}" ${target === column.targetName ? "selected" : ""}>${escapeHtml(target)}</option>`).join("")}
              </select>
              <button class="icon-button remove-column-btn" data-delete-column-index="${index}" type="button" title="删除源列" ${section.columnRules.columns.length <= 1 ? "disabled" : ""}>×</button>
            </div>
          `).join("") : `<div class="empty-column-state">框选表格区域后自动生成列线。</div>`}
        </div>
      </div>
    `;
  sectionEditor.innerHTML = `
    <div class="section-form">
      <label class="check-row">
        <input id="sectionEnabledInput" type="checkbox" ${section.enabled ? "checked" : ""} />
        启用本段落
      </label>
      <label>抽取方式
        <select id="extractionModeInput">
          ${renderModeOption("coordinate-columns", section.extractionMode, "固定坐标列")}
          ${renderModeOption("manual-region-table", section.extractionMode, "手动表格区域")}
          ${renderModeOption("grid-lines", section.extractionMode, "真实表格线")}
          ${renderModeOption("text-block", section.extractionMode, "整段文本导出")}
        </select>
      </label>
      <label>标题关键词 <input id="titleAnchorsInput" value="${escapeAttr(section.titleAnchors.join("、"))}" /></label>
      <div class="region-box">
        <span>${regionText}</span>
      </div>
      ${tableEditor}
    </div>
  `;
  sectionEditor.querySelector<HTMLInputElement>("#sectionEnabledInput")!.addEventListener("change", (event) => {
    commitProfileChange(() => {
      section.enabled = (event.target as HTMLInputElement).checked;
    }, { render: true, preview: true });
  });
  sectionEditor.querySelector<HTMLSelectElement>("#extractionModeInput")!.addEventListener("change", (event) => {
    commitProfileChange(() => {
      section.extractionMode = (event.target as HTMLSelectElement).value as ExtractionMode;
      if (section.extractionMode !== "text-block" && !section.columnRules.columns.length && section.region.width) {
        section.columnRules.columns = buildEvenColumnRules(section.sectionId, section.region.x, section.region.width);
      }
      if (section.extractionMode === "text-block") {
        section.columnRules.columns = [];
      }
    }, { render: true, preview: true });
  });
  bindTrackedInput(sectionEditor.querySelector<HTMLInputElement>("#titleAnchorsInput")!, (value) => {
    section.titleAnchors = splitKeywords(value);
  });
  sectionEditor.querySelector<HTMLButtonElement>("#evenColumnsBtn")?.addEventListener("click", () => {
    commitProfileChange(() => {
      clearLineSelections();
      section.columnRules.columns = buildEvenColumnRules(section.sectionId, section.region.x, section.region.width || 480);
    }, { render: true, preview: true });
  });
  sectionEditor.querySelector<HTMLButtonElement>("#addColumnBtn")?.addEventListener("click", () => {
    if (!section.region.width) {
      setStatus("请先框选表格区域");
      return;
    }
    commitProfileChange(() => {
      clearLineSelections();
      section.columnRules.columns = insertColumnRule(section.columnRules.columns, section.region, getMinimumColumnWidth(section));
    }, { render: true, preview: true });
    setStatus("已新增源列");
  });
  sectionEditor.querySelector<HTMLButtonElement>("#detectColumnsBtn")?.addEventListener("click", () => {
    const detectedColumns = getDetectedColumnRules(section);
    if (detectedColumns.length < 1) {
      setStatus("当前区域未识别到真实列线");
      return;
    }
    commitProfileChange(() => {
      clearLineSelections();
      section.columnRules.columns = detectedColumns;
    }, { render: true, preview: true });
    setStatus(`已识别 ${detectedColumns.length + 1} 条列线，生成 ${detectedColumns.length} 个源列`);
  });
  sectionEditor.querySelector<HTMLButtonElement>("#pointColumnLineBtn")?.addEventListener("click", () => {
    if (!section.region.width || !section.region.height) {
      setStatus("请先框选表格区域");
      return;
    }
    isColumnInsertMode = !isColumnInsertMode;
    if (isColumnInsertMode) isRowInsertMode = false;
    clearLineSelections();
    renderAll();
    setStatus(isColumnInsertMode ? "请在 PDF 表格区域点选列线位置" : "已退出点选列线");
  });
  sectionEditor.querySelector<HTMLButtonElement>("#deleteSelectedColumnLineBtn")?.addEventListener("click", () => {
    const boundaryIndex = selectedColumnBoundaryIndex;
    if (boundaryIndex === null || boundaryIndex <= 0 || boundaryIndex >= section.columnRules.columns.length) {
      setStatus("请先在 PDF 上点选内部列线");
      return;
    }
    commitProfileChange(() => {
      section.columnRules.columns = removeColumnRule(section.columnRules.columns, section.region, boundaryIndex);
      selectedColumnBoundaryIndex = null;
    }, { render: true, preview: true });
    setStatus("已删除选中列线");
  });
  sectionEditor.querySelector<HTMLButtonElement>("#detectRowsBtn")?.addEventListener("click", () => {
    const rowBoundaries = getDetectedRowBoundaries(section);
    commitProfileChange(() => {
      clearLineSelections();
      section.rowRules.rowBoundaries = rowBoundaries;
      section.rowRules.headerRows = normalizeHeaderRows(section.rowRules.headerRows, rowBoundaries);
      section.rowRules.rowBoundarySource = rowBoundaries.length >= 2 ? "grid-lines" : "text-rows";
    }, { render: true, preview: true });
    setStatus(rowBoundaries.length >= 2 ? `已识别 ${rowBoundaries.length} 条行线` : "当前区域未识别到真实行线");
  });
  sectionEditor.querySelector<HTMLButtonElement>("#addRowLineBtn")?.addEventListener("click", () => {
    if (!section.region.width || !section.region.height) {
      setStatus("请先框选表格区域");
      return;
    }
    commitProfileChange(() => {
      clearLineSelections();
      section.rowRules.rowBoundaries = insertRowBoundary(
        getVisibleRowBoundaries(section),
        section.region,
        getMinimumRowHeight(section)
      );
      section.rowRules.headerRows = normalizeHeaderRows(section.rowRules.headerRows, section.rowRules.rowBoundaries);
      section.rowRules.rowBoundarySource = "manual";
    }, { render: true, preview: true });
    setStatus("已新增行线，可在 PDF 上拖动确认");
  });
  sectionEditor.querySelector<HTMLButtonElement>("#pointRowLineBtn")?.addEventListener("click", () => {
    if (!section.region.width || !section.region.height) {
      setStatus("请先框选表格区域");
      return;
    }
    isRowInsertMode = !isRowInsertMode;
    if (isRowInsertMode) isColumnInsertMode = false;
    clearLineSelections();
    renderAll();
    setStatus(isRowInsertMode ? "请在 PDF 表格区域点选行线位置" : "已退出点选行线");
  });
  sectionEditor.querySelector<HTMLButtonElement>("#deleteSelectedRowLineBtn")?.addEventListener("click", () => {
    const boundaryIndex = selectedRowBoundaryIndex;
    const rowBoundaries = getVisibleRowBoundaries(section);
    if (boundaryIndex === null || boundaryIndex <= 0 || boundaryIndex >= rowBoundaries.length - 1) {
      setStatus("请先在 PDF 上点选内部行线");
      return;
    }
    commitProfileChange(() => {
      section.rowRules.rowBoundaries = removeRowBoundary(rowBoundaries, boundaryIndex);
      section.rowRules.headerRows = normalizeHeaderRows(section.rowRules.headerRows, section.rowRules.rowBoundaries);
      section.rowRules.rowBoundarySource = "manual";
      selectedRowBoundaryIndex = null;
    }, { render: true, preview: true });
    setStatus("已删除选中行线");
  });
  sectionEditor.querySelector<HTMLButtonElement>("#removeRowLineBtn")?.addEventListener("click", () => {
    const rowBoundaries = getVisibleRowBoundaries(section);
    if (rowBoundaries.length <= 2) {
      setStatus("没有可删除的内部行线");
      return;
    }
    commitProfileChange(() => {
      clearLineSelections();
      section.rowRules.rowBoundaries = removeRowBoundary(rowBoundaries, rowBoundaries.length - 2);
      section.rowRules.headerRows = normalizeHeaderRows(section.rowRules.headerRows, section.rowRules.rowBoundaries);
      section.rowRules.rowBoundarySource = "manual";
    }, { render: true, preview: true });
    setStatus("已删除末行线");
  });
  sectionEditor.querySelector<HTMLInputElement>("#headerRowsInput")?.addEventListener("change", (event) => {
    const nextValue = Number((event.target as HTMLInputElement).value);
    commitProfileChange(() => {
      section.rowRules.headerRows = normalizeHeaderRows(nextValue, getVisibleRowBoundaries(section));
    }, { render: true, preview: true });
  });
  sectionEditor.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-col-index]").forEach((input) => {
    if (input instanceof HTMLInputElement) {
      bindTrackedInput(input, (value) => {
        const index = Number(input.dataset.colIndex);
        const rule = section.columnRules.columns[index];
        if (!rule) return;
        rule.sourceName = value;
      }, { renderOverlay: true, preview: true });
      return;
    }
    input.addEventListener("change", () => {
      const index = Number(input.dataset.colIndex);
      const rule = section.columnRules.columns[index];
      if (!rule) return;
      commitProfileChange(() => {
        rule.targetName = input.value;
      }, { render: true, preview: true });
    });
  });
  sectionEditor.querySelectorAll<HTMLButtonElement>("[data-delete-column-index]").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.deleteColumnIndex);
      commitProfileChange(() => {
        clearLineSelections();
        section.columnRules.columns = removeColumnRule(section.columnRules.columns, section.region, index);
      }, { render: true, preview: true });
      setStatus("已删除源列");
    });
  });
}

async function renderCurrentPage() {
  if (!pdfProxy || !studioDocument) return;
  const pageSize = await renderPdfPage(pdfProxy, currentPage, canvas, pdfScale);
  overlay.setAttribute("width", String(pageSize.width));
  overlay.setAttribute("height", String(pageSize.height));
  overlay.setAttribute("viewBox", `0 0 ${pageSize.width} ${pageSize.height}`);
  syncOverlayToCanvas();
  pageText.textContent = `${currentPage} / ${studioDocument.pages.length}`;
  renderOverlay();
}

function syncOverlayToCanvas() {
  if (canvas.dataset.loaded !== "true") return;
  overlay.style.width = `${canvas.width}px`;
  overlay.style.height = `${canvas.height}px`;
  overlay.style.left = `${canvas.offsetLeft}px`;
  overlay.style.top = `${canvas.offsetTop}px`;
}

function renderOverlay() {
  const section = getSelectedSection();
  if (!studioDocument || section.region.page !== currentPage || !section.region.width || !section.region.height) {
    overlay.innerHTML = "";
    return;
  }
  const rect = scaleRegionToCanvas(section.region, pdfScale);
  const tableSnipSvg = canEditColumnLines(section) ? renderColumnLines(section, rect) : "";
  const rowSnipSvg = canEditRowLines(section) ? renderRowLines(section, rect) : "";
  overlay.innerHTML = `
    <rect class="selection-rect" data-region-action="move" x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${rect.height}" />
    ${tableSnipSvg}
    ${rowSnipSvg}
    ${renderRegionHandles(rect)}
  `;
}

function drawOverlayRect(start: { x: number; y: number }, end: { x: number; y: number }, transient: boolean) {
  const rect = normalizeRect(start, end);
  overlay.innerHTML = `<rect class="${transient ? "selection-rect is-transient" : "selection-rect"}" x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${rect.height}" />`;
}

function refreshPreview() {
  if (!studioDocument) {
    setStatus("等待 PDF");
    currentInterpretation = null;
    currentExportSummary = buildProductionExportSummary(profile, null);
    renderPreviewTable();
    renderExportOverview();
    return;
  }
  currentInterpretation = interpretProfile(studioDocument, profile);
  currentExportSummary = buildProductionExportSummary(profile, currentInterpretation);
  setStatus(currentPdfReadiness?.supported === false ? currentPdfReadiness.message : "预览已刷新");
  renderSectionsNav();
  renderPreviewTable();
  renderExportOverview();
}

function renderPreviewTable() {
  const section = currentInterpretation?.sections[selectedSectionId];
  if (!section || section.hidden || !section.table.rows.length) {
    previewTable.innerHTML = `<div class="empty-preview">当前段落暂无可预览结果。</div>`;
    return;
  }
  previewTable.innerHTML = `
    <table>
      <thead><tr>${section.table.columns.map((column) => `<th>${escapeHtml(column)}</th>`).join("")}</tr></thead>
      <tbody>
        ${section.table.rows.slice(0, 20).map((row) => `<tr>${section.table.columns.map((_, index) => `<td>${escapeHtml(row[index] || "")}</td>`).join("")}</tr>`).join("")}
      </tbody>
    </table>
  `;
}

async function saveProfile() {
  const content = JSON.stringify(profile, null, 2);
  if (window.studioApi) {
    let result: Awaited<ReturnType<NonNullable<typeof window.studioApi>["saveProfile"]>>;
    try {
      result = await window.studioApi.saveProfile(content, `${profile.bankName}.confirmstruct-profile.json`);
    } catch (error) {
      setStatus(toSingleLineStatus(`模板保存失败：${getErrorMessage(error)}`));
      return;
    }
    if (result.canceled) {
      setStatus("已取消保存");
    } else if (!result.ok) {
      setStatus(toSingleLineStatus(result.errorMessage || "模板保存失败"));
    } else {
      isDirty = false;
      renderHistoryControls();
      setStatus("已另存为模板");
    }
    return;
  }
  downloadBlob(new Blob([content], { type: "application/json" }), `${profile.bankName}.confirmstruct-profile.json`);
  isDirty = false;
  renderHistoryControls();
  setStatus("模板已下载");
}

async function openProfile() {
  if (isDirty && !window.confirm("当前整理有未保存更改，确定要套用模板并覆盖当前整理状态吗？")) {
    return;
  }
  if (window.studioApi) {
    let result: Awaited<ReturnType<NonNullable<typeof window.studioApi>["openProfile"]>>;
    try {
      result = await window.studioApi.openProfile();
    } catch (error) {
      setStatus(toSingleLineStatus(`模板读取失败：${getErrorMessage(error)}`));
      return;
    }
    if (result.canceled) return;
    if (!result.ok || !result.content) {
      setStatus(toSingleLineStatus(result.errorMessage || "模板读取失败"));
      return;
    }
    const parsed = parseProfileContent(result.content);
    if (!parsed.ok) {
      setStatus(toSingleLineStatus(parsed.message));
      return;
    }
    profile = parsed.profile;
  } else {
    alert("浏览器预览模式请直接拖入 JSON 文件导入。");
  }
  selectedSectionId = "s1";
  clearLineSelections();
  resetHistoryState();
  renderAll();
  refreshPreview();
}

function newProductionRun() {
  if (isDirty && !window.confirm("当前整理有未保存更改，确定要新建整理并清空当前 PDF 和段落配置吗？")) {
    return;
  }
  profile = createProductionRunProfile();
  selectedSectionId = "s1";
  studioDocument = null;
  pdfProxy = null;
  currentPdfReadiness = null;
  currentPage = 1;
  currentInterpretation = null;
  currentExportSummary = null;
  clearLineSelections();
  pdfInput.value = "";
  pdfTitle.textContent = "未加载 PDF";
  pageText.textContent = "-";
  pdfEmpty.hidden = false;
  canvas.removeAttribute("data-loaded");
  canvas.removeAttribute("width");
  canvas.removeAttribute("height");
  canvas.width = 0;
  canvas.height = 0;
  overlay.innerHTML = "";
  overlay.removeAttribute("width");
  overlay.removeAttribute("height");
  overlay.removeAttribute("viewBox");
  overlay.removeAttribute("style");
  resetHistoryState();
  renderAll();
  setStatus("已新建整理");
}

function showExportOverview() {
  if (!studioDocument) {
    setStatus("请先打开 PDF");
    return;
  }
  refreshPreview();
  exportOverview.scrollIntoView({ block: "nearest" });
  if (currentExportSummary?.blockingCount) {
    setStatus(`存在 ${currentExportSummary.blockingCount} 个阻断项，处理后再导出`);
    return;
  }
  if (!currentExportSummary?.exportCount) {
    setStatus("没有可导出的段落");
    return;
  }
  setStatus(`总览已更新，将导出 ${currentExportSummary.exportCount} 个段落文件`);
}

async function exportExcel() {
  if (studioDocument) refreshPreview();
  if (!currentInterpretation) {
    setStatus("请先加载 PDF 并刷新预览");
    return;
  }
  if (currentExportSummary?.blockingCount) {
    setStatus(`存在 ${currentExportSummary.blockingCount} 个阻断项，已暂停导出`);
    return;
  }
  const payloads = buildExcelPayloads(currentInterpretation);
  if (!payloads.length) {
    setStatus("没有可导出的段落");
    return;
  }
  if (window.studioApi) {
    let result: Awaited<ReturnType<NonNullable<typeof window.studioApi>["saveExcelPayloads"]>>;
    try {
      result = await window.studioApi.saveExcelPayloads(payloads.map((payload) => ({
        fileName: payload.fileName,
        bytes: Array.from(new Uint8Array(payload.arrayBuffer))
      })));
    } catch (error) {
      setStatus(toSingleLineStatus(`Excel 导出失败：${getErrorMessage(error)}`));
      return;
    }
    if (result.canceled) {
      setStatus("已取消导出");
    } else if (!result.ok) {
      setStatus(toSingleLineStatus(result.errorMessage || "Excel 导出失败"));
    } else if (result.renamedCount) {
      setStatus(`已导出 ${result.count} 个 Excel，${result.renamedCount} 个重名文件已自动编号`);
    } else {
      setStatus(`已导出 ${result.count} 个 Excel`);
    }
    return;
  }
  for (const payload of payloads) {
    downloadBlob(new Blob([payload.arrayBuffer]), payload.fileName);
  }
  setStatus(`已下载 ${payloads.length} 个 Excel`);
}

async function copyDiagnostics() {
  const runtime = await getRuntimeDiagnostics();
  const text = formatStudioDiagnostics({
    runtime,
    profileName: profile.profileName,
    bankName: profile.bankName,
    isDirty,
    selectedSectionId,
    currentPage,
    pdf: buildPdfDiagnosticState(),
    exportSummary: currentExportSummary || buildProductionExportSummary(profile, currentInterpretation)
  });
  try {
    if (window.studioApi?.copyDiagnosticsText) {
      const result = await window.studioApi.copyDiagnosticsText(text);
      if (!result.ok) {
        setStatus(toSingleLineStatus(result.errorMessage || "诊断信息复制失败"));
        return;
      }
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      downloadBlob(new Blob([text], { type: "text/plain" }), "confirmstruct-template-studio-diagnostics.txt");
      setStatus("诊断信息已下载");
      return;
    }
    setStatus("诊断信息已复制");
  } catch (error) {
    setStatus(toSingleLineStatus(`诊断信息复制失败：${getErrorMessage(error)}`));
  }
}

async function getRuntimeDiagnostics(): Promise<RuntimeDiagnostics> {
  if (window.studioApi?.getRuntimeDiagnostics) {
    return window.studioApi.getRuntimeDiagnostics();
  }
  return {
    appName: "ConfirmStruct Template Studio",
    appVersion: "browser-preview",
    platform: navigator.platform || "browser",
    arch: "browser",
    electron: "n/a",
    chromium: "n/a",
    node: "n/a"
  };
}

function buildPdfDiagnosticState() {
  if (!studioDocument) return null;
  return {
    fileName: studioDocument.fileName,
    pageCount: studioDocument.pages.length,
    textItemCount: studioDocument.pages.reduce((sum, page) => sum + page.textItems.length, 0),
    lineCount: studioDocument.pages.reduce((sum, page) => sum + page.lines.length, 0),
    readinessMessage: currentPdfReadiness?.message || "未刷新文本型 PDF 状态"
  };
}

function renderExportOverview() {
  currentExportSummary = buildProductionExportSummary(profile, currentInterpretation);
  const summary = currentExportSummary;
  const confirmExportBtn = document.querySelector<HTMLButtonElement>("#confirmExportBtn")!;
  confirmExportBtn.disabled = !studioDocument || !summary.canExport;
  const subText = studioDocument && summary.blockingCount
    ? `${summary.blockingCount} 个阻断项需要处理`
    : studioDocument
    ? `${summary.exportCount} 个段落将导出，合计 ${summary.rowsToExport} 行${summary.warningCount ? `，${summary.warningCount} 个提示` : ""}`
    : "打开 PDF 后生成导出总览";
  exportOverview.innerHTML = `
    <div class="export-summary-card">
      <strong>${escapeHtml(subText)}</strong>
      <span>${escapeHtml(summary.bankName || "未知银行")}${summary.pdfName ? ` · ${escapeHtml(summary.pdfName)}` : ""}</span>
    </div>
    ${summary.documentBlockers.length ? `
      <div class="export-document-blockers">
        ${summary.documentBlockers.map((blocker) => `<div>${escapeHtml(blocker)}</div>`).join("")}
      </div>
    ` : ""}
    <div class="export-section-list">
      ${summary.sections.map((section) => `
        <div class="export-section-item">
          <div class="export-section-row is-${section.status}">
            <span>${escapeHtml(section.label)}</span>
            <em>${escapeHtml(section.statusText)}</em>
            <strong>${section.blocksExport ? "处理" : section.willExport ? `${section.rowCount} 行` : "-"}</strong>
          </div>
          ${section.warnings.length ? `
            <div class="export-section-warning">
              ${section.warnings.map((warning) => `<span>${escapeHtml(warning)}</span>`).join("")}
            </div>
          ` : ""}
        </div>
      `).join("")}
    </div>
  `;
}

function buildEvenColumnRules(sectionId: ConfirmStructSectionId, x: number, width: number) {
  const columns = getStandardColumns(sectionId);
  const step = width / columns.length;
  return columns.map((column, index) => ({
    sourceName: column,
    targetName: column,
    xStart: x + index * step,
    xEnd: x + (index + 1) * step
  }));
}

function getSelectedSection() {
  return profile.sections.find((section) => section.sectionId === selectedSectionId)!;
}

function startRegionDrag(event: PointerEvent, mode: "move" | "resize", handle?: ResizeHandle) {
  const section = getSelectedSection();
  if (!section.region.width || !section.region.height || section.region.page !== currentPage) return;
  const point = toDocumentPoint(toOverlayPoint(event));
  clearLineSelections();
  activeRegionDrag = {
    mode,
    handle,
    pointerId: event.pointerId,
    startPoint: point,
    originalRegion: { ...section.region },
    originalColumns: section.columnRules.columns.map((column) => ({ ...column })),
    originalRows: (section.rowRules.rowBoundaries || []).slice(),
    beforeProfile: cloneProfile(profile)
  };
  overlay.setPointerCapture(event.pointerId);
  overlay.classList.add(mode === "move" ? "is-moving-region" : "is-resizing-region");
  event.preventDefault();
}

function updateActiveRegionDrag(event: PointerEvent) {
  if (!activeRegionDrag) return;
  const pageSize = getCurrentPageSize();
  if (!pageSize) return;
  const section = getSelectedSection();
  const point = toDocumentPoint(toOverlayPoint(event));
  const nextRegion = activeRegionDrag.mode === "move"
    ? moveRegion(activeRegionDrag.originalRegion, {
      x: point.x - activeRegionDrag.startPoint.x,
      y: point.y - activeRegionDrag.startPoint.y
    }, pageSize)
    : resizeRegion(activeRegionDrag.originalRegion, activeRegionDrag.handle!, point, pageSize, getMinimumRegionSize());

  section.region = nextRegion;
  if (section.extractionMode !== "text-block" && activeRegionDrag.originalColumns.length) {
    section.columnRules.columns = fitColumnRulesToRegion(
      activeRegionDrag.originalColumns,
      activeRegionDrag.originalRegion,
      nextRegion
    );
  }
  if (activeRegionDrag.originalRows.length >= 2) {
    section.rowRules.rowBoundaries = fitRowBoundariesToRegion(
      activeRegionDrag.originalRows,
      activeRegionDrag.originalRegion,
      nextRegion
    );
    section.rowRules.rowBoundarySource = "manual";
  }
  markDirty();
  renderOverlay();
  refreshPreview();
}

function canEditColumnLines(section: ProfileSection) {
  return section.extractionMode !== "text-block"
    && section.region.width > 0
    && section.region.height > 0
    && section.columnRules.columns.length > 0;
}

function canEditRowLines(section: ProfileSection) {
  return section.extractionMode !== "text-block"
    && section.region.width > 0
    && section.region.height > 0
    && getVisibleRowBoundaries(section).length >= 2;
}

function getVisibleRowBoundaries(section: ProfileSection) {
  if (section.rowRules.rowBoundaries && section.rowRules.rowBoundaries.length >= 2) {
    return section.rowRules.rowBoundaries.slice().sort((a, b) => a - b);
  }
  return getDetectedRowBoundaries(section);
}

function getDetectedRowBoundaries(section: ProfileSection) {
  if (!studioDocument || !section.region.width || !section.region.height) return [];
  const page = studioDocument.pages.find((candidate) => candidate.pageNumber === section.region.page);
  if (!page) return [];
  return detectRowBoundariesFromLines(page.lines, section.region);
}

function getDetectedColumnRules(section: ProfileSection) {
  if (!studioDocument || !section.region.width || !section.region.height) return [];
  const page = studioDocument.pages.find((candidate) => candidate.pageNumber === section.region.page);
  if (!page) return [];
  return detectColumnRulesFromLines(page.lines, section.region, getStandardColumns(section.sectionId), getMinimumColumnWidth(section));
}

function renderColumnLines(section: ProfileSection, rect: { x: number; y: number; width: number; height: number }) {
  const boundaries = getColumnBoundaries(section.columnRules.columns, section.region);
  const labelY = rect.y + 16;
  const lines = section.columnRules.columns.map((column, index) => {
    const x = boundaries[index] * pdfScale;
    const nextX = boundaries[index + 1] * pdfScale;
    const width = Math.max(0, nextX - x);
    const label = column.targetName || column.sourceName || `列 ${index + 1}`;
    return `
      <rect class="column-band ${index % 2 ? "is-alt" : ""}" x="${x}" y="${rect.y}" width="${width}" height="${rect.height}" />
      ${width > 36 ? `<text class="column-label" x="${x + 8}" y="${labelY}">${escapeHtml(truncateLabel(label, width))}</text>` : ""}
    `;
  }).join("");
  const handles = boundaries.slice(1, -1).map((boundary, index) => {
    const boundaryIndex = index + 1;
    const x = boundary * pdfScale;
    const active = activeColumnBoundary?.index === boundaryIndex || selectedColumnBoundaryIndex === boundaryIndex ? " is-active" : "";
    return `
      <line class="column-boundary-hit" data-boundary-index="${boundaryIndex}" x1="${x}" y1="${rect.y}" x2="${x}" y2="${rect.y + rect.height}" />
      <line class="column-boundary-line${active}" x1="${x}" y1="${rect.y}" x2="${x}" y2="${rect.y + rect.height}" />
      <circle class="column-boundary-handle${active}" data-boundary-index="${boundaryIndex}" cx="${x}" cy="${rect.y + 18}" r="6">
        <title>拖动列线，点选后可删除</title>
      </circle>
    `;
  }).join("");
  return `${lines}${handles}`;
}

function renderRowLines(section: ProfileSection, rect: { x: number; y: number; width: number; height: number }) {
  const boundaries = getVisibleRowBoundaries(section);
  const sourceClass = section.rowRules.rowBoundarySource === "manual" ? " is-manual" : "";
  return boundaries.slice(1, -1).map((boundary, index) => {
    const boundaryIndex = index + 1;
    const y = boundary * pdfScale;
    const active = activeRowBoundary?.index === boundaryIndex || selectedRowBoundaryIndex === boundaryIndex ? " is-active" : "";
    return `
      <line class="row-boundary-hit" data-row-boundary-index="${boundaryIndex}" x1="${rect.x}" y1="${y}" x2="${rect.x + rect.width}" y2="${y}" />
      <line class="row-boundary-line${active}${sourceClass}" x1="${rect.x}" y1="${y}" x2="${rect.x + rect.width}" y2="${y}" />
      <circle class="row-boundary-handle${active}" data-row-boundary-index="${boundaryIndex}" cx="${rect.x + 18}" cy="${y}" r="5">
        <title>拖动行线，点选后可删除</title>
      </circle>
    `;
  }).join("");
}

function renderRegionHandles(rect: { x: number; y: number; width: number; height: number }) {
  const size = 9;
  const half = size / 2;
  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;
  const midX = rect.x + rect.width / 2;
  const midY = rect.y + rect.height / 2;
  const handles: Array<{ id: ResizeHandle; x: number; y: number }> = [
    { id: "nw", x: rect.x, y: rect.y },
    { id: "n", x: midX, y: rect.y },
    { id: "ne", x: right, y: rect.y },
    { id: "e", x: right, y: midY },
    { id: "se", x: right, y: bottom },
    { id: "s", x: midX, y: bottom },
    { id: "sw", x: rect.x, y: bottom },
    { id: "w", x: rect.x, y: midY }
  ];

  return handles.map((handle) => `
    <rect class="region-resize-handle handle-${handle.id}" data-resize-handle="${handle.id}" x="${handle.x - half}" y="${handle.y - half}" width="${size}" height="${size}">
      <title>拖动调整选区</title>
    </rect>
  `).join("");
}

function getMinimumColumnWidth(section: ProfileSection) {
  const columnCount = Math.max(1, section.columnRules.columns.length);
  return Math.max(8, Math.min(24, section.region.width / (columnCount * 3)));
}

function getMinimumRowHeight(section: ProfileSection) {
  const rowCount = Math.max(1, (section.rowRules.rowBoundaries || []).length - 1);
  return Math.max(6, Math.min(18, section.region.height / (rowCount * 3)));
}

function getMinimumRegionSize() {
  return 8;
}

function isPointInsideRegion(point: Point, region: Region) {
  return point.x >= region.x
    && point.x <= region.x + region.width
    && point.y >= region.y
    && point.y <= region.y + region.height;
}

function arraysEqual(left: number[], right: number[]) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function columnRulesEqual(left: ProfileSection["columnRules"]["columns"], right: ProfileSection["columnRules"]["columns"]) {
  return left.length === right.length
    && left.every((rule, index) => {
      const other = right[index];
      return other
        && rule.sourceName === other.sourceName
        && rule.targetName === other.targetName
        && rule.xStart === other.xStart
        && rule.xEnd === other.xEnd;
    });
}

function truncateLabel(value: string, pixelWidth: number) {
  const maxChars = Math.max(2, Math.floor((pixelWidth - 14) / 10));
  return value.length > maxChars ? `${value.slice(0, maxChars - 1)}…` : value;
}

function renderModeOption(value: ExtractionMode, current: ExtractionMode, label: string) {
  return `<option value="${value}" ${current === value ? "selected" : ""}>${label}</option>`;
}

function splitKeywords(value: string) {
  return value.split(/[、,，\n]/).map((item) => item.trim()).filter(Boolean);
}

function parseNonNegativeNumber(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

function toSingleLineStatus(value: string) {
  return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).join("；").slice(0, 240);
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function setStatus(value: string) {
  statusText.textContent = value;
}

function bindTrackedInput(
  input: HTMLInputElement,
  applyValue: (value: string) => void,
  options: { renderOverlay?: boolean; preview?: boolean } = {}
) {
  let beforeProfile: TemplateStudioProfile | null = null;
  const begin = () => {
    beforeProfile ??= cloneProfile(profile);
  };
  const commit = () => {
    if (!beforeProfile) return;
    const before = beforeProfile;
    beforeProfile = null;
    recordProfileChange(before);
  };

  input.onfocus = begin;
  input.oninput = () => {
    begin();
    applyValue(input.value);
    markDirty();
    if (options.renderOverlay) renderOverlay();
    if (options.preview) refreshPreview();
  };
  input.onchange = commit;
  input.onblur = commit;
}

function commitProfileChange(
  mutator: () => void,
  options: { render?: boolean; preview?: boolean } = {}
) {
  const beforeProfile = cloneProfile(profile);
  mutator();
  const changed = recordProfileChange(beforeProfile);
  if (!changed) return;
  if (options.render) renderAll();
  else renderHistoryControls();
  if (options.preview) refreshPreview();
}

function recordProfileChange(beforeProfile: TemplateStudioProfile): boolean {
  if (profilesEqual(beforeProfile, profile)) {
    renderHistoryControls();
    return false;
  }
  undoStack.push(beforeProfile);
  if (undoStack.length > 80) undoStack.shift();
  redoStack = [];
  isDirty = true;
  renderHistoryControls();
  return true;
}

function undoProfileChange() {
  const previous = undoStack.pop();
  if (!previous) return;
  redoStack.push(cloneProfile(profile));
  profile = previous;
  isDirty = true;
  ensureSelectedSection();
  clearLineSelections();
  renderAll();
  refreshPreview();
  setStatus("已撤销");
}

function redoProfileChange() {
  const next = redoStack.pop();
  if (!next) return;
  undoStack.push(cloneProfile(profile));
  profile = next;
  isDirty = true;
  ensureSelectedSection();
  clearLineSelections();
  renderAll();
  refreshPreview();
  setStatus("已重做");
}

function markDirty() {
  if (!isDirty) {
    isDirty = true;
  }
  renderHistoryControls();
}

function renderHistoryControls() {
  dirtyText.textContent = isDirty ? "当前整理已修改" : "当前整理";
  dirtyText.classList.toggle("is-dirty", isDirty);
  undoBtn.disabled = undoStack.length === 0;
  redoBtn.disabled = redoStack.length === 0;
}

function resetHistoryState() {
  undoStack = [];
  redoStack = [];
  isDirty = false;
  clearLineSelections();
  renderHistoryControls();
}

function clearLineSelections() {
  selectedColumnBoundaryIndex = null;
  selectedRowBoundaryIndex = null;
}

function cloneProfile(value: TemplateStudioProfile): TemplateStudioProfile {
  return JSON.parse(JSON.stringify(value)) as TemplateStudioProfile;
}

function profilesEqual(a: TemplateStudioProfile, b: TemplateStudioProfile): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function ensureSelectedSection() {
  if (!profile.sections.some((section) => section.sectionId === selectedSectionId)) {
    selectedSectionId = "s1";
  }
}

function toOverlayPoint(event: PointerEvent) {
  const rect = overlay.getBoundingClientRect();
  const scaleX = Number(overlay.getAttribute("width") || 1) / rect.width;
  const scaleY = Number(overlay.getAttribute("height") || 1) / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY
  };
}

function toDocumentPoint(point: Point) {
  return {
    x: point.x / pdfScale,
    y: point.y / pdfScale
  };
}

function getCurrentPageSize() {
  const page = studioDocument?.pages.find((candidate) => candidate.pageNumber === currentPage);
  if (!page) return null;
  return { width: page.width, height: page.height };
}

function normalizeRect(a: { x: number; y: number }, b: { x: number; y: number }) {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y)
  };
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(value: string) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  }[char] || char));
}

function escapeAttr(value: string) {
  return escapeHtml(value);
}
