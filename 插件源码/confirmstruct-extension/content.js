(() => {
  const TARGET_PAGE_PATH = "/demo/operationpanelBank";
  if (location.pathname !== TARGET_PAGE_PATH) return;

  const PANEL_ID = "confirmstruct-mvp-panel";
  const TOGGLE_ID = "confirmstruct-mvp-toggle";
  const STATUS_ID = "confirmstruct-mvp-status";
  const RESULT_ID = "confirmstruct-mvp-result";
  const START_ID = "confirmstruct-mvp-start";
  const START_RELOAD_ID = "confirmstruct-mvp-start-reload";
  const START_BLOB_FALLBACK_ID = "confirmstruct-mvp-start-blob-fallback";
  const MANUAL_PICK_ID = "confirmstruct-mvp-manual-pick";
  const MANUAL_FILE_ID = "confirmstruct-mvp-manual-file";
  const STOP_ID = "confirmstruct-mvp-stop";
  const HIDE_ID = "confirmstruct-mvp-hide";
  const DETAILS_TOGGLE_ID = "confirmstruct-mvp-details-toggle";
  const IMPORT_EXCELS_TO_COMPANY = "confirmstruct-mvp-import-excels-to-company";
  const TOGGLE_IMPORT_ID = "confirmstruct-mvp-toggle-import";
  const IMPORT_REPORT_ID = "confirmstruct-mvp-import-report";
  const SUMMARY_ID = "confirmstruct-mvp-summary";
  const STEPS_ID = "confirmstruct-mvp-steps";
  const OVERVIEW_HINT_ID = "confirmstruct-mvp-overview-hint";
  const SECTIONS_HINT_ID = "confirmstruct-mvp-sections-hint";
  const DETAILS_ID = "confirmstruct-mvp-details";
  const DETAILS_BODY_ID = "confirmstruct-mvp-details-body";
  const POSITION_STORAGE_KEY = "confirmstruct.panel.position";
  const HIDDEN_STORAGE_KEY = "confirmstruct.panel.hidden";
  const TOGGLE_DRAG_CLICK_THRESHOLD = 4;
  const PANEL_TRANSITION_MS = 240;
  const TOOLTIP_DELAY_MS = 500;
  const TOOLTIP_TOGGLE_SUPPRESS_MS = 680;
  const CAPTURE_EVENT_SOURCE = "CONFIRMSTRUCT_PDF_CAPTURE";
  const CAPTURE_CONTROL_SOURCE = "CONFIRMSTRUCT_PDF_CAPTURE_CONTROL";
  const PDF_CAPTURE_TIMEOUT_MS = 15000;
  const PDF_HEADER_BYTES = [0x25, 0x50, 0x44, 0x46, 0x2d];
  const EXTENSION_VERSION_LABEL = getExtensionVersionLabel();

  if (document.getElementById(PANEL_ID)) return;

  const stateApi = window.ConfirmStructContentState;
  if (!stateApi?.deriveViewModel) {
    throw new Error("ConfirmStruct UI 状态模型未加载。");
  }

  const toggleButton = document.createElement("div");
  toggleButton.id = TOGGLE_ID;
  toggleButton.hidden = true;
  toggleButton.setAttribute("role", "button");
  toggleButton.setAttribute("tabindex", "0");
  toggleButton.setAttribute("aria-label", "展开 ConfirmStruct");
  toggleButton.innerHTML = `
    <span class="cs-toggle-mark" aria-hidden="true">${renderIcon("confirmstruct")}</span>
    <span class="cs-toggle-status">
      <span class="cs-toggle-status-row">
        <span class="cs-toggle-dot" data-cs-tone="info" aria-hidden="true"></span>
        <span class="cs-toggle-copy">待获取</span>
        <span class="cs-toggle-badges" aria-hidden="true"></span>
      </span>
      <span class="cs-toggle-subtitle">等待 PDF</span>
    </span>
    <button id="${TOGGLE_IMPORT_ID}" class="cs-toggle-upload" type="button" disabled data-cs-tooltip="获取并解析 PDF 后可导入。" aria-label="从收起态导入 Excel">
      ${renderIcon("upload")}
    </button>
  `;

  const panel = document.createElement("div");
  panel.id = PANEL_ID;
  panel.className = "cs-lg-panel cs-lg-glass";
  panel.setAttribute("role", "region");
  panel.setAttribute("aria-label", "ConfirmStruct 任务面板");
  panel.innerHTML = `
    <div class="cs-panel-glow" aria-hidden="true"></div>
    <div class="cs-header-bar">
      <div class="cs-brand">
        <button id="${HIDE_ID}" class="cs-brand-mark cs-lg-glass cs-lg-control" type="button" data-cs-tooltip="收起为小浮窗。" aria-label="收起面板">
          ${renderIcon("confirmstruct")}
        </button>
        <span class="cs-brand-copy">
          <span class="cs-brand-name">ConfirmStruct</span>
          <span class="cs-brand-version">${EXTENSION_VERSION_LABEL}</span>
        </span>
      </div>
    </div>

    <div class="cs-panel-scroll">
      <section id="${STATUS_ID}" class="cs-status-card cs-lg-glass cs-lg-status" aria-live="polite"></section>
      <section id="${STEPS_ID}" class="cs-stepper cs-lg-surface" aria-label="流程进度"></section>

      <section class="cs-action-dock" aria-label="主操作">
        <button id="${IMPORT_EXCELS_TO_COMPANY}" class="cs-btn cs-btn-main cs-lg-glass cs-lg-primary" type="button" disabled data-cs-tooltip="获取并解析 PDF 后可导入。">
          <span class="cs-btn-icon">${renderIcon("upload")}</span>
          <span class="cs-btn-label">等待 Excel</span>
        </button>
        <div class="cs-secondary-actions">
          <button id="${START_ID}" class="cs-btn cs-btn-soft cs-lg-glass cs-lg-control" type="button" data-cs-tooltip="重新监听当前页面中的 PDF。">
            <span class="cs-btn-icon">${renderIcon("target")}</span>
            <span>重试</span>
          </button>
          <button id="${START_RELOAD_ID}" class="cs-btn cs-btn-soft cs-lg-glass cs-lg-control" type="button" data-cs-tooltip="刷新页面后重新获取 PDF。">
            <span class="cs-btn-icon">${renderIcon("refresh")}</span>
            <span>刷新</span>
          </button>
          <button id="${STOP_ID}" class="cs-btn cs-btn-soft cs-lg-glass cs-lg-control" type="button" data-cs-tooltip="停止本次 PDF 捕获。">
            <span class="cs-btn-icon">${renderIcon("stop")}</span>
            <span>停止</span>
          </button>
        </div>
        <div class="cs-fallback-actions" hidden>
          <button id="${START_BLOB_FALLBACK_ID}" class="cs-btn cs-btn-soft cs-lg-glass cs-lg-control" type="button" data-cs-tooltip="启动 Blob 捕获后，可点击页面下载按钮作为兜底；插件仍只接受 %PDF- 文件头。">
            <span class="cs-btn-icon">${renderIcon("target")}</span>
            <span>下载捕获</span>
          </button>
          <button id="${MANUAL_PICK_ID}" class="cs-btn cs-btn-soft cs-lg-glass cs-lg-control" type="button" data-cs-tooltip="兜底手动选择 PDF，仍走同一套本地解析流程。">
            <span class="cs-btn-icon">${renderIcon("file")}</span>
            <span>选 PDF</span>
          </button>
          <input id="${MANUAL_FILE_ID}" type="file" accept="application/pdf,.pdf" hidden data-confirmstruct-owned="true">
        </div>
      </section>

      <section id="${IMPORT_REPORT_ID}" class="cs-result-panel" aria-label="导入结果"></section>

      <details class="cs-disclosure cs-overview-disclosure cs-lg-surface">
        <summary data-cs-tooltip="查看银行、页数和导入数量。">
          <span>${renderIcon("list")}</span>
          <span>概览</span>
          <span id="${OVERVIEW_HINT_ID}" class="cs-disclosure-hint">待识别</span>
        </summary>
        <div class="cs-disclosure-body">
          <section id="${SUMMARY_ID}" class="cs-summary-grid" aria-label="状态摘要"></section>
        </div>
      </details>

      <details class="cs-disclosure cs-sections-disclosure cs-lg-surface">
        <summary data-cs-tooltip="查看每个询证项的导入、跳过或异常状态。">
          <span>${renderIcon("table")}</span>
          <span>询证项</span>
          <span id="${SECTIONS_HINT_ID}" class="cs-disclosure-hint">待解析</span>
        </summary>
        <div class="cs-disclosure-body">
          <section id="${RESULT_ID}" class="cs-section-panel cs-lg-surface" aria-label="询证项列表"></section>
        </div>
      </details>

      <details id="${DETAILS_ID}" class="cs-disclosure cs-details cs-lg-surface">
        <summary data-cs-tooltip="面向维护者的解析、映射和异常信息。">
          <span>${renderIcon("terminal")}</span>
          <span>详情</span>
          <span class="cs-disclosure-hint">任务状态 · Excel 清单</span>
        </summary>
        <div id="${DETAILS_BODY_ID}" class="cs-details-body"></div>
      </details>
    </div>
  `;

  const tooltipEl = document.createElement("div");
  tooltipEl.className = "cs-tooltip cs-lg-tooltip cs-lg-glass";
  tooltipEl.setAttribute("role", "tooltip");

  document.documentElement.appendChild(toggleButton);
  document.documentElement.appendChild(panel);
  document.documentElement.appendChild(tooltipEl);

  const statusEl = panel.querySelector(`#${STATUS_ID}`);
  const resultEl = panel.querySelector(`#${RESULT_ID}`);
  const summaryEl = panel.querySelector(`#${SUMMARY_ID}`);
  const stepsEl = panel.querySelector(`#${STEPS_ID}`);
  const overviewHintEl = panel.querySelector(`#${OVERVIEW_HINT_ID}`);
  const sectionsHintEl = panel.querySelector(`#${SECTIONS_HINT_ID}`);
  const startBtn = panel.querySelector(`#${START_ID}`);
  const startReloadBtn = panel.querySelector(`#${START_RELOAD_ID}`);
  const blobFallbackBtn = panel.querySelector(`#${START_BLOB_FALLBACK_ID}`);
  const manualPickBtn = panel.querySelector(`#${MANUAL_PICK_ID}`);
  const manualFileInput = panel.querySelector(`#${MANUAL_FILE_ID}`);
  if (manualFileInput) {
    manualFileInput.dataset.confirmstructOwned = "true";
    manualFileInput.setAttribute("data-confirmstruct-owned", "true");
  }
  const stopBtn = panel.querySelector(`#${STOP_ID}`);
  const hideBtn = panel.querySelector(`#${HIDE_ID}`);
  const detailsToggleBtn = panel.querySelector(`#${DETAILS_TOGGLE_ID}`);
  const detailsEl = panel.querySelector(`#${DETAILS_ID}`);
  const detailsBodyEl = panel.querySelector(`#${DETAILS_BODY_ID}`);
  const importBtn = panel.querySelector(`#${IMPORT_EXCELS_TO_COMPANY}`);
  const toggleImportBtn = toggleButton.querySelector(`#${TOGGLE_IMPORT_ID}`);
  const importReportEl = panel.querySelector(`#${IMPORT_REPORT_ID}`);

  let uiState = stateApi.createInitialState();
  let latestParseResult = null;
  let suppressToggleClick = false;
  let activeTooltipTarget = null;
  let tooltipTimer = null;
  let tooltipSuppressedUntil = 0;
  let lastPointerPosition = { x: 0, y: 0 };
  let toggleVisibilityTimer = null;
  let captureForwarding = false;

  window.addEventListener("message", handlePdfCaptureMessage);
  renderApp();

  function setStatus(text, level = "info") {
    uiState = {
      ...uiState,
      status: {
        text: String(text || ""),
        level: stateApi.normalizeLevel ? stateApi.normalizeLevel(level) : level
      }
    };
    renderApp();
  }

  async function refreshStatus() {
    const response = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
    if (response?.session?.lastStatus) {
      setStatus(response.session.lastStatus, response.session.lastLevel || "info");
    }
    if (response?.session?.parseResult) {
      setLatestParseResult(response.session.parseResult);
    }
  }

  async function start(autoReload, options = {}) {
    const isAuto = options.source === "auto";
    if (!isAuto) {
      startBtn.disabled = true;
      startReloadBtn.disabled = true;
    }
    setFallbackActionsVisible(false);
    uiState = {
      ...uiState,
      importInProgress: false,
      importReport: null
    };
    if (!autoReload) {
      beginPagePdfCapture({ reason: isAuto ? "auto_content_start" : "manual_content_start" });
    }
    setStatus(
      autoReload
        ? "正在刷新页面并准备捕获 PDF…"
        : isAuto
          ? "已进入已更新页面，等待左侧 PDF 预览加载。"
          : "正在重新捕获左侧预览 PDF…",
      "info"
    );
    try {
      const response = await chrome.runtime.sendMessage({ type: "START_CAPTURE", autoReload });
      if (!response?.ok) {
        throw new Error(response?.error || "未知错误");
      }
      if (autoReload) {
        beginPagePdfCapture({ reason: "reload_requested" });
      }
    } catch (error) {
      setStatus(`${isAuto ? "自动获取未启动" : "获取启动失败"}：${error.message}`, isAuto ? "warn" : "error");
    } finally {
      if (!isAuto) {
        setTimeout(() => {
          startBtn.disabled = false;
          startReloadBtn.disabled = false;
        }, 1500);
      }
    }
  }

  startBtn.addEventListener("click", () => start(false));
  startReloadBtn.addEventListener("click", () => start(true));
  blobFallbackBtn?.addEventListener("click", () => {
    setFallbackActionsVisible(false);
    beginPagePdfCapture({ reason: "download_blob_fallback" });
    setStatus("已启动下载按钮 Blob 捕获兜底。请点击页面下载按钮；插件仍只接受 %PDF- 文件头。", "info");
  });
  manualPickBtn?.addEventListener("click", () => {
    manualFileInput?.click();
  });
  manualFileInput?.addEventListener("change", () => {
    const file = manualFileInput.files?.[0] || null;
    if (manualFileInput) manualFileInput.value = "";
    if (!file) return;
    void handleManualPdfFile(file);
  });
  hideBtn.addEventListener("click", () => setPanelHidden(true));
  if (detailsToggleBtn) {
    const syncDetailsButton = () => {
      detailsToggleBtn.classList.toggle("cs-active", detailsEl.open);
      detailsToggleBtn.dataset.csTooltip = detailsEl.open ? "收起维护详情。" : "展开维护详情。";
      detailsToggleBtn.setAttribute("aria-label", detailsEl.open ? "收起详情" : "展开详情");
    };
    detailsToggleBtn.addEventListener("click", () => {
      detailsEl.open = !detailsEl.open;
      syncDetailsButton();
    });
    detailsEl.addEventListener("toggle", syncDetailsButton);
    syncDetailsButton();
  }
  toggleButton.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest(".cs-toggle-upload")) return;
    if (suppressToggleClick) {
      event.preventDefault();
      event.stopPropagation();
      suppressToggleClick = false;
      return;
    }
    setPanelHidden(false);
  });
  toggleButton.addEventListener("keydown", (event) => {
    if (event.target instanceof Element && event.target.closest(".cs-toggle-upload")) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    setPanelHidden(false);
  });

  stopBtn.addEventListener("click", async () => {
    try {
      stopPagePdfCapture();
      await chrome.runtime.sendMessage({ type: "STOP_CAPTURE" });
      setStatus("已停止捕获", "warn");
    } catch (error) {
      setStatus(`停止失败：${error.message}`, "error");
    }
  });

  importBtn.addEventListener("click", performImport);
  toggleImportBtn?.addEventListener("click", async (event) => {
    event.preventDefault();
    event.stopPropagation();
    await performImport();
  });

  async function performImport() {
    const payloads = latestParseResult?.excelPayloads || [];
    if (!payloads.length) {
      renderImportReport({ success: false, error: "当前没有可导入的 Excel。", imported: [], skipped: [], failed: [] });
      return;
    }

    const confirmed = window.confirm(`将 ${payloads.length} 个 Excel 放入页面上传入口。\n插件不会自动点击校验、保存或最终提交。\n是否继续？`);
    if (!confirmed) return;

    const adapter = window.ConfirmStructCompanyUploadAdapter;
    if (!adapter || typeof adapter.importExcelPayloads !== "function") {
      renderImportReport({ success: false, error: "上传适配器未加载，请刷新页面后重试。", imported: [], skipped: [], failed: [] });
      return;
    }

    uiState = {
      ...uiState,
      importInProgress: true,
      importReport: null
    };
    setStatus("正在导入 Excel 到页面上传入口…", "info");
    try {
      const report = await adapter.importExcelPayloads(payloads);
      renderImportReport(report);
      setStatus(
        report.success
          ? `已导入 ${report.imported.length} 个 Excel，请人工校验后再执行后续页面动作。`
          : `导入未完成：${report.error || "存在失败项"}`,
        report.success ? "success" : "warn"
      );
    } catch (error) {
      renderImportReport({ success: false, error: error.message || String(error), imported: [], skipped: [], failed: [] });
      setStatus(`导入失败：${error.message || error}`, "error");
    } finally {
      uiState = {
        ...uiState,
        importInProgress: false
      };
      renderApp();
    }
  }

  function beginPagePdfCapture(options = {}) {
    if (location.pathname !== TARGET_PAGE_PATH) {
      setStatus(`等待示例详情页：请进入 ${TARGET_PAGE_PATH}。`, "warn");
      return;
    }
    window.postMessage({
      source: CAPTURE_CONTROL_SOURCE,
      type: "START",
      options: {
        timeoutMs: PDF_CAPTURE_TIMEOUT_MS,
        reason: options.reason || "content_start"
      }
    }, "*");
  }

  function stopPagePdfCapture() {
    window.postMessage({
      source: CAPTURE_CONTROL_SOURCE,
      type: "STOP",
      reason: "content_stop"
    }, "*");
  }

  function handlePdfCaptureMessage(event) {
    if (event.source !== window) return;
    const message = event.data;
    if (!message || message.source !== CAPTURE_EVENT_SOURCE) return;
    const payload = message.payload || {};

    if (payload.page && payload.page !== TARGET_PAGE_PATH) return;

    if (message.type === "CAPTURE_STARTED") {
      setStatus("已进入已更新页面，等待左侧 PDF 预览加载。", "info");
      return;
    }

    if (message.type === "PDF_CANDIDATE") {
      setStatus("已发现候选 PDF 数据，正在校验文件头。", "info");
      return;
    }

    if (message.type === "PDF_REJECTED") {
      setStatus("候选数据文件头不是 %PDF-，已丢弃并继续等待左侧预览 PDF。", "warn");
      return;
    }

    if (message.type === "CAPTURE_TIMEOUT") {
      setFallbackActionsVisible(true);
      setStatus("15 秒内未捕获 PDF。可重新捕获预览 PDF、使用下载按钮 Blob 捕获，或手动选择 PDF。", "warn");
      return;
    }

    if (message.type === "CAPTURE_STOPPED") {
      setStatus("已停止捕获", "warn");
      return;
    }

    if (message.type !== "PDF_CAPTURED") return;
    void handleCapturedPreviewBuffer(message.buffer, payload);
  }

  async function handleCapturedPreviewBuffer(buffer, payload = {}) {
    if (captureForwarding) return;
    if (!(buffer instanceof ArrayBuffer)) {
      setStatus("PDF 捕获事件缺少有效 ArrayBuffer。", "error");
      return;
    }
    if (!hasPdfHeader(buffer)) {
      setStatus("捕获内容文件头不是 %PDF-，已丢弃。", "warn");
      return;
    }

    setFallbackActionsVisible(false);
    setStatus("已捕获当前回函 PDF，PDF 文件头校验通过，正在解析。", "info");
    await forwardPdfArrayBuffer(buffer, {
      captureMethod: payload.method || "preview",
      urlHash: payload.urlHash || "",
      mimeType: payload.mimeType || "application/pdf",
      capturedAt: payload.capturedAt || new Date().toISOString(),
      fileName: "confirmstruct-preview.pdf"
    });
  }

  async function handleManualPdfFile(file) {
    const buffer = await file.arrayBuffer();
    if (!hasPdfHeader(buffer)) {
      setStatus("手动选择的文件头不是 %PDF-，已拒绝。", "warn");
      return;
    }
    setFallbackActionsVisible(false);
    setStatus("已读取手动选择 PDF，文件头校验通过，正在解析。", "info");
    await forwardPdfArrayBuffer(buffer, {
      captureMethod: "manual",
      urlHash: "",
      mimeType: file.type || "application/pdf",
      capturedAt: new Date().toISOString(),
      fileName: file.name || "manual.pdf"
    });
  }

  async function forwardPdfArrayBuffer(buffer, metadata) {
    captureForwarding = true;
    try {
      const response = await chrome.runtime.sendMessage({
        type: "PDF_CAPTURED_FROM_PAGE",
        payload: {
          pagePath: TARGET_PAGE_PATH,
          byteLength: buffer.byteLength,
          base64: arrayBufferToBase64(buffer),
          captureMethod: metadata.captureMethod,
          urlHash: metadata.urlHash,
          mimeType: metadata.mimeType,
          capturedAt: metadata.capturedAt,
          fileName: metadata.fileName
        }
      });
      if (!response?.ok) {
        throw new Error(response?.error || "解析入口未返回结果");
      }
      if (response.result) {
        setLatestParseResult(response.result);
      }
    } catch (error) {
      setStatus(`解析失败：${error.message || error}`, "error");
    } finally {
      captureForwarding = false;
    }
  }

  function hasPdfHeader(buffer) {
    if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < PDF_HEADER_BYTES.length) return false;
    const bytes = new Uint8Array(buffer, 0, PDF_HEADER_BYTES.length);
    return PDF_HEADER_BYTES.every((byte, index) => bytes[index] === byte);
  }

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunkSize = 0x8000;
    for (let index = 0; index < bytes.length; index += chunkSize) {
      const chunk = bytes.subarray(index, index + chunkSize);
      binary += String.fromCharCode(...chunk);
    }
    return btoa(binary);
  }

  function setFallbackActionsVisible(visible) {
    const fallback = panel.querySelector(".cs-fallback-actions");
    if (fallback instanceof HTMLElement) {
      fallback.hidden = !visible;
    }
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "CAPTURE_STATUS") {
      setStatus(message.payload?.text || "状态未知", message.payload?.level || "info");
      return;
    }
    if (message?.type === "PARSE_RESULT") {
      const result = message.payload?.result;
      const capturedBytes = result?.capturedPdf?.bytes;
      const sizeText = Number.isFinite(capturedBytes) ? `，PDF ${formatBytes(capturedBytes)}` : "";
      setStatus(`PDF 已解析：${result?.status || "UNKNOWN"}${sizeText}`, result?.ok ? "success" : "warn");
      setLatestParseResult(result);
    }
  });

  void restorePanelState();
  setupPanelDrag();
  setupToggleDrag();
  setupGlobalTooltip();
  void initialize();

  async function initialize() {
    await refreshStatus().catch((error) => {
      setStatus(`状态读取失败：${error.message || error}`, "warn");
    });
    await start(false, { source: "auto" });
  }

  function renderApp() {
    const view = stateApi.deriveViewModel(uiState);
    panel.dataset.csPhase = view.phase;
    panel.dataset.csTone = view.status.tone;
    renderStatusCard(view);
    renderActionDock(view);
    renderSummary(view);
    renderSteps(view);
    renderParseResult(latestParseResult, view);
    renderDisclosureHints(view);
    renderResultCard(view);
    renderDetails(view);
    syncToggle(view);
    bindLiquidGlassPointer();
  }

  function renderStatusCard(view) {
    const importable = view.summary.importable.value;
    const failed = view.summary.failed.value;
    statusEl.dataset.csTone = view.status.tone;
    statusEl.innerHTML = `
      <div class="cs-progress-ring ${view.phase === "import" || view.phase === "reading" ? "cs-is-active" : ""}" data-cs-tooltip="${escapeAttr(view.status.tooltip)}" aria-hidden="true">
        <span>${renderStatusIcon(view.status.tone, view.phase)}</span>
      </div>
      <div class="cs-status-copy">
        <div class="cs-status-topline">
          <span class="cs-status-label">${escapeHtml(view.status.label)}</span>
          ${failed > 0 ? `<span class="cs-pill cs-pill-warn cs-lg-badge" data-cs-tooltip="有 ${failed} 项需要关注。">${failed} 异常</span>` : ""}
          ${importable > 0 ? `<span class="cs-pill cs-lg-badge" data-cs-tooltip="可导入 Excel 数量。">${importable} Excel</span>` : ""}
        </div>
        <div class="cs-status-text">${escapeHtml(view.status.text)}</div>
      </div>
    `;
  }

  function renderActionDock(view) {
    importBtn.disabled = view.importButton.disabled;
    importBtn.dataset.csTooltip = view.importButton.tooltip;
    importBtn.classList.toggle("cs-loading", uiState.importInProgress);
    const labelEl = importBtn.querySelector(".cs-btn-label");
    if (labelEl) labelEl.textContent = view.importButton.label;
  }

  function renderSummary(view) {
    const bank = view.summary.bank.value || "待识别";
    const pages = Number(view.summary.pages.value || 0);
    const sections = Number(view.summary.sections.value || 0);
    const importable = Number(view.summary.importable.value || 0);
    const hidden = Number(view.summary.hidden.value || 0);
    const failed = Number(view.summary.failed.value || 0);
    summaryEl.innerHTML = `
      <div class="cs-overview-card cs-lg-surface" data-cs-tooltip="本次解析的核心摘要。">
        <div class="cs-overview-main">
          <span class="cs-overview-bank">${escapeHtml(bank)}</span>
          <span class="cs-overview-file">${pages ? `${pages} 页 PDF` : "PDF 待确认"}</span>
        </div>
        <div class="cs-overview-metrics">
          <span data-cs-tooltip="识别到且需要关注的询证项。"><strong>${sections}</strong> 有效</span>
          <span data-cs-tooltip="可自动放入系统上传入口的 Excel。"><strong>${importable}</strong> Excel</span>
          <span data-cs-tooltip="已跳过或无需导入的询证项。"><strong>${hidden}</strong> 跳过</span>
          <span data-cs-tooltip="需要处理的异常项。"><strong>${failed}</strong> 异常</span>
        </div>
      </div>
    `;
  }

  function renderSteps(view) {
    stepsEl.innerHTML = view.steps.map((step, index) => `
      <div class="cs-step" data-cs-step-status="${escapeAttr(step.status)}" aria-label="${escapeAttr(step.tooltip)}">
        <span class="cs-step-track" aria-hidden="true"></span>
        <span class="cs-step-hitbox" aria-hidden="true"></span>
        <span class="cs-step-dot">${renderStepIcon(step.status)}</span>
        <span class="cs-step-label">${escapeHtml(step.label)}</span>
        ${index < view.steps.length - 1 ? '<span class="cs-step-line" aria-hidden="true"></span>' : ""}
      </div>
    `).join("");
  }

  function renderParseResult(_result, view = stateApi.deriveViewModel(uiState)) {
    if (!view.sections.length) {
      const emptyText = latestParseResult?.ok ? "暂无需导入或处理的询证项" : "等待解析结果";
      resultEl.innerHTML = `
        <div class="cs-section-empty">
          <span class="cs-empty-icon" aria-hidden="true">${renderIcon("file")}</span>
          <span>${escapeHtml(emptyText)}</span>
        </div>
      `;
      return;
    }

    resultEl.innerHTML = `
      <div class="cs-section-list">
        ${view.sections.map(renderSectionItem).join("")}
      </div>
    `;
  }

  function renderDisclosureHints(view) {
    const pages = Number(view.summary.pages.value || 0);
    const importable = Number(view.summary.importable.value || 0);
    const failed = Number(view.summary.failed.value || 0);
    if (overviewHintEl) {
      overviewHintEl.textContent = `${pages || "-"} 页 · ${importable} Excel${failed ? ` · ${failed} 异常` : ""}`;
    }
    if (sectionsHintEl) {
      sectionsHintEl.textContent = `${view.sections.length || 0} 项${failed ? ` · ${failed} 异常` : ""}`;
    }
  }

  function renderSectionItem(section) {
    return `
      <div class="cs-section-item cs-lg-surface-row" data-cs-section-status="${escapeAttr(section.status)}" data-cs-tooltip="${escapeAttr(section.tooltip)}">
        <div class="cs-section-row-main">
          <span class="cs-section-status" aria-hidden="true">${renderSectionIcon(section.status)}</span>
          <span class="cs-section-main">
            <span class="cs-section-name">${escapeHtml(section.label)}</span>
            <span class="cs-section-meta">${escapeHtml(section.meta)}</span>
          </span>
          <span class="cs-section-badge">${escapeHtml(section.statusLabel)}</span>
        </div>
      </div>
    `;
  }

  function setLatestParseResult(result) {
    latestParseResult = result || null;
    uiState = {
      ...uiState,
      parseResult: latestParseResult,
      importReport: null,
      importInProgress: false
    };
    renderApp();
  }

  function canImport(result) {
    return Boolean(result?.ok && Array.isArray(result.excelPayloads) && result.excelPayloads.length > 0);
  }

  function renderImportReport(report) {
    uiState = {
      ...uiState,
      importReport: report || null,
      importInProgress: false
    };
    renderApp();
  }

  function renderResultCard(view) {
    const card = view.resultCard;
    if (!card) {
      importReportEl.innerHTML = "";
      importReportEl.className = "cs-result-panel cs-empty";
      return;
    }

    importReportEl.className = `cs-result-panel cs-${card.tone}`;
    importReportEl.innerHTML = `
      <div class="cs-result-card cs-lg-surface" data-cs-tone="${escapeAttr(card.tone)}">
        <div class="cs-result-head">
          <span class="cs-result-icon" aria-hidden="true">${renderStatusIcon(card.tone, card.tone === "success" ? "review" : "error")}</span>
          <div>
            <div class="cs-result-title">${escapeHtml(card.title)}</div>
            <div class="cs-result-message">${escapeHtml(card.message)}</div>
          </div>
        </div>
        <div class="cs-result-counts">
          <span data-cs-tooltip="已放入系统上传入口的 Excel 数量。"><strong>${card.counts.imported}</strong> 成功</span>
          <span data-cs-tooltip="无需自动导入的项目数量。"><strong>${card.counts.skipped}</strong> 跳过</span>
          <span data-cs-tooltip="需要处理后重试或人工补充的项目数量。"><strong>${card.counts.failed}</strong> 失败</span>
        </div>
        ${card.error ? `<div class="cs-result-error" data-cs-tooltip="请按提示处理后重试。">${escapeHtml(card.error)}</div>` : ""}
        ${card.failedItems.length ? `
          <div class="cs-result-failed-list">
            ${card.failedItems.map((item) => `
              <div class="cs-result-failed" data-cs-tooltip="${escapeAttr(item.reason)}">
                <span>${escapeHtml(item.label)}</span>
                <span>${escapeHtml(item.reason)}</span>
              </div>
            `).join("")}
          </div>
        ` : ""}
      </div>
    `;
  }

  function renderDetails(view) {
    const details = view.details;
    const payloadRows = details.payloads.map((payload) => `
      <div class="cs-detail-row">
        <span>${escapeHtml(payload.label)}</span>
        <span>${escapeHtml(payload.fileName)} · ${Number(payload.rowCount || 0)} 行</span>
      </div>
    `).join("");
    const skippedRows = details.skipped.map((item) => `
      <div class="cs-detail-row">
        <span>${escapeHtml(item.label)}</span>
        <span>${escapeHtml(item.reason)}</span>
      </div>
    `).join("");
    const failedRows = details.failed.map((item) => `
      <div class="cs-detail-row cs-detail-row-error">
        <span>${escapeHtml(item.label)}</span>
        <span>${escapeHtml(item.reason)}</span>
      </div>
    `).join("");

    detailsBodyEl.innerHTML = `
      <div class="cs-detail-block cs-lg-surface-row">
        <div class="cs-detail-title">任务状态</div>
        <div class="cs-detail-row"><span>状态</span><span>${escapeHtml(details.statusText || "-")}</span></div>
        <div class="cs-detail-row"><span>级别</span><span>${escapeHtml(details.statusLevel || "-")}</span></div>
        ${details.captureMethod ? `<div class="cs-detail-row"><span>PDF 来源</span><span>${escapeHtml(formatCaptureMethod(details.captureMethod))}</span></div>` : ""}
        ${details.pdfBytes ? `<div class="cs-detail-row"><span>PDF 大小</span><span>${escapeHtml(formatBytes(details.pdfBytes))}</span></div>` : ""}
        ${details.sourceHash ? `<div class="cs-detail-row"><span>来源标识</span><span>${escapeHtml(details.sourceHash)}</span></div>` : ""}
        ${details.parseStatus ? `<div class="cs-detail-row"><span>解析</span><span>${escapeHtml(details.parseStatus)}</span></div>` : ""}
        ${details.bankId ? `<div class="cs-detail-row"><span>银行标识</span><span>${escapeHtml(details.bankId)}</span></div>` : ""}
        ${details.reason ? `<div class="cs-detail-row cs-detail-row-error"><span>原因</span><span>${escapeHtml(details.reason)}</span></div>` : ""}
      </div>
      <div class="cs-detail-block cs-lg-surface-row">
        <div class="cs-detail-title">Excel 清单</div>
        ${payloadRows || '<div class="cs-detail-empty">暂无可导入 Excel。</div>'}
      </div>
      ${(skippedRows || failedRows) ? `
        <div class="cs-detail-block cs-lg-surface-row">
          <div class="cs-detail-title">导入反馈</div>
          ${skippedRows}
          ${failedRows}
        </div>
      ` : ""}
    `;
  }

  function syncToggle(view) {
    toggleButton.classList.add("cs-lg-launcher", "cs-lg-glass");
    toggleButton.dataset.csTone = view.collapsed.tone;
    toggleButton.dataset.csTooltip = view.collapsed.tooltip;
    const importSymbolCount = Number(view.collapsed.importSymbolCount || 0);
    const extraToggleWidth = Math.max(0, Math.min(156, (importSymbolCount - 3) * 16));
    toggleButton.dataset.csImportCount = String(importSymbolCount);
    toggleButton.style.setProperty("--cs-toggle-extra-width", `${extraToggleWidth}px`);
    const copy = toggleButton.querySelector(".cs-toggle-copy");
    const dot = toggleButton.querySelector(".cs-toggle-dot");
    const subtitle = toggleButton.querySelector(".cs-toggle-subtitle");
    const badges = toggleButton.querySelector(".cs-toggle-badges");
    const upload = toggleButton.querySelector(".cs-toggle-upload");
    if (copy) copy.textContent = view.collapsed.title || view.collapsed.label;
    if (dot) dot.dataset.csTone = view.collapsed.tone;
    if (subtitle) subtitle.textContent = view.collapsed.subtitle || view.collapsed.tooltip || "";
    if (badges) {
      badges.innerHTML = (view.collapsed.badges || [])
        .map((badge) => `
          <span
            class="cs-toggle-badge"
            data-cs-tone="${escapeAttr(badge.tone || "info")}"
            data-cs-kind="${escapeAttr(badge.kind || "count")}"
            ${badge.tooltip ? `data-cs-tooltip="${escapeAttr(badge.tooltip)}"` : ""}
          >${escapeHtml(badge.label)}</span>
        `)
        .join("");
    }
    if (upload instanceof HTMLButtonElement) {
      const compactImport = view.collapsed.importButton || view.importButton;
      upload.disabled = compactImport.disabled;
      upload.dataset.csTooltip = compactImport.tooltip;
      upload.setAttribute("aria-label", compactImport.disabled ? compactImport.label : (compactImport.compactLabel || compactImport.label));
      upload.classList.toggle("cs-loading", uiState.importInProgress);
    }
  }

  function setupPanelDrag() {
    const handle = panel.querySelector(".cs-header-bar");
    let dragging = false;
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let originLeft = 0;
    let originTop = 0;

    handle.addEventListener("pointerdown", (event) => {
      if (event.target instanceof Element && event.target.closest("button")) return;
      const rect = panel.getBoundingClientRect();
      dragging = true;
      pointerId = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
      originLeft = rect.left;
      originTop = rect.top;
      panel.style.left = `${rect.left}px`;
      panel.style.top = `${rect.top}px`;
      panel.style.right = "auto";
      panel.classList.add("cs-dragging");
      handle.setPointerCapture(event.pointerId);
    });

    handle.addEventListener("pointermove", (event) => {
      if (!dragging || event.pointerId !== pointerId) return;
      const nextLeft = originLeft + event.clientX - startX;
      const nextTop = originTop + event.clientY - startY;
      setPanelPosition(nextLeft, nextTop);
    });

    function endDrag(event) {
      if (!dragging || event.pointerId !== pointerId) return;
      dragging = false;
      pointerId = null;
      panel.classList.remove("cs-dragging");
      savePanelPosition();
    }

    handle.addEventListener("pointerup", endDrag);
    handle.addEventListener("pointercancel", endDrag);
    window.addEventListener("resize", () => {
      const activeElement = panel.classList.contains("cs-panel-hidden") ? toggleButton : panel;
      const rect = activeElement.getBoundingClientRect();
      if (activeElement === panel) {
        setPanelPosition(rect.left, rect.top);
      } else {
        setTogglePosition(rect.left, rect.top);
      }
      savePositionFromRect(activeElement);
    });
  }

  function setupToggleDrag() {
    let dragging = false;
    let pointerId = null;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let originLeft = 0;
    let originTop = 0;

    toggleButton.addEventListener("pointerdown", (event) => {
      if (typeof event.button === "number" && event.button !== 0) return;
      if (event.target instanceof Element && event.target.closest(".cs-toggle-upload")) return;
      const rect = toggleButton.getBoundingClientRect();
      dragging = true;
      pointerId = event.pointerId;
      moved = false;
      startX = event.clientX;
      startY = event.clientY;
      originLeft = rect.left;
      originTop = rect.top;
      toggleButton.style.left = `${rect.left}px`;
      toggleButton.style.top = `${rect.top}px`;
      toggleButton.style.right = "auto";
      toggleButton.style.bottom = "auto";
      toggleButton.classList.add("cs-dragging");
      toggleButton.setPointerCapture(event.pointerId);
    });

    toggleButton.addEventListener("pointermove", (event) => {
      if (!dragging || event.pointerId !== pointerId) return;
      const deltaX = event.clientX - startX;
      const deltaY = event.clientY - startY;
      if (!moved && Math.hypot(deltaX, deltaY) < TOGGLE_DRAG_CLICK_THRESHOLD) return;
      moved = true;
      setTogglePosition(originLeft + deltaX, originTop + deltaY);
      event.preventDefault();
    });

    function endDrag(event) {
      if (!dragging || event.pointerId !== pointerId) return;
      dragging = false;
      pointerId = null;
      toggleButton.classList.remove("cs-dragging");
      if (moved) {
        savePositionFromRect(toggleButton);
        suppressToggleClick = true;
        setTimeout(() => {
          suppressToggleClick = false;
        }, 0);
      }
    }

    toggleButton.addEventListener("pointerup", endDrag);
    toggleButton.addEventListener("pointercancel", endDrag);
  }

  function setupGlobalTooltip() {
    document.addEventListener("pointerover", (event) => {
      const target = event.target instanceof Element ? event.target.closest("[data-cs-tooltip]") : null;
      if (!target || isTooltipSuppressed()) return;
      activeTooltipTarget = target;
      lastPointerPosition = { x: event.clientX, y: event.clientY };
      scheduleTooltip(target, event.clientX, event.clientY);
    }, true);
    document.addEventListener("pointermove", (event) => {
      lastPointerPosition = { x: event.clientX, y: event.clientY };
      if (tooltipEl.classList.contains("cs-visible")) {
        positionTooltip(event.clientX, event.clientY);
      }
    }, true);
    document.addEventListener("pointerout", (event) => {
      const related = event.relatedTarget instanceof Element ? event.relatedTarget : null;
      if (activeTooltipTarget && related && activeTooltipTarget.contains(related)) return;
      hideTooltip();
    }, true);
    document.addEventListener("focusin", (event) => {
      const target = event.target instanceof Element ? event.target.closest("[data-cs-tooltip]") : null;
      if (!target || isTooltipSuppressed()) return;
      const rect = target.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.bottom;
      activeTooltipTarget = target;
      lastPointerPosition = { x, y };
      scheduleTooltip(target, x, y);
    }, true);
    document.addEventListener("focusout", hideTooltip, true);
  }

  function bindLiquidGlassPointer(root = document) {
    const targets = root.querySelectorAll(".cs-lg-glass, .cs-lg-panel, .cs-lg-status, .cs-lg-control, .cs-lg-primary, .cs-lg-launcher, .cs-lg-surface, .cs-lg-surface-row, .cs-lg-surface-inline");
    targets.forEach((element) => {
      if (element.__csLiquidGlassBound) return;
      element.__csLiquidGlassBound = true;
      element.addEventListener("pointermove", (event) => {
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = ((event.clientX - rect.left) / rect.width) * 100;
        const y = ((event.clientY - rect.top) / rect.height) * 100;
        element.style.setProperty("--cs-lg-x", `${x.toFixed(1)}%`);
        element.style.setProperty("--cs-lg-y", `${y.toFixed(1)}%`);
      });
      element.addEventListener("pointerleave", () => {
        element.style.setProperty("--cs-lg-x", "24%");
        element.style.setProperty("--cs-lg-y", "12%");
      });
    });
  }

  function scheduleTooltip(target, clientX, clientY) {
    if (isTooltipSuppressed()) return;
    clearTooltipTimer();
    tooltipTimer = setTimeout(() => {
      if (activeTooltipTarget !== target || isTooltipSuppressed()) return;
      showTooltip(target);
      positionTooltip(lastPointerPosition.x || clientX, lastPointerPosition.y || clientY);
    }, TOOLTIP_DELAY_MS);
  }

  function showTooltip(target) {
    const text = target.getAttribute("data-cs-tooltip") || "";
    if (!text || !target.isConnected || target.closest("[aria-hidden='true']")) return;
    tooltipEl.textContent = text;
    tooltipEl.classList.add("cs-visible");
  }

  function positionTooltip(clientX, clientY) {
    const padding = 12;
    const rect = tooltipEl.getBoundingClientRect();
    const left = clamp(clientX + 12, padding, window.innerWidth - rect.width - padding);
    const top = clamp(clientY + 14, padding, window.innerHeight - rect.height - padding);
    tooltipEl.style.left = `${left}px`;
    tooltipEl.style.top = `${top}px`;
  }

  function hideTooltip() {
    clearTooltipTimer();
    activeTooltipTarget = null;
    tooltipEl.classList.remove("cs-visible");
  }

  function clearTooltipTimer() {
    if (!tooltipTimer) return;
    clearTimeout(tooltipTimer);
    tooltipTimer = null;
  }

  function suppressTooltip(ms = TOOLTIP_TOGGLE_SUPPRESS_MS) {
    tooltipSuppressedUntil = Math.max(tooltipSuppressedUntil, Date.now() + ms);
    hideTooltip();
  }

  function isTooltipSuppressed() {
    return Date.now() < tooltipSuppressedUntil;
  }

  async function restorePanelState() {
    const position = await readStoredPosition();
    const hidden = await readStoredHidden();
    if (position) {
      setPanelPosition(position.left, position.top);
    }
    panel.classList.toggle("cs-panel-hidden", hidden);
    panel.setAttribute("aria-hidden", hidden ? "true" : "false");
    toggleButton.hidden = !hidden;
    toggleButton.classList.toggle("cs-toggle-hidden", !hidden);
    toggleButton.setAttribute("aria-hidden", hidden ? "false" : "true");
    if (position && hidden) {
      setTogglePosition(position.left, position.top);
    }
  }

  function setPanelHidden(hidden) {
    suppressTooltip();
    if (toggleVisibilityTimer) {
      clearTimeout(toggleVisibilityTimer);
      toggleVisibilityTimer = null;
    }
    if (hidden) {
      const rect = panel.getBoundingClientRect();
      setTogglePosition(rect.left, rect.top);
      toggleButton.hidden = false;
      toggleButton.classList.add("cs-toggle-hidden");
      toggleButton.setAttribute("aria-hidden", "false");
      toggleButton.getBoundingClientRect();
      requestAnimationFrame(() => {
        toggleButton.classList.remove("cs-toggle-hidden");
      });
      setTimeout(() => {
        if (panel.classList.contains("cs-panel-hidden")) {
          toggleButton.classList.remove("cs-toggle-hidden");
        }
      }, 60);
      panel.classList.add("cs-panel-hidden");
      panel.setAttribute("aria-hidden", "true");
      void savePositionFromRect(toggleButton);
    } else {
      const rect = toggleButton.getBoundingClientRect();
      setPanelPosition(rect.left, rect.top);
      panel.classList.remove("cs-panel-hidden");
      panel.setAttribute("aria-hidden", "false");
      toggleButton.classList.add("cs-toggle-hidden");
      toggleButton.setAttribute("aria-hidden", "true");
      toggleVisibilityTimer = setTimeout(() => {
        if (!panel.classList.contains("cs-panel-hidden")) {
          toggleButton.hidden = true;
        }
        toggleVisibilityTimer = null;
      }, PANEL_TRANSITION_MS);
      void savePositionFromRect(panel);
    }
    void writePanelStorage({ [HIDDEN_STORAGE_KEY]: hidden ? "1" : "0" });
  }

  function setPanelPosition(left, top) {
    setElementPosition(panel, left, top);
  }

  function setTogglePosition(left, top) {
    setElementPosition(toggleButton, left, top);
  }

  function setElementPosition(element, left, top) {
    const rect = element.getBoundingClientRect();
    const width = element.offsetWidth || rect.width;
    const height = element.offsetHeight || rect.height;
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    const maxTop = Math.max(8, window.innerHeight - height - 8);
    element.style.left = `${clamp(left, 8, maxLeft)}px`;
    element.style.top = `${clamp(top, 8, maxTop)}px`;
    element.style.right = "auto";
    element.style.bottom = "auto";
  }

  function savePanelPosition() {
    void savePositionFromRect(panel);
  }

  async function savePositionFromRect(element) {
    const rect = element.getBoundingClientRect();
    await writePanelStorage({
      [POSITION_STORAGE_KEY]: {
        left: Math.round(rect.left),
        top: Math.round(rect.top)
      }
    });
  }

  async function readStoredHidden() {
    const value = await readPanelStorage(HIDDEN_STORAGE_KEY);
    return value === "1";
  }

  async function readStoredPosition() {
    const position = await readPanelStorage(POSITION_STORAGE_KEY);
    if (!position) return null;
    try {
      if (Number.isFinite(position.left) && Number.isFinite(position.top)) {
        return position;
      }
    } catch {
      await removePanelStorage(POSITION_STORAGE_KEY);
    }
    return null;
  }

  async function readPanelStorage(key) {
    const storage = chrome?.storage?.local;
    if (!storage?.get) return null;
    const result = await storage.get(key);
    return result?.[key] ?? null;
  }

  async function writePanelStorage(values) {
    const storage = chrome?.storage?.local;
    if (!storage?.set) return;
    await storage.set(values);
  }

  async function removePanelStorage(key) {
    const storage = chrome?.storage?.local;
    if (!storage?.remove) return;
    await storage.remove(key);
  }

  function formatSummaryValue(item) {
    const suffix = item.suffix || "";
    if (item.label === "银行") return item.value || "待识别";
    return `${Number(item.value || 0)}${suffix}`;
  }

  function formatBytes(bytes) {
    const n = Number(bytes || 0);
    if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(2)} MB`;
    if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${n} B`;
  }

  function formatCaptureMethod(method) {
    const normalized = String(method || "");
    if (normalized === "fetch") return "左侧预览 fetch";
    if (normalized === "xhr") return "左侧预览 XHR";
    if (normalized === "createObjectURL") return "页面 Blob URL";
    if (normalized === "manual") return "手动选择 PDF";
    return "左侧预览";
  }

  function renderStatusIcon(tone, phase) {
    if (phase === "import" || phase === "reading") return renderIcon("loader");
    if (tone === "success") return renderIcon("check");
    if (tone === "warn") return renderIcon("alert");
    if (tone === "error") return renderIcon("x");
    return renderIcon("clock");
  }

  function renderStepIcon(status) {
    if (status === "done") return renderIcon("check");
    if (status === "failed") return renderIcon("x");
    if (status === "skipped") return renderIcon("minus");
    if (status === "active") return renderIcon("loader");
    return "";
  }

  function renderSectionIcon(status) {
    if (status === "ready") return renderIcon("upload");
    if (status === "failed") return renderIcon("alert");
    if (status === "skipped") return renderIcon("minus");
    return renderIcon("clock");
  }

  function renderIcon(name) {
    const icons = {
      alert: '<path d="M12 3.5 21 19H3L12 3.5Z"/><path d="M12 8.8v4.6"/><path d="M12 16.8h.01"/>',
      bank: '<path d="M3.5 9.2 12 4l8.5 5.2"/><path d="M5.5 10.5h13"/><path d="M7 10.5v6"/><path d="M12 10.5v6"/><path d="M17 10.5v6"/><path d="M5 18.5h14"/>',
      "chevron-down": '<path d="m7 10 5 5 5-5"/>',
      check: '<path d="m5 12.5 4.2 4.2L19 7"/>',
      clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
      "eye-off": '<path d="M3.5 12s3-5 8.5-5 8.5 5 8.5 5a14.9 14.9 0 0 1-2.2 2.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="m4 4 16 16"/>',
      file: '<path d="M7 3.5h6l4 4V20H7z"/><path d="M13 3.5V8h4"/><path d="M9.5 12h5"/><path d="M9.5 15h4"/>',
      info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
      list: '<path d="M8 6.5h11"/><path d="M8 12h11"/><path d="M8 17.5h11"/><path d="M4.5 6.5h.01"/><path d="M4.5 12h.01"/><path d="M4.5 17.5h.01"/>',
      loader: '<path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5"/><path d="M20.5 12a8.5 8.5 0 0 1-8.5 8.5"/><path d="M3.5 12A8.5 8.5 0 0 1 12 3.5"/>',
      minus: '<path d="M6.5 12h11"/>',
      refresh: '<path d="M20 6v5h-5"/><path d="M4 18v-5h5"/><path d="M18.3 10A6.8 6.8 0 0 0 6.2 7.7L4 10"/><path d="M5.7 14a6.8 6.8 0 0 0 12.1 2.3L20 14"/>',
      confirmstruct: '<rect x="7.2" y="3.5" width="11.3" height="11.3" rx="2.4" fill="currentColor" stroke="none" opacity=".16"/><rect x="4.5" y="6.2" width="12.3" height="12.3" rx="2.7"/><path d="M10.2 9.2 11 11l1.8.8L11 12.6l-.8 1.8-.8-1.8-1.8-.8 1.8-.8.8-1.8Z" fill="currentColor" stroke="none"/><path d="m14.3 7.7.35.8.85.35-.85.35-.35.85-.35-.85-.85-.35.85-.35.35-.8Z" fill="currentColor" stroke="none"/><path d="M8.4 16.2h4.7"/>',
      stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
      table: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16"/><path d="M9 5v14"/><path d="M15 5v14"/>',
      target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3"/><path d="M12 18.5v3"/><path d="M2.5 12h3"/><path d="M18.5 12h3"/>',
      terminal: '<path d="m5 7 5 5-5 5"/><path d="M12 17h7"/>',
      upload: '<path d="M12 16V5"/><path d="m7.5 9.5 4.5-4.5 4.5 4.5"/><path d="M5 18.5h14"/>',
      x: '<path d="m7 7 10 10"/><path d="m17 7-10 10"/>'
    };
    return `<svg class="cs-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.info}</svg>`;
  }

  function getExtensionVersionLabel() {
    const version = globalThis.chrome?.runtime?.getManifest?.()?.version;
    return version ? `v${version}` : "";
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function escapeAttr(value) {
    return escapeHtml(value).replaceAll("`", "&#096;");
  }
})();
