// ========= Version =========
    const APP_VERSION = "v0.4.9";
    document.getElementById("versionPill").textContent = APP_VERSION;

    // ========= Header/Footer filter (ratio based) =========
    const A4_HEIGHT_BASE = 297;
    const FOOTER_Y_MAX_RATIO = 14 / A4_HEIGHT_BASE;
    const HEADER_Y_MIN_RATIO = 274 / A4_HEIGHT_BASE;

    // ========= Optional end truncation =========
    const END_MARKER_WINDOW = 80;
    const END_KEYS = {
      a: "特此回复",
      b: "银行经办人姓名:系统自动生成信息",
      c: "银行复核人姓名:系统自动生成信息"
    };
    const FOOTER_CUTOFF_Y_PT = 104;
    const NO_ITEM_TOKEN = "无此事项信息";
    const HEADER_TOKEN_MERGE_GAP = 18;
    const HEADER_SINGLE_CHAR_GAP = 40;
    const HEADER_COL_ASSIGN_PAD = 10;
    const ROW_MARK_X_PAD = 10;
    const SEQ_TOKEN_RE = /^\d{1,3}$/;
    const SEQ_LEFT_BAND_PT = 20;

    // ========= Bank Registry =========
    const DEFAULT_BANK_ID = "BOC";
    const BANK_REGISTRY = Object.create(null);

    function registerBankRule(rule) {
      if (!rule || !rule.id) {
        throw new Error("银行规则注册失败：缺少 id。");
      }
      BANK_REGISTRY[rule.id] = rule;
      const standardizer = window.__EBANK_TEMPLATE_HEADER_STANDARDIZER__ || null;
      if (
        standardizer &&
        typeof standardizer.registerBankAliases === "function" &&
        rule.templateColumnAliases &&
        typeof rule.templateColumnAliases === "object"
      ) {
        standardizer.registerBankAliases(rule.id, rule.templateColumnAliases);
      }
    }

    function getRegisteredBankRules() {
      return Object.values(BANK_REGISTRY).sort((a, b) => (b.detectPriority ?? 0) - (a.detectPriority ?? 0));
    }

    let currentBank = null;

    function getStrategy() {
      return BANK_REGISTRY[currentBank] || {
        id: currentBank || "",
        name: currentBank || "",
        sectionOrder: [],
        sectionDefs: []
      };
    }

    function createUnsupportedBankError() {
      const err = new Error("该银行暂未适配，请联系维护者配置银行规则。");
      err.code = "UNSUPPORTED_BANK";
      err.status = "UNSUPPORTED_BANK";
      return err;
    }


    // ========= DOM =========
    const fileInput = document.getElementById("fileInput");
    const clearBtn = document.getElementById("clearBtn");
    const reanalyzeBtn = document.getElementById("reanalyzeBtn");

    const dropZone = document.getElementById("dropZone");
    const emptyState = document.getElementById("emptyState");
    const viewerWrap = document.getElementById("viewerWrap");
    const errorBox = document.getElementById("errorBox");

    const fileNameEl = document.getElementById("fileName");
    let pdfFrame = document.getElementById("pdfFrame");
    if (pdfFrame) pdfFrame.style.colorScheme = "light";
    const openInNewTab = document.getElementById("openInNewTab");

    const convertStatus = document.getElementById("convertStatus");
    const progressText = document.getElementById("progressText");
    const progressBar = document.getElementById("progressBar");

    const sectionsPanel = document.getElementById("sectionsPanel");
    const sectionsList = document.getElementById("sectionsList");
    const sectionsPlaceholder = document.getElementById("sectionsPlaceholder");
    const shownCountEl = document.getElementById("shownCount");
    const totalCountEl = document.getElementById("totalCount");
    const hiddenCountEl = document.getElementById("hiddenCount");
    const exportAllSectionsBtn = document.getElementById("exportAllSectionsBtn");

    // ========= State =========
    let pdfDoc = null;
    let totalPages = 0;
    let pdfObjectUrl = null;
    let pdfSourceBlob = null;
    let currentPdfNamePrefix = "";

    // flatLines: {page,y,text,norm,tokens:[{x,w,xMid,text}]}
    let flatLines = [];
    let pageArtifacts = new Map();

    // sections: Map(id -> sectionState)
    let sections = new Map();
    let expandedIds = new Set();
    let truncatedByEndMarker = false;
    let filterStats = { total: 0, kept: 0, header: 0, footer: 0 };
    const GLOBAL_FILL_MARK_NORM = normalizeText("该客户在我行的抵（质）押品/担保人：");

    // ========= Theme =========
    function updateThemeColor(bank) {
      const root = document.documentElement;

      let colors = {
        accent: "#1B365D",
        soft: "#E9ECE5"
      };

      if (bank === "CCB") {
        colors = {
          accent: "#1E5FD9",
          soft: "#E7ECF7"
        };
      } else if (bank === "BOC") {
        colors = {
          accent: "#A83A32",
          soft: "#EFE2DD"
        };
      } else if (bank === "CMB") {
        colors = {
          accent: "#A2462E",
          soft: "#F0E4D5"
        };
      } else if (bank === "ICBC") {
        colors = {
          accent: "#9D2832",
          soft: "#EFE0DC"
        };
      }

      root.style.setProperty("--kami-bank-accent", colors.accent);
      root.style.setProperty("--kami-bank-soft", colors.soft);
    }

    // ========= Liquid glass pointer light =========
    const KAMI_LIQUID_POINTER_SELECTOR = [
      ".kami-brand",
      ".kami-status-card",
      ".kami-panel",
      ".app-button",
      ".btn-theme-secondary",
      ".counter-cluster",
      ".section-card",
      ".sections-placeholder__copy",
      ".empty-state",
      ".empty-state__mark"
    ].join(",");

    function bindKamiLiquidPointer(root = document) {
      const targets = [];
      if (root && typeof root.matches === "function" && root.matches(KAMI_LIQUID_POINTER_SELECTOR)) {
        targets.push(root);
      }
      if (root && typeof root.querySelectorAll === "function") {
        targets.push(...root.querySelectorAll(KAMI_LIQUID_POINTER_SELECTOR));
      }

      for (const element of targets) {
        if (element.__kamiLiquidPointerBound) continue;
        element.__kamiLiquidPointerBound = true;

        element.addEventListener("pointermove", (event) => {
          const rect = element.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const x = ((event.clientX - rect.left) / rect.width) * 100;
          const y = ((event.clientY - rect.top) / rect.height) * 100;
          element.style.setProperty("--kami-lg-x", `${x.toFixed(1)}%`);
          element.style.setProperty("--kami-lg-y", `${y.toFixed(1)}%`);
        });

        element.addEventListener("pointerleave", () => {
          element.style.setProperty("--kami-lg-x", "24%");
          element.style.setProperty("--kami-lg-y", "12%");
        });
      }
    }

    // ========= Utils =========
    function setError(message) {
      if (!message) {
        errorBox.textContent = "";
        if (errorBox.classList.contains("fade-hidden") === false) {
          errorBox.classList.add("fade-hidden");
        }
        return;
      }
      errorBox.textContent = message;
      errorBox.classList.remove("fade-hidden");
    }

    function humanErrorMessage(err) {
      if (!err) return "转换失败，出现未知错误";
      const name = err.name || "";
      if (name === "InvalidPDFException") return "无效 PDF：文件已损坏或不是标准 PDF。";
      if (name === "MissingPDFException") return "未找到 PDF 文件或文件读取失败。";
      if (name === "PasswordException") return "PDF 受密码保护或权限受限，无法读取。";
      if (name === "UnexpectedResponseException") return "加载 PDF 时出现权限或网络问题。";
      return err.message || err.toString();
    }

    function setUIEnabled(enabled) {
      reanalyzeBtn.disabled = !enabled;
    }

    function showSectionsList() {
      if (sectionsPlaceholder) sectionsPlaceholder.classList.add("fade-hidden");
      if (sectionsList) sectionsList.classList.remove("fade-hidden");
    }

    function showSectionsPlaceholder() {
      if (sectionsPlaceholder) sectionsPlaceholder.classList.remove("fade-hidden");
      if (sectionsList) sectionsList.classList.add("fade-hidden");
    }

    function setSectionsPlaceholderContent({ label = "Ready", message = "等待上传 PDF..." } = {}) {
      if (!sectionsPlaceholder) return;
      sectionsPlaceholder.innerHTML = `
        <div class="sections-placeholder__copy">
          <p class="kami-label">${escapeHtml(label)}</p>
          <p>${escapeHtml(message)}</p>
        </div>
      `;
    }

    function showSectionsProcessing(message = "正在识别标题...") {
      if (sectionsList) {
        sectionsList.innerHTML = "";
      }
      shownCountEl.textContent = "0";
      hiddenCountEl.textContent = "0";
      setSectionsPlaceholderContent({ label: "Processing", message });
      showSectionsPlaceholder();
    }

    function setProgress(done, total) {
      if (!total) {
        progressText.textContent = "-";
        progressBar.style.width = "0%";
        return;
      }
      const pct = Math.max(0, Math.min(100, Math.round((done / total) * 100)));
      progressText.textContent = `${pct}% (${done}/${total})`;
      progressBar.style.width = `${pct}%`;
    }

    function normalizeText(s) {
      if (!s) return "";
      return s
        .replace(/[\s\u3000]/g, "")
        .replace(/（/g, "(")
        .replace(/）/g, ")")
        .replace(/．/g, ".")
        .replace(/[－–—]/g, "-")
        .replace(/：/g, ":")
        .replace(/，/g, ",")
        .replace(/、/g, ",");
    }

    async function getRawPageText(pageNumber) {
      const page = await pdfDoc.getPage(pageNumber);
      const tc = await page.getTextContent();
      return tc.items.map(item => item?.str ?? "").join("");
    }

    function matchBankRuleByText(raw, rawNorm, matcherName) {
      for (const rule of getRegisteredBankRules()) {
        if (typeof rule[matcherName] === "function" && rule[matcherName](raw, rawNorm)) {
          return rule.id;
        }
      }
      return null;
    }

    async function detectBankByFirstPageText() {
      if (!pdfDoc) return null;
      const firstPageRaw = await getRawPageText(1);
      const firstPageNorm = normalizeText(firstPageRaw);
      const firstPageBank = matchBankRuleByText(firstPageRaw, firstPageNorm, "matchesFirstPage");
      if (firstPageBank) return firstPageBank;

      const hasDocumentMatcher = getRegisteredBankRules().some((rule) => typeof rule.matchesDocument === "function");
      if (!hasDocumentMatcher || !Number.isFinite(pdfDoc.numPages) || pdfDoc.numPages <= 1) return null;

      const pageTexts = [firstPageRaw];
      for (let pageNumber = 2; pageNumber <= pdfDoc.numPages; pageNumber++) {
        pageTexts.push(await getRawPageText(pageNumber));
      }
      const documentRaw = pageTexts.join("");
      const documentNorm = normalizeText(documentRaw);
      return matchBankRuleByText(documentRaw, documentNorm, "matchesDocument");
    }

    function escapeHtml(str) {
      return String(str)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
    }

    function dateToExcel(date) {
      const epoch = Date.UTC(1899, 11, 30);
      return (date.getTime() - epoch) / 86400000;
    }

    function analyzeCell(raw) {
      const text = String(raw ?? "").trim();
      if (!text) return { v: "", t: "s" };
      const percentMatch = text.match(/^(-?[\d.,]+)\s*%$/);
      if (percentMatch) {
        const num = parseFloat(percentMatch[1].replace(/,/g, ""));
        if (!Number.isNaN(num)) return { v: num / 100, t: "n", z: "0.00%" };
      }
      const currencyMatch = text.match(/^(￥|¥|CNY)\s*(-?[\d.,]+)(\.\d+)?$/i);
      if (currencyMatch) {
        const num = parseFloat((currencyMatch[2] + (currencyMatch[3] || "")).replace(/,/g, ""));
        if (!Number.isNaN(num)) return { v: num, t: "n", z: "#,##0.00" };
      }
      const plainNumber = text.match(/^-?[\d,]+(\.\d+)?$/);
      if (plainNumber && !/^0\d+/.test(text.replace(/,/g, ""))) {
        const num = parseFloat(text.replace(/,/g, ""));
        if (!Number.isNaN(num)) {
          return { v: num, t: "n", z: plainNumber[1] ? "0.00" : "0" };
        }
      }
      const date1 = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
      if (date1) {
        const y = parseInt(date1[1], 10);
        const m = parseInt(date1[2], 10);
        const d = parseInt(date1[3], 10);
        if (y >= 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          const dt = new Date(Date.UTC(y, m - 1, d));
          return { v: dateToExcel(dt), t: "n", z: "yyyy-mm-dd" };
        }
      }
      const date2 = text.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日$/);
      if (date2) {
        const y = parseInt(date2[1], 10);
        const m = parseInt(date2[2], 10);
        const d = parseInt(date2[3], 10);
        const dt = new Date(Date.UTC(y, m - 1, d));
        return { v: dateToExcel(dt), t: "n", z: "yyyy-mm-dd" };
      }
      return { v: text, t: "s" };
    }

    function isDashLineNorm(n) {
      if (!n) return false;
      if (n.length < 6) return false;
      if (/^-+$/.test(n)) return true;
      if (/^_+$/.test(n)) return true;
      // 一些 PDF 会抽成 “———” 类
      if (/^[\-—–－_]+$/.test(n)) return true;
      return false;
    }

    function isLikelyAccountContent(n) {
      if (!n) return false;
      if (!/\d{8,30}/.test(n)) return false;
      if (
        n.includes("账户类型") ||
        n.includes("账户名称") ||
        n.includes("是否存在冻结") ||
        n.includes("资金归集账户") ||
        /[A-Z]{3}/.test(n)
      ) {
        return true;
      }
      return false;
    }

    function isNoiseNorm(n) {
      if (!n) return true;
      if (isDashLineNorm(n)) return true;
      if (isLikelyAccountContent(n)) return false;
      if (/^编号[:：]/.test(n)) return true;
      if (n.includes("本页以下空白")) return true;
      if (n.includes("<PARSEDTEXTFORPAGE")) return true;
      // 页码：第 5 页/共 93 页
      if (/(第\s*\d+\s*页).*(共\s*\d+\s*页)/.test(n)) {
        if (!isLikelyAccountContent(n)) return true;
      }
      return false;
    }

    function hasTableHeaderSignals(sliceNorms) {
      const sigs = [
        "序号","银行账号","币种","利率","账户余额","起止日期",
        "票面金额","出票日","到期日","信用证金额","未使用金额","担保余额","担保到期日","担保金额"
      ];
      return sliceNorms.some(n => sigs.some(s => n.includes(s)));
    }

    function detectNoItemByOnlyWu(section, contentStartIdx) {
      const end = Math.min(section.endIndex ?? flatLines.length, flatLines.length);
      const start = Math.max(0, contentStartIdx ?? 0);
      if (end <= start) return true;

      const slice = flatLines.slice(start, end).map(x => x.norm).filter(Boolean);
      if (hasTableHeaderSignals(slice)) return false;

      const meaningful = slice.filter(n => !isNoiseNorm(n) && !n.includes(GLOBAL_FILL_MARK_NORM));
      if (meaningful.length === 0) return true;
      if (meaningful.every(n => n === "无")) return true;
      if (meaningful.length === 1 && meaningful[0] === "无") return true;
      return false;
    }

    function confirmEndMarker(flat, i) {
      if (!flat[i].norm.includes(END_KEYS.a)) return false;
      let acc = "";
      for (let j = i; j < Math.min(flat.length, i + END_MARKER_WINDOW); j++) {
        acc += flat[j].norm;
        if (acc.includes(END_KEYS.b) && acc.includes(END_KEYS.c)) return true;
      }
      return false;
    }

    function findEndMarkerIndex(flat, searchFrom = 0) {
      for (let i = searchFrom; i < flat.length; i++) {
        if (confirmEndMarker(flat, i)) return i;
      }
      return null;
    }

    const STAMP_TEXT_KEYWORDS = [
      normalizeText("电子业务专用章"),
      normalizeText("业务专用章"),
      normalizeText("资产业务专用章")
    ];

    function getPdfTextRotationDeg(itemTransform) {
      if (!Array.isArray(itemTransform) || itemTransform.length < 2) return 0;
      return Math.round(Math.atan2(Number(itemTransform[1]) || 0, Number(itemTransform[0]) || 1) * 180 / Math.PI);
    }

    function isStampLikeTextItem(item) {
      const str = String(item?.str ?? "").trim();
      if (!str) return false;
      const norm = normalizeText(str);
      if (STAMP_TEXT_KEYWORDS.some((keyword) => keyword && norm.includes(keyword))) return true;
      if ((currentBank === "CMB" || currentBank === "ICBC") && /^[A-Z0-9]{8}$/.test(str)) {
        const fontScale = Math.max(
          Math.abs(Number(item?.transform?.[0]) || 0),
          Math.abs(Number(item?.transform?.[3]) || 0),
          Math.abs(Number(item?.height) || 0)
        );
        if (fontScale >= 12.5) return true;
      }
      const angle = getPdfTextRotationDeg(item?.transform);
      if (Math.abs(angle) >= 8 && Math.abs(Math.abs(angle) - 90) >= 8) return true;
      return false;
    }

    function shouldKeepPdfTextItemByBoundary(yView, pageHeightView, item, pageHeightPdfUnits) {
      const strat = getStrategy();
      if (strat.lineFilterCoordinate === "viewport-top") {
        if (!shouldKeepPdfItemByViewportFilter(yView, pageHeightView)) return false;
      } else {
        const yPdf = Array.isArray(item?.transform) ? item.transform[5] : null;
        if (!shouldKeepPdfItemByPageFilter(yPdf, pageHeightPdfUnits)) return false;
      }
      return true;
    }

    function shouldKeepPdfTextItem(item, yView, pageHeightView, pageHeightPdfUnits) {
      if (!shouldKeepPdfTextItemByBoundary(yView, pageHeightView, item, pageHeightPdfUnits)) return false;
      if (isStampLikeTextItem(item)) return false;
      return true;
    }

    function shouldPreserveFilteredLineAsSectionTitle(norm) {
      const strat = getStrategy();
      if (!strat?.preserveFilteredSectionTitleLines) return false;
      const n = norm || "";
      if (!n || isNoiseNorm(n)) return false;
      return (strat.sectionDefs || []).some((def) => def?.re && def.re.test(n));
    }

    function readPdfRgbColor(args) {
      if (args == null) return null;
      if (Array.isArray(args)) {
        if (args.length < 3) return null;
        return [Number(args[0]) || 0, Number(args[1]) || 0, Number(args[2]) || 0];
      }
      const values = [Number(args[0]), Number(args[1]), Number(args[2])];
      if (values.some((value) => !Number.isFinite(value))) return null;
      return values;
    }

    function isLikelyGridStrokeColor(rgb) {
      if (!rgb) return true;
      const [r, g, b] = rgb;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (max <= 0.2) return true;
      if ((max - min) <= 0.08) return true;
      if (r >= 0.5 && r > g + 0.15 && r > b + 0.15) return false;
      return true;
    }

    // ========= PDF text => lines (header/footer filtered, ratio-based) =========
    function buildLinesFromTextContent(textContent, viewport, pageHeightPdfUnits) {
      const buckets = new Map();

      for (const item of textContent.items) {
        const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
        const x = tx[4];
        const y = tx[5];
        const str = item.str ?? "";
        if (!str.trim()) continue;
        filterStats.total++;
        if (isStampLikeTextItem(item)) continue;
        const keepByBoundary = shouldKeepPdfTextItemByBoundary(y, viewport.height, item, pageHeightPdfUnits);

        const w = Number(item.width);
        const wSafe = Number.isFinite(w) && w > 0 ? w : 0;

        const yKey = Math.round(y / 2) * 2;
        if (!buckets.has(yKey)) buckets.set(yKey, []);
        buckets.get(yKey).push({ x, y, str, w: wSafe, keepByBoundary });
      }

      const lines = [];
      const yKeys = Array.from(buckets.keys()).sort((a,b) => a-b);
      for (const yKey of yKeys) {
        const items = buckets.get(yKey).sort((a,b) => a.x - b.x);

        const tokens = items.map(it => {
          const xMid = it.w ? (it.x + it.w / 2) : it.x;
          return { x: it.x, w: it.w, xMid, text: it.str };
        });

        const text = tokens.map(t => t_toggle_safe(t.text)).join("");
        const norm = normalizeText(text);
        const hasBoundaryKeptItem = items.some((item) => item.keepByBoundary);
        if (!hasBoundaryKeptItem && !shouldPreserveFilteredLineAsSectionTitle(norm)) continue;
        filterStats.kept += hasBoundaryKeptItem
          ? items.filter((item) => item.keepByBoundary).length
          : items.length;

        let yAvg = 0;
        for (const it of items) yAvg += it.y;
        yAvg = yAvg / items.length;

        lines.push({ y: yAvg, text, norm, tokens });
      }
      return lines;

      function t_toggle_safe(s) { return (s == null ? "" : String(s)); }
    }

    function shouldKeepPdfItemByPageFilter(yPdf, pageHeightPdfUnits) {
      const strat = getStrategy();
      const footerCutoffYPt = getFooterCutoffYPt();
      const pageHeight = Number(pageHeightPdfUnits);
      const footerMax = (Number.isFinite(pageHeight) && pageHeight > 0) ? (pageHeight * FOOTER_Y_MAX_RATIO) : null;
      const headerMin = (Number.isFinite(pageHeight) && pageHeight > 0) ? (pageHeight * HEADER_Y_MIN_RATIO) : null;

      if (typeof yPdf !== "number" || !Number.isFinite(yPdf)) return true;

      if (strat.lineFilterMode === "footer-only") {
        return yPdf >= footerCutoffYPt;
      }
      if (footerMax != null && headerMin != null) {
        if (yPdf < footerMax) return false;
        if (yPdf > headerMin) return false;
      }
      return true;
    }

    function shouldKeepPdfItemByViewportFilter(yView, pageHeightView) {
      const strat = getStrategy();
      const footerCutoffYPt = getFooterCutoffYPt();
      const pageHeight = Number(pageHeightView);
      const headerMax = (Number.isFinite(pageHeight) && pageHeight > 0)
        ? (pageHeight * (1 - HEADER_Y_MIN_RATIO))
        : null;
      const footerMin = (Number.isFinite(pageHeight) && pageHeight > 0)
        ? (pageHeight * (1 - FOOTER_Y_MAX_RATIO))
        : null;

      if (typeof yView !== "number" || !Number.isFinite(yView)) return true;

      if (strat.lineFilterMode === "footer-only") {
        return yView <= (pageHeight - footerCutoffYPt);
      }
      if (headerMax != null && yView < headerMax) return false;
      if (footerMin != null && yView > footerMin) return false;
      return true;
    }

    function buildTextItemsFromTextContent(textContent, viewport, pageHeightPdfUnits) {
      const items = [];
      for (const item of textContent.items || []) {
        const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
        const x = Number(tx[4]) || 0;
        const y = Number(tx[5]) || 0;
        const str = item?.str ?? "";
        if (!str.trim()) continue;
        if (!shouldKeepPdfTextItem(item, y, viewport.height, pageHeightPdfUnits)) continue;
        const wRaw = Number(item.width);
        const width = Number.isFinite(wRaw) && wRaw > 0 ? wRaw : Math.max(1, Math.hypot(Number(tx[0]) || 0, Number(tx[1]) || 0));
        const heightFromMatrix = Math.hypot(Number(tx[2]) || 0, Number(tx[3]) || 0);
        const hRaw = Number(item.height);
        const height = Math.max(1, Number.isFinite(heightFromMatrix) && heightFromMatrix > 0 ? heightFromMatrix : (Number.isFinite(hRaw) && hRaw > 0 ? hRaw : 10));
        const left = x;
        const right = x + width;
        const bottom = y;
        const top = y - height;
        items.push({
          text: str,
          norm: normalizeText(str),
          x: left,
          y: top,
          width,
          height,
          left,
          right,
          top,
          bottom,
          midX: (left + right) / 2,
          midY: (top + bottom) / 2
        });
      }
      return items;
    }

    function identityMatrix2D() {
      return [1, 0, 0, 1, 0, 0];
    }

    function applyMatrixToPoint(matrix, x, y) {
      return {
        x: matrix[0] * x + matrix[2] * y + matrix[4],
        y: matrix[1] * x + matrix[3] * y + matrix[5]
      };
    }

    function appendPathLineSegment(target, matrix, x1, y1, x2, y2, lineWidth) {
      const p1 = applyMatrixToPoint(matrix, x1, y1);
      const p2 = applyMatrixToPoint(matrix, x2, y2);
      const scale = Math.sqrt(Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2])) || 1;
      target.push({
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        lineWidth: Math.abs(Number(lineWidth) || 1) * scale
      });
    }

    function buildPathLineSegments(args, matrix, lineWidth) {
      const ops = Array.isArray(args?.[0]) ? args[0] : [];
      const coords = Array.isArray(args?.[1]) ? args[1] : [];
      const out = [];
      const OPS = pdfjsLib?.OPS || {};
      const MOVE_TO = OPS.moveTo ?? 13;
      const LINE_TO = OPS.lineTo ?? 14;
      const CURVE_TO = OPS.curveTo ?? 15;
      const CURVE_TO2 = OPS.curveTo2 ?? 16;
      const CURVE_TO3 = OPS.curveTo3 ?? 17;
      const CLOSE_PATH = OPS.closePath ?? 18;
      const RECTANGLE = OPS.rectangle ?? 19;

      let ci = 0;
      let currentPoint = null;
      let subPathStart = null;

      for (const op of ops) {
        if (op === MOVE_TO) {
          currentPoint = { x: Number(coords[ci]) || 0, y: Number(coords[ci + 1]) || 0 };
          subPathStart = currentPoint;
          ci += 2;
          continue;
        }

        if (op === LINE_TO) {
          const nextPoint = { x: Number(coords[ci]) || 0, y: Number(coords[ci + 1]) || 0 };
          ci += 2;
          if (currentPoint) {
            appendPathLineSegment(out, matrix, currentPoint.x, currentPoint.y, nextPoint.x, nextPoint.y, lineWidth);
          }
          currentPoint = nextPoint;
          continue;
        }

        if (op === RECTANGLE) {
          const x = Number(coords[ci]) || 0;
          const y = Number(coords[ci + 1]) || 0;
          const w = Number(coords[ci + 2]) || 0;
          const h = Number(coords[ci + 3]) || 0;
          ci += 4;
          appendPathLineSegment(out, matrix, x, y, x + w, y, lineWidth);
          appendPathLineSegment(out, matrix, x + w, y, x + w, y + h, lineWidth);
          appendPathLineSegment(out, matrix, x + w, y + h, x, y + h, lineWidth);
          appendPathLineSegment(out, matrix, x, y + h, x, y, lineWidth);
          currentPoint = { x, y };
          subPathStart = currentPoint;
          continue;
        }

        if (op === CLOSE_PATH) {
          if (currentPoint && subPathStart) {
            appendPathLineSegment(out, matrix, currentPoint.x, currentPoint.y, subPathStart.x, subPathStart.y, lineWidth);
            currentPoint = subPathStart;
          }
          continue;
        }

        if (op === CURVE_TO) {
          ci += 6;
          currentPoint = { x: Number(coords[ci - 2]) || 0, y: Number(coords[ci - 1]) || 0 };
          continue;
        }
        if (op === CURVE_TO2) {
          ci += 4;
          currentPoint = { x: Number(coords[ci - 2]) || 0, y: Number(coords[ci - 1]) || 0 };
          continue;
        }
        if (op === CURVE_TO3) {
          ci += 4;
          currentPoint = { x: Number(coords[ci - 2]) || 0, y: Number(coords[ci - 1]) || 0 };
          continue;
        }
      }

      return out;
    }

    function extractGridLinesFromOperatorList(operatorList, viewport) {
      const OPS = pdfjsLib?.OPS || {};
      const SAVE = OPS.save ?? 10;
      const RESTORE = OPS.restore ?? 11;
      const TRANSFORM = OPS.transform ?? 12;
      const SET_LINE_WIDTH = OPS.setLineWidth ?? 2;
      const SET_STROKE_RGB_COLOR = OPS.setStrokeRGBColor ?? 58;
      const CONSTRUCT_PATH = OPS.constructPath ?? 91;
      const STROKE = OPS.stroke ?? 20;
      const CLOSE_STROKE = OPS.closeStroke ?? 21;
      const FILL = OPS.fill ?? 22;
      const EO_FILL = OPS.eoFill ?? 23;
      const FILL_STROKE = OPS.fillStroke ?? 24;
      const EO_FILL_STROKE = OPS.eoFillStroke ?? 25;
      const CLOSE_FILL_STROKE = OPS.closeFillStroke ?? 26;
      const CLOSE_EO_FILL_STROKE = OPS.closeEOFillStroke ?? 27;
      const END_PATH = OPS.endPath ?? 28;
      const CLIP = OPS.clip ?? 29;
      const EO_CLIP = OPS.eoClip ?? 30;

      const baseMatrix = Array.isArray(viewport?.transform) && viewport.transform.length === 6
        ? viewport.transform.slice()
        : identityMatrix2D();
      let currentMatrix = baseMatrix.slice();
      let currentLineWidth = 1;
      let currentStrokeColor = null;
      const matrixStack = [];
      const lineWidthStack = [];
      const strokeColorStack = [];
      let pendingSegments = [];
      const allSegments = [];

      const fnArray = operatorList?.fnArray || [];
      const argsArray = operatorList?.argsArray || [];

      for (let i = 0; i < fnArray.length; i++) {
        const fn = fnArray[i];
        const args = argsArray[i];

        if (fn === SAVE) {
          matrixStack.push(currentMatrix.slice());
          lineWidthStack.push(currentLineWidth);
          strokeColorStack.push(currentStrokeColor ? currentStrokeColor.slice() : null);
          continue;
        }
        if (fn === RESTORE) {
          currentMatrix = matrixStack.pop() || baseMatrix.slice();
          currentLineWidth = lineWidthStack.pop() ?? 1;
          currentStrokeColor = strokeColorStack.pop() || null;
          continue;
        }
        if (fn === TRANSFORM) {
          currentMatrix = pdfjsLib.Util.transform(currentMatrix, args);
          continue;
        }
        if (fn === SET_LINE_WIDTH) {
          currentLineWidth = Math.abs(Number(Array.isArray(args) ? args[0] : args) || 1);
          continue;
        }
        if (fn === SET_STROKE_RGB_COLOR) {
          currentStrokeColor = readPdfRgbColor(args);
          continue;
        }
        if (fn === CONSTRUCT_PATH) {
          pendingSegments = buildPathLineSegments(args, currentMatrix, currentLineWidth);
          continue;
        }
        if (fn === STROKE || fn === CLOSE_STROKE) {
          if (pendingSegments.length && isLikelyGridStrokeColor(currentStrokeColor)) {
            allSegments.push(...pendingSegments);
          }
          pendingSegments = [];
          continue;
        }
        if (
          fn === FILL || fn === EO_FILL || fn === FILL_STROKE || fn === EO_FILL_STROKE ||
          fn === CLOSE_FILL_STROKE || fn === CLOSE_EO_FILL_STROKE
        ) {
          if (pendingSegments.length > 0) {
            let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
            for (const seg of pendingSegments) {
              minX = Math.min(minX, seg.x1, seg.x2);
              maxX = Math.max(maxX, seg.x1, seg.x2);
              minY = Math.min(minY, seg.y1, seg.y2);
              maxY = Math.max(maxY, seg.y1, seg.y2);
            }
            const width = maxX - minX;
            const height = maxY - minY;
            if (width >= Math.max(16, height * 4) && height <= 8) {
              allSegments.push({ x1: minX, y1: minY + height / 2, x2: maxX, y2: minY + height / 2, lineWidth: height });
            } else if (height >= Math.max(16, width * 4) && width <= 8) {
              allSegments.push({ x1: minX + width / 2, y1: minY, x2: minX + width / 2, y2: maxY, lineWidth: width });
            } else if (fn === FILL_STROKE || fn === EO_FILL_STROKE || fn === CLOSE_FILL_STROKE || fn === CLOSE_EO_FILL_STROKE) {
              if (isLikelyGridStrokeColor(currentStrokeColor)) {
                allSegments.push(...pendingSegments);
              }
            }
          }
          pendingSegments = [];
          continue;
        }

        if (fn === END_PATH || fn === CLIP || fn === EO_CLIP) {
          pendingSegments = [];
          continue;
        }
      }

      const horizontal = [];
      const vertical = [];
      for (const segment of allSegments) {
        const dx = segment.x2 - segment.x1;
        const dy = segment.y2 - segment.y1;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);
        if (absDx < 0.5 && absDy < 0.5) continue;

        if (absDy <= Math.max(1.5, segment.lineWidth + 1) && absDx >= 8) {
          horizontal.push({
            x1: Math.min(segment.x1, segment.x2),
            x2: Math.max(segment.x1, segment.x2),
            y1: (segment.y1 + segment.y2) / 2,
            y2: (segment.y1 + segment.y2) / 2,
            lineWidth: segment.lineWidth
          });
          continue;
        }

        if (absDx <= Math.max(1.5, segment.lineWidth + 1) && absDy >= 8) {
          vertical.push({
            x1: (segment.x1 + segment.x2) / 2,
            x2: (segment.x1 + segment.x2) / 2,
            y1: Math.min(segment.y1, segment.y2),
            y2: Math.max(segment.y1, segment.y2),
            lineWidth: segment.lineWidth
          });
        }
      }

      return { horizontal, vertical };
    }

    function clusterLinePositions(segments, axis, tolerance) {
      const items = [];
      for (const segment of segments || []) {
        const pos = axis === "horizontal"
          ? (segment.y1 + segment.y2) / 2
          : (segment.x1 + segment.x2) / 2;
        const start = axis === "horizontal"
          ? Math.min(segment.x1, segment.x2)
          : Math.min(segment.y1, segment.y2);
        const end = axis === "horizontal"
          ? Math.max(segment.x1, segment.x2)
          : Math.max(segment.y1, segment.y2);
        const span = end - start;
        if (!Number.isFinite(pos) || span <= 0) continue;
        items.push({ pos, start, end, span });
      }
      items.sort((a, b) => a.pos - b.pos);

      const clusters = [];
      for (const item of items) {
        const last = clusters[clusters.length - 1];
        if (!last || Math.abs(item.pos - last.pos) > tolerance) {
          clusters.push({
            pos: item.pos,
            start: item.start,
            end: item.end,
            totalSpan: item.span,
            weightedPos: item.pos * item.span,
            count: 1
          });
          continue;
        }
        last.start = Math.min(last.start, item.start);
        last.end = Math.max(last.end, item.end);
        last.totalSpan += item.span;
        last.weightedPos += item.pos * item.span;
        last.count += 1;
        last.pos = last.weightedPos / Math.max(last.totalSpan, 1);
      }
      return clusters.map((cluster) => ({
        pos: cluster.pos,
        start: cluster.start,
        end: cluster.end,
        span: cluster.end - cluster.start,
        count: cluster.count
      }));
    }

    function mergeGridLineRuns(segments, axis, positionTolerance, gapTolerance) {
      const normalized = [];
      for (const segment of segments || []) {
        const pos = axis === "horizontal"
          ? (segment.y1 + segment.y2) / 2
          : (segment.x1 + segment.x2) / 2;
        const start = axis === "horizontal"
          ? Math.min(segment.x1, segment.x2)
          : Math.min(segment.y1, segment.y2);
        const end = axis === "horizontal"
          ? Math.max(segment.x1, segment.x2)
          : Math.max(segment.y1, segment.y2);
        const span = end - start;
        if (!Number.isFinite(pos) || !Number.isFinite(start) || !Number.isFinite(end) || span <= 0) continue;
        normalized.push({ pos, start, end, span });
      }
      normalized.sort((a, b) => {
        if (Math.abs(a.pos - b.pos) > positionTolerance) return a.pos - b.pos;
        return a.start - b.start;
      });

      const groups = [];
      for (const item of normalized) {
        const last = groups[groups.length - 1];
        if (!last || Math.abs(item.pos - last.pos) > positionTolerance) {
          groups.push({
            pos: item.pos,
            weightedPos: item.pos * item.span,
            totalSpan: item.span,
            segments: [{ start: item.start, end: item.end, span: item.span }]
          });
          continue;
        }
        last.weightedPos += item.pos * item.span;
        last.totalSpan += item.span;
        last.pos = last.weightedPos / Math.max(last.totalSpan, 1);
        last.segments.push({ start: item.start, end: item.end, span: item.span });
      }

      const runs = [];
      for (const group of groups) {
        const ordered = group.segments.slice().sort((a, b) => a.start - b.start);
        let current = null;
        for (const segment of ordered) {
          if (!current) {
            current = { pos: group.pos, start: segment.start, end: segment.end };
            continue;
          }
          if (segment.start - current.end <= gapTolerance) {
            current.end = Math.max(current.end, segment.end);
            continue;
          }
          runs.push({
            pos: current.pos,
            start: current.start,
            end: current.end,
            span: current.end - current.start
          });
          current = { pos: group.pos, start: segment.start, end: segment.end };
        }
        if (current) {
          runs.push({
            pos: current.pos,
            start: current.start,
            end: current.end,
            span: current.end - current.start
          });
        }
      }

      return runs.sort((a, b) => {
        if (Math.abs(a.pos - b.pos) > positionTolerance) return a.pos - b.pos;
        return a.start - b.start;
      });
    }

    function lineRunsIntersect(horizontalRun, verticalRun, tolerance) {
      if (!horizontalRun || !verticalRun) return false;
      return (
        verticalRun.pos >= horizontalRun.start - tolerance &&
        verticalRun.pos <= horizontalRun.end + tolerance &&
        horizontalRun.pos >= verticalRun.start - tolerance &&
        horizontalRun.pos <= verticalRun.end + tolerance
      );
    }

    function detectGridTablesOnPage(pageNo, options = {}) {
      const artifact = pageArtifacts.get(pageNo);
      if (!artifact) return [];

      const mergeTolerance = Math.max(1, Number(options.mergeTolerance ?? 5) || 5);
      const gapTolerance = Math.max(2, Number(options.lineGapTolerance ?? Math.max(mergeTolerance * 2, 8)) || Math.max(mergeTolerance * 2, 8));
      const minHorizontalSpan = Math.max(16, Number(options.minHorizontalSpan ?? 24) || 24);
      const minVerticalSpan = Math.max(10, Number(options.minVerticalSpan ?? 14) || 14);
      const minBoundaryGap = Math.max(4, Number(options.minBoundaryGap ?? Math.max(mergeTolerance + 1, 8)) || Math.max(mergeTolerance + 1, 8));
      const minTableWidth = Math.max(48, Number(options.minTableWidth ?? 90) || 90);
      const minTableHeight = Math.max(24, Number(options.minTableHeight ?? 40) || 40);
      const scanTop = Math.max(0, Number(options.scanTop ?? 0) || 0);
      const scanBottom = Math.min(
        artifact.height || Number.MAX_SAFE_INTEGER,
        Number(options.scanBottom ?? (artifact.height || Number.MAX_SAFE_INTEGER)) || (artifact.height || Number.MAX_SAFE_INTEGER)
      );
      if (scanBottom <= scanTop) return [];

      const horizontalRuns = mergeGridLineRuns(
        artifact.horizontalLines.filter((line) => {
          const y = (line.y1 + line.y2) / 2;
          return Math.abs(line.x2 - line.x1) >= minHorizontalSpan && y >= scanTop - mergeTolerance && y <= scanBottom + mergeTolerance;
        }),
        "horizontal",
        mergeTolerance,
        gapTolerance
      );
      const verticalRuns = mergeGridLineRuns(
        artifact.verticalLines
          .map((line) => ({
            x1: line.x1,
            x2: line.x2,
            y1: Math.max(Math.min(line.y1, line.y2), scanTop - mergeTolerance),
            y2: Math.min(Math.max(line.y1, line.y2), scanBottom + mergeTolerance),
            lineWidth: line.lineWidth
          }))
          .filter((line) => Math.abs(line.y2 - line.y1) >= minVerticalSpan),
        "vertical",
        mergeTolerance,
        gapTolerance
      );
      if (horizontalRuns.length < 2 || verticalRuns.length < 2) return [];

      const nodeKeys = [];
      const adjacency = new Map();
      function ensureNode(key) {
        if (adjacency.has(key)) return;
        adjacency.set(key, new Set());
        nodeKeys.push(key);
      }

      for (let i = 0; i < horizontalRuns.length; i++) ensureNode(`h:${i}`);
      for (let i = 0; i < verticalRuns.length; i++) ensureNode(`v:${i}`);

      for (let hi = 0; hi < horizontalRuns.length; hi++) {
        const hRun = horizontalRuns[hi];
        for (let vi = 0; vi < verticalRuns.length; vi++) {
          const vRun = verticalRuns[vi];
          if (!lineRunsIntersect(hRun, vRun, gapTolerance)) continue;
          adjacency.get(`h:${hi}`).add(`v:${vi}`);
          adjacency.get(`v:${vi}`).add(`h:${hi}`);
        }
      }

      const visited = new Set();
      const tables = [];
      for (const key of nodeKeys) {
        if (visited.has(key)) continue;
        visited.add(key);
        const queue = [key];
        const componentHorizontal = [];
        const componentVertical = [];

        while (queue.length) {
          const current = queue.shift();
          if (current.startsWith("h:")) {
            componentHorizontal.push(horizontalRuns[Number(current.slice(2))]);
          } else if (current.startsWith("v:")) {
            componentVertical.push(verticalRuns[Number(current.slice(2))]);
          }

          for (const neighbor of adjacency.get(current) || []) {
            if (visited.has(neighbor)) continue;
            visited.add(neighbor);
            queue.push(neighbor);
          }
        }

        if (componentHorizontal.length < 2 || componentVertical.length < 2) continue;
        const rowBounds = compressGridBounds(componentHorizontal.map((run) => run.pos), minBoundaryGap);
        const colBounds = compressGridBounds(componentVertical.map((run) => run.pos), minBoundaryGap);
        if (rowBounds.length < 2 || colBounds.length < 2) continue;

        const top = rowBounds[0];
        const bottom = rowBounds[rowBounds.length - 1];
        const left = colBounds[0];
        const right = colBounds[colBounds.length - 1];
        if ((right - left) < minTableWidth || (bottom - top) < minTableHeight) continue;

        tables.push({
          page: pageNo,
          top,
          bottom,
          left,
          right,
          rowBounds,
          colBounds,
          horizontalRuns: componentHorizontal.slice().sort((a, b) => a.pos - b.pos),
          verticalRuns: componentVertical.slice().sort((a, b) => a.pos - b.pos)
        });
      }

      return tables.sort((a, b) => {
        if (Math.abs(a.top - b.top) > mergeTolerance) return a.top - b.top;
        return a.left - b.left;
      });
    }

    function joinGridCellText(items) {
      const sorted = (items || []).slice().sort((a, b) => {
        if (Math.abs(a.midY - b.midY) > 2) return a.midY - b.midY;
        return a.midX - b.midX;
      });
      let out = "";
      for (const item of sorted) {
        const text = String(item?.text ?? "").trim();
        if (!text) continue;
        out += text;
      }
      return out.trim();
    }

    function getWeightedTextCharWidth(ch) {
      if (!ch) return 0;
      if (/\s/.test(ch)) return 0.45;
      return /[\u3400-\u9fff\uff00-\uffef]/.test(ch) ? 2 : 1;
    }

    function splitTextItemByColumnBounds(item, colBounds) {
      const text = String(item?.text ?? "");
      if (!text || !Array.isArray(colBounds) || colBounds.length < 3) return [item];
      const left = Number(item.left ?? item.x);
      const right = Number(item.right ?? (left + item.width));
      if (!Number.isFinite(left) || !Number.isFinite(right) || right <= left) return [item];

      const startCol = upperBound(colBounds, left + 0.5) - 1;
      const endCol = upperBound(colBounds, right - 0.5) - 1;
      if (startCol === endCol || startCol < 0 || endCol < 0) return [item];

      const chars = Array.from(text);
      const weights = chars.map(getWeightedTextCharWidth);
      const totalWeight = weights.reduce((sum, value) => sum + value, 0);
      if (totalWeight <= 0) return [item];

      const segments = [];
      let current = null;
      let cursor = 0;
      for (let i = 0; i < chars.length; i++) {
        const weight = weights[i];
        const charStartRatio = cursor / totalWeight;
        const charEndRatio = (cursor + weight) / totalWeight;
        const charMidX = left + ((charStartRatio + charEndRatio) / 2) * (right - left);
        let colIndex = upperBound(colBounds, charMidX) - 1;
        if (colIndex < 0) colIndex = 0;
        if (colIndex > colBounds.length - 2) colIndex = colBounds.length - 2;

        if (!current || current.colIndex !== colIndex) {
          current = {
            colIndex,
            text: "",
            left: left + charStartRatio * (right - left),
            right: left + charEndRatio * (right - left)
          };
          segments.push(current);
        }
        current.text += chars[i];
        current.right = left + charEndRatio * (right - left);
        cursor += weight;
      }

      return segments
        .map((segment) => {
          const segmentText = String(segment.text || "").trim();
          if (!segmentText) return null;
          return {
            ...item,
            text: segmentText,
            norm: normalizeText(segmentText),
            left: segment.left,
            right: segment.right,
            x: segment.left,
            width: Math.max(0, segment.right - segment.left),
            midX: (segment.left + segment.right) / 2
          };
        })
        .filter(Boolean);
    }

    function splitTextItemsByColumnBounds(items, colBounds) {
      const out = [];
      for (const item of items || []) {
        out.push(...splitTextItemByColumnBounds(item, colBounds));
      }
      return out;
    }

    function compressGridBounds(values, minGap) {
      const sorted = (values || []).slice().sort((a, b) => a - b);
      const out = [];
      for (const value of sorted) {
        if (!out.length) {
          out.push(value);
          continue;
        }
        const last = out[out.length - 1];
        if (Math.abs(value - last) < minGap) {
          out[out.length - 1] = (last + value) / 2;
        } else {
          out.push(value);
        }
      }
      return out;
    }

    function fitGridBoundsToExpectedColumns(bounds, expectedColumns) {
      if (!Array.isArray(expectedColumns) || !expectedColumns.length) return (bounds || []).slice();
      const targetCount = expectedColumns.length + 1;
      const fitted = (bounds || []).slice();
      if (fitted.length < 2) return fitted;

      while (fitted.length > targetCount && fitted.length > 2) {
        let minWidth = Infinity;
        let minIndex = -1;
        for (let i = 0; i < fitted.length - 1; i++) {
          const width = fitted[i + 1] - fitted[i];
          if (width < minWidth) {
            minWidth = width;
            minIndex = i;
          }
        }
        if (minIndex < 0) break;
        if (minIndex + 1 < fitted.length - 1) {
          fitted.splice(minIndex + 1, 1);
        } else {
          fitted.splice(minIndex, 1);
        }
      }
      return fitted;
    }

    function buildGridColumnsFromBounds(colBounds, expectedColumns) {
      if (Array.isArray(expectedColumns) && expectedColumns.length && colBounds.length === expectedColumns.length + 1) {
        return expectedColumns.slice();
      }
      const columns = [];
      for (let i = 0; i < colBounds.length - 1; i++) {
        columns.push(`COL_${i + 1}`);
      }
      return columns;
    }

    function resolveGridColumnBounds(pageNo, topY, bottomY, options = {}) {
      const artifact = pageArtifacts.get(pageNo);
      if (!artifact) return null;

      const bandPadding = Math.max(0, Number(options.bandPadding ?? 28) || 28);
      const minVerticalSpan = Math.max(10, Number(options.minVerticalSpan ?? 14) || 14);
      const mergeTolerance = Math.max(1, Number(options.mergeTolerance ?? 5) || 5);
      const minBoundaryGap = Math.max(4, Number(options.minBoundaryGap ?? Math.max(mergeTolerance + 1, 8)) || Math.max(mergeTolerance + 1, 8));

      const selectTop = Math.max(0, Math.min(topY, bottomY) - bandPadding);
      const selectBottom = Math.min(artifact.height || Number.MAX_SAFE_INTEGER, Math.max(topY, bottomY) + bandPadding);
      const bandHeight = Math.max(1, selectBottom - selectTop);
      const minVerticalOverlap = Math.max(minVerticalSpan, bandHeight * 0.15);

      const verticalSegments = artifact.verticalLines.filter((line) => {
        const segTop = Math.min(line.y1, line.y2);
        const segBottom = Math.max(line.y1, line.y2);
        const overlap = Math.min(segBottom, selectBottom) - Math.max(segTop, selectTop);
        return overlap >= minVerticalOverlap;
      });
      if (verticalSegments.length < 2) return null;

      let colBounds = compressGridBounds(
        clusterLinePositions(verticalSegments, "vertical", mergeTolerance).map((cluster) => cluster.pos),
        minBoundaryGap
      );
      if (colBounds.length < 2) return null;
      colBounds = fitGridBoundsToExpectedColumns(colBounds, options.expectedColumns);
      return colBounds.length >= 2 ? colBounds : null;
    }

    function assignLineTokensToGridColumns(tokens, colBounds) {
      const columns = Array.from({ length: Math.max(0, colBounds.length - 1) }, () => []);
      const sorted = (tokens || []).slice().sort((a, b) => {
        const ax = Number.isFinite(a.xMid) ? a.xMid : a.x;
        const bx = Number.isFinite(b.xMid) ? b.xMid : b.x;
        return ax - bx;
      });
      for (const token of sorted) {
        const text = String(token?.text ?? "").trim();
        if (!text) continue;
        const x = Number.isFinite(token.xMid) ? token.xMid : token.x;
        let index = upperBound(colBounds, x) - 1;
        if (index < 0) index = 0;
        if (index >= columns.length) index = columns.length - 1;
        if (index < 0) continue;
        columns[index].push(text);
      }
      return columns.map((parts) => parts.join("").trim());
    }

    function countNonEmptyGridCells(cells) {
      let count = 0;
      for (const cell of cells || []) {
        if (String(cell || "").trim()) count++;
      }
      return count;
    }

    function looksLikeExpectedGridHeader(cells, expectedColumns) {
      if (!Array.isArray(expectedColumns) || !expectedColumns.length) return false;
      const normalizedCells = (cells || []).map((cell) => normalizeText(cell || "")).filter(Boolean);
      if (!normalizedCells.length) return false;
      let hits = 0;
      for (const expected of expectedColumns) {
        const normalizedExpected = normalizeText(expected || "");
        if (!normalizedExpected) continue;
        if (normalizedCells.some((cell) => {
          if (cell === normalizedExpected || cell.includes(normalizedExpected)) return true;
          if (cell.length < 3) return false;
          return normalizedExpected.includes(cell);
        })) {
          hits++;
        }
      }
      return hits >= Math.max(2, Math.ceil(expectedColumns.length * 0.3));
    }

    function shouldStartNewGridRow(cells, currentRow, options = {}) {
      const nonEmpty = countNonEmptyGridCells(cells);
      const rowKeyColumns = Array.isArray(options.rowKeyColumns) ? options.rowKeyColumns : null;
      const newRowSignalColumns = Array.isArray(options.newRowSignalColumns) ? options.newRowSignalColumns : null;
      const requiredNewRowSignalCount = Math.max(1, Number(options.requiredNewRowSignalCount ?? 1) || 1);
      if (!currentRow) {
        if (!rowKeyColumns || !rowKeyColumns.length) return nonEmpty > 0;
        return rowKeyColumns.some((index) => String(cells[index] || "").trim() !== "");
      }
      if (nonEmpty === 0) return false;
      if (rowKeyColumns && rowKeyColumns.length) {
        const required = options.requireAllRowKeyColumns ? rowKeyColumns.length : 1;
        const hits = rowKeyColumns.filter((index) => String(cells[index] || "").trim() !== "").length;
        if (hits < required) return false;
        if (newRowSignalColumns && newRowSignalColumns.length) {
          const signalHits = newRowSignalColumns.filter((index) => String(cells[index] || "").trim() !== "").length;
          return signalHits >= requiredNewRowSignalCount;
        }
        return true;
      }
      const firstCell = String(cells[0] || "").trim();
      if (!firstCell) return nonEmpty >= Math.max(2, Number(options.minContinuationCellCount ?? 2));
      if (nonEmpty >= Math.max(2, Number(options.minNewRowCellCount ?? 2))) return true;
      return false;
    }

    function isLeadingContinuationGridRow(cells, options = {}) {
      const nonEmpty = countNonEmptyGridCells(cells);
      if (!nonEmpty) return false;
      if (looksLikeExpectedGridHeader(cells, options.expectedColumns || [])) return false;

      const rowKeyColumns = Array.isArray(options.rowKeyColumns) ? options.rowKeyColumns : null;
      if (!rowKeyColumns || !rowKeyColumns.length) return false;

      const requiredRowKeyHits = options.requireAllRowKeyColumns ? rowKeyColumns.length : 1;
      const rowKeyHits = rowKeyColumns.filter((index) => String(cells[index] || "").trim() !== "").length;
      if (rowKeyHits >= requiredRowKeyHits) return false;

      const newRowSignalColumns = Array.isArray(options.newRowSignalColumns) ? options.newRowSignalColumns : null;
      if (newRowSignalColumns && newRowSignalColumns.length) {
        const requiredSignalHits = Math.max(1, Number(options.requiredNewRowSignalCount ?? 1) || 1);
        const signalHits = newRowSignalColumns.filter((index) => String(cells[index] || "").trim() !== "").length;
        if (signalHits >= requiredSignalHits) return false;
      }

      return true;
    }

    function appendGridRowCells(targetRow, cells) {
      for (let i = 0; i < Math.max(targetRow.length, cells.length); i++) {
        const extra = String(cells[i] || "").trim();
        if (!extra) continue;
        targetRow[i] = targetRow[i] ? `${targetRow[i]}${extra}` : extra;
      }
      return targetRow;
    }

    function looksLikeGridDataRow(cells) {
      const nonEmpty = countNonEmptyGridCells(cells);
      if (!nonEmpty) return false;
      const joined = (cells || []).join("");
      if (/\d{6,}/.test(joined) || /\d{4}[\/\-\.年]\d{1,2}/.test(joined) || /[\d,]+\.\d+/.test(joined)) return true;
      const firstCell = String(cells?.[0] || "").trim();
      if (firstCell && nonEmpty >= 3) return true;
      return false;
    }

    const GRID_CURRENCY_VALUES = [
      "人民币", "美元", "欧元", "日元", "港币", "英镑", "澳元",
      "加元", "瑞士法郎", "新加坡元", "新西兰元"
    ];

    function getGridColumnRole(headerCell) {
      const normalized = normalizeText(headerCell || "");
      if (!normalized) return "generic";
      if (normalized.includes("币种")) return "currency";
      if (
        normalized.includes("日期") ||
        normalized.includes("到期日") ||
        normalized.includes("交收日") ||
        normalized.includes("购买日")
      ) {
        return "date";
      }
      if (
        normalized.includes("账号") ||
        normalized.includes("号码") ||
        normalized.includes("编号") ||
        normalized.includes("代码") ||
        normalized.includes("合约号") ||
        normalized.includes("信用证号")
      ) {
        return "identifier";
      }
      if (
        normalized.includes("余额") ||
        normalized.includes("金额") ||
        normalized.includes("净额") ||
        normalized.includes("份额") ||
        normalized.includes("数量") ||
        normalized.includes("净值") ||
        normalized.includes("利率") ||
        normalized.includes("汇率")
      ) {
        return "numeric";
      }
      if (
        normalized.startsWith("是否") ||
        normalized.includes("限制") ||
        normalized.includes("备注") ||
        normalized.includes("抵质押品") ||
        normalized.includes("担保")
      ) {
        return "flag";
      }
      if (
        normalized.includes("名称") ||
        normalized.includes("类型") ||
        normalized.includes("受益人") ||
        normalized.includes("机构") ||
        normalized.includes("类别")
      ) {
        return "text";
      }
      return "generic";
    }

    function scoreGridCellForHeader(value, headerCell) {
      const text = String(value || "").trim();
      if (!text) return 0;

      const normalizedText = normalizeText(text);
      const normalizedHeader = normalizeText(headerCell || "");
      let score = 1;

      if (normalizedHeader && normalizedText.includes(normalizedHeader)) {
        score -= normalizedText === normalizedHeader ? 4 : 3;
      }

      const role = getGridColumnRole(headerCell);
      if (role === "currency") {
        if (GRID_CURRENCY_VALUES.includes(text)) return score + 5;
        if (GRID_CURRENCY_VALUES.some((currency) => text.includes(currency))) return score + 1;
        if (text.length <= 2) return score - 2;
        return score - 1;
      }

      if (role === "date") {
        if (/^\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}$/.test(text)) return score + 5;
        if (/^\d{4}-$/.test(text) || /^\d{2}-\d{2}$/.test(text) || text === "--") return score - 1;
        return score + 1;
      }

      if (role === "identifier") {
        if (/^[A-Z0-9\-]{8,}$/i.test(text) || /^\d{8,}$/.test(text)) return score + 4;
        if (/^\d{1,7}$/.test(text)) return score - 2;
        return score + 1;
      }

      if (role === "numeric") {
        if (/^-?[\d,]+(?:\.\d+)?%?$/.test(text)) return score + 4;
        return score - 1;
      }

      if (role === "flag") {
        if (["是", "否", "无", "--", "不适用"].includes(text)) return score + 3;
        if (text.length >= 4) return score + 1;
        return score - 1;
      }

      if (role === "text") {
        if (text.length >= 4) return score + 2;
        if (text.length === 1) return score - 1;
      }

      return score;
    }

    function isPlaceholderGridCandidateCell(value) {
      const text = String(value || "").trim();
      if (!text) return true;
      const norm = normalizeText(text).replace(/[()]/g, "");
      if (!norm) return true;
      if (norm === "--" || norm === "不适用") return true;
      return /^无+$/.test(norm);
    }

    function scoreGridRowCandidate(row, header, options = {}) {
      if (!Array.isArray(row) || !row.length) return Number.NEGATIVE_INFINITY;
      if (looksLikeExpectedGridHeader(row, header)) return -100;

      let score = countNonEmptyGridCells(row) * 2;
      for (let i = 0; i < row.length; i++) {
        score += scoreGridCellForHeader(row[i], header?.[i]);
      }
      if (options.penalizeKeylessRows) {
        const rowKeyColumns = Array.isArray(options.rowKeyColumns) ? options.rowKeyColumns : [];
        if (rowKeyColumns.length) {
          const validKeyHits = rowKeyColumns.filter((index) => !isPlaceholderGridCandidateCell(row[index])).length;
          score += validKeyHits > 0 ? 6 : -6;
        }
        const newRowSignalColumns = Array.isArray(options.newRowSignalColumns) ? options.newRowSignalColumns : [];
        if (newRowSignalColumns.length) {
          const signalHits = newRowSignalColumns.filter((index) => !isPlaceholderGridCandidateCell(row[index])).length;
          if (signalHits === 0) score -= 2;
        }
      }
      return score;
    }

    function selectBestGridRowsCandidate(candidates, header, options = {}) {
      const preferredLabels = Array.isArray(options.rowSourcePreference) ? options.rowSourcePreference : [];
      let best = null;

      for (const candidate of candidates || []) {
        if (!candidate?.rows?.length) continue;
        const score = candidate.rows.reduce((sum, row) => sum + scoreGridRowCandidate(row, header, options), 0);
        const preferenceRank = preferredLabels.length ? preferredLabels.indexOf(candidate.label) : -1;
        const entry = {
          label: candidate.label,
          rows: candidate.rows.map((row) => row.slice()),
          score,
          rowCount: candidate.rows.length,
          preferenceRank: preferenceRank >= 0 ? preferenceRank : Number.MAX_SAFE_INTEGER
        };

        if (
          !best ||
          entry.score > best.score ||
          (entry.score === best.score && entry.preferenceRank < best.preferenceRank) ||
          (entry.score === best.score && entry.preferenceRank === best.preferenceRank && entry.rowCount > best.rowCount)
        ) {
          best = entry;
        }
      }

      return best;
    }

    function buildGridPageTable(pageNo, topY, bottomY, options = {}) {
      const artifact = pageArtifacts.get(pageNo);
      if (!artifact) return null;

      const bandPadding = Math.max(0, Number(options.bandPadding ?? 28) || 28);
      const minHorizontalSpan = Math.max(16, Number(options.minHorizontalSpan ?? 24) || 24);
      const minVerticalSpan = Math.max(10, Number(options.minVerticalSpan ?? 14) || 14);
      const minRowHeight = Math.max(6, Number(options.minRowHeight ?? 10) || 10);
      const mergeTolerance = Math.max(1, Number(options.mergeTolerance ?? 5) || 5);
      const minBoundaryGap = Math.max(4, Number(options.minBoundaryGap ?? Math.max(mergeTolerance + 1, 8)) || Math.max(mergeTolerance + 1, 8));

      const selectTop = Math.max(0, Math.min(topY, bottomY) - bandPadding);
      const selectBottom = Math.min(artifact.height || Number.MAX_SAFE_INTEGER, Math.max(topY, bottomY) + bandPadding);

      const horizontalSegments = artifact.horizontalLines.filter((line) => {
        const y = (line.y1 + line.y2) / 2;
        const span = Math.abs(line.x2 - line.x1);
        return y >= selectTop - mergeTolerance && y <= selectBottom + mergeTolerance && span >= minHorizontalSpan;
      });
      const verticalSegments = artifact.verticalLines.filter((line) => {
        const segTop = Math.min(line.y1, line.y2);
        const segBottom = Math.max(line.y1, line.y2);
        const span = segBottom - segTop;
        return segBottom >= selectTop - mergeTolerance && segTop <= selectBottom + mergeTolerance && span >= minVerticalSpan;
      });

      if (horizontalSegments.length < 2 || verticalSegments.length < 2) return null;

      let horizontalClusters = clusterLinePositions(horizontalSegments, "horizontal", mergeTolerance);
      let verticalClusters = clusterLinePositions(verticalSegments, "vertical", mergeTolerance);
      if (horizontalClusters.length < 2 || verticalClusters.length < 2) return null;

      const tableTop = horizontalClusters[0].pos;
      const tableBottom = horizontalClusters[horizontalClusters.length - 1].pos;
      const tableHeight = Math.max(1, tableBottom - tableTop);
      const minVerticalOverlap = Math.max(minVerticalSpan, tableHeight * 0.3);
      verticalClusters = verticalClusters.filter((cluster) => (cluster.end - cluster.start) >= minVerticalOverlap);
      if (verticalClusters.length < 2) return null;

      const tableLeft = verticalClusters[0].pos;
      const tableRight = verticalClusters[verticalClusters.length - 1].pos;
      const tableWidth = Math.max(1, tableRight - tableLeft);
      const minHorizontalCoverage = Math.max(minHorizontalSpan, tableWidth * 0.12);
      horizontalClusters = horizontalClusters.filter((cluster) => {
        const coverageLeft = Math.max(cluster.start, tableLeft);
        const coverageRight = Math.min(cluster.end, tableRight);
        return (coverageRight - coverageLeft) >= minHorizontalCoverage;
      });
      if (horizontalClusters.length < 2) return null;

      const rowBounds = compressGridBounds(horizontalClusters.map((cluster) => cluster.pos), minBoundaryGap);
      const colBounds = fitGridBoundsToExpectedColumns(
        compressGridBounds(verticalClusters.map((cluster) => cluster.pos), minBoundaryGap),
        options.expectedColumns
      );
      if (rowBounds.length < 2 || colBounds.length < 2) return null;

      const matrixRows = [];
      for (let r = 0; r < rowBounds.length - 1; r++) {
        const rowTop = rowBounds[r];
        const rowBottom = rowBounds[r + 1];
        if ((rowBottom - rowTop) < minRowHeight) continue;

        const row = [];
        for (let c = 0; c < colBounds.length - 1; c++) {
          const colLeft = colBounds[c];
          const colRight = colBounds[c + 1];
          const cellItems = artifact.textItems.filter((item) =>
            item.midX >= colLeft - 1 &&
            item.midX < colRight + 1 &&
            item.midY >= rowTop - 1 &&
            item.midY < rowBottom + 1
          );
          row.push(joinGridCellText(cellItems));
        }
        if (row.some((cell) => String(cell || "").trim() !== "")) {
          matrixRows.push(row);
        }
      }

      if (matrixRows.length < 2) return null;
      const header = matrixRows[0].slice();
      const rows = matrixRows.slice(1).map((row) => row.slice());
      return { header, rows, rowBounds, colBounds };
    }

    function normalizeGridHeaderSignature(row) {
      return (row || []).map((cell) => normalizeText(cell || "")).join("|");
    }

    function buildSectionPageBands(startIndex, endIndex, acceptLine) {
      const bands = new Map();
      for (let i = Math.max(0, startIndex); i < Math.min(endIndex, flatLines.length); i++) {
        const line = flatLines[i];
        if (!line?.page || !Number.isFinite(line.y)) continue;
        if (typeof acceptLine === "function" && !acceptLine(line)) continue;
        const entry = bands.get(line.page) || {
          page: line.page,
          topY: line.y,
          bottomY: line.y
        };
        entry.topY = Math.min(entry.topY, line.y);
        entry.bottomY = Math.max(entry.bottomY, line.y);
        bands.set(line.page, entry);
      }
      return Array.from(bands.values()).sort((a, b) => a.page - b.page);
    }

    function collectSectionPageNumbers(startIndex, endIndex) {
      const pages = [];
      const seen = new Set();
      for (let i = Math.max(0, startIndex); i < Math.min(endIndex, flatLines.length); i++) {
        const page = flatLines[i]?.page;
        if (!Number.isFinite(page) || seen.has(page)) continue;
        seen.add(page);
        pages.push(page);
      }
      return pages.sort((a, b) => a - b);
    }

    function getOrderedFoundSections() {
      return Array.from(sections.values())
        .filter((section) => section?.found && Number.isFinite(section.startIndex))
        .sort((a, b) => {
          if (a.startIndex !== b.startIndex) return a.startIndex - b.startIndex;
          return (a.page ?? 0) - (b.page ?? 0);
        });
    }

    function getNextFoundSection(sectionId) {
      const ordered = getOrderedFoundSections();
      const index = ordered.findIndex((section) => section.id === sectionId);
      return index >= 0 ? (ordered[index + 1] || null) : null;
    }

    function selectPageTablesForSection(pageTables, section, nextSection, pageNo, options = {}) {
      const titleGap = Math.max(4, Number(options.titleGap ?? 8) || 8);
      const currentTitleY = section?.page === pageNo && Number.isFinite(section?.y) ? section.y : null;
      const nextTitleY = nextSection?.page === pageNo && Number.isFinite(nextSection?.y) ? nextSection.y : null;

      let candidates = (pageTables || []).filter((table) => {
        if (!table) return false;
        if (currentTitleY != null && table.bottom <= currentTitleY + titleGap) return false;
        if (nextTitleY != null && table.top >= nextTitleY - titleGap) return false;
        return true;
      });

      if (currentTitleY != null) {
        const strictlyBelowTitle = candidates.filter((table) => table.top >= currentTitleY - titleGap);
        if (strictlyBelowTitle.length) candidates = strictlyBelowTitle;
      }
      if (nextTitleY != null) {
        const strictlyBeforeNextTitle = candidates.filter((table) => table.bottom <= nextTitleY + titleGap);
        if (strictlyBeforeNextTitle.length) candidates = strictlyBeforeNextTitle;
      }

      const expectedBoundaryCount = Array.isArray(options.expectedColumns) && options.expectedColumns.length
        ? options.expectedColumns.length + 1
        : null;
      const fallbackColBounds = Array.isArray(options.fallbackColBounds) ? options.fallbackColBounds : null;

      const scored = [];
      let maxWidth = 0;
      for (const table of candidates) {
        let score = 0;
        const actualBoundaryCount = Array.isArray(table.colBounds) ? table.colBounds.length : 0;
        const fittedBoundaryCount = fitGridBoundsToExpectedColumns(table.colBounds || [], options.expectedColumns).length;
        if (expectedBoundaryCount != null) {
          score -= Math.abs(actualBoundaryCount - expectedBoundaryCount) * 100;
          score -= Math.abs(fittedBoundaryCount - expectedBoundaryCount) * 200;
        }
        if (fallbackColBounds?.length >= 2 && Array.isArray(table.colBounds) && table.colBounds.length >= 2) {
          score -= Math.abs(table.colBounds[0] - fallbackColBounds[0]) * 0.2;
          score -= Math.abs(table.colBounds[table.colBounds.length - 1] - fallbackColBounds[fallbackColBounds.length - 1]) * 0.2;
        }
        const width = table.right - table.left;
        score += width * 0.1;
        score += (table.bottom - table.top) * 0.05;
        if (currentTitleY != null) {
          score -= Math.max(0, table.top - currentTitleY) * 0.02;
        }
        maxWidth = Math.max(maxWidth, width);
        scored.push({
          table,
          score,
          width,
          actualBoundaryCount,
          fittedBoundaryCount
        });
      }

      scored.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.table.top - b.table.top;
      });
      if (!scored.length) return [];

      const bestScore = scored[0].score;
      const selected = scored.filter((entry) => {
        const alignedWithFallback = fallbackColBounds?.length >= 2 &&
          Math.abs((entry.table.colBounds?.[0] ?? Number.NaN) - fallbackColBounds[0]) <= 10 &&
          Math.abs((entry.table.colBounds?.[entry.table.colBounds.length - 1] ?? Number.NaN) - fallbackColBounds[fallbackColBounds.length - 1]) <= 10;
        if (expectedBoundaryCount != null) {
          if (!alignedWithFallback && entry.fittedBoundaryCount > 0 && Math.abs(entry.fittedBoundaryCount - expectedBoundaryCount) > 2) {
            return false;
          }
          if (maxWidth > 0 && entry.width < maxWidth * 0.6) return false;
          return true;
        }
        if (maxWidth > 0 && entry.width < maxWidth * 0.6) return false;
        return entry.score >= bestScore - 320;
      });

      return (selected.length ? selected : [scored[0]])
        .map((entry) => entry.table)
        .sort((a, b) => a.top - b.top);
    }

    function buildGridFrameFromPageTable(pageTable, expectedColumns, fallbackColBounds) {
      if (!pageTable) return null;
      let colBounds = Array.isArray(pageTable.colBounds) ? pageTable.colBounds.slice() : [];
      colBounds = fitGridBoundsToExpectedColumns(colBounds, expectedColumns);
      if (Array.isArray(expectedColumns) && expectedColumns.length) {
        const expectedBoundaryCount = expectedColumns.length + 1;
        if (colBounds.length !== expectedBoundaryCount && Array.isArray(fallbackColBounds) && fallbackColBounds.length === expectedBoundaryCount) {
          colBounds = fallbackColBounds.slice();
        }
      }
      if (colBounds.length < 2 || !Array.isArray(pageTable.rowBounds) || pageTable.rowBounds.length < 2) return null;
      return {
        left: pageTable.left,
        right: pageTable.right,
        top: pageTable.top,
        bottom: pageTable.bottom,
        rowBounds: pageTable.rowBounds.slice(),
        colBounds
      };
    }

    function parseTableByDetectedPageTables(section, startIndex, endIndex, options = {}) {
      const pages = collectSectionPageNumbers(startIndex, endIndex);
      if (!pages.length) {
        return { table: null, debug: "NO_SECTION_PAGES", error: "NO_SECTION_PAGES" };
      }

      const nextSection = getNextFoundSection(section.id);
      const debug = [];
      let header = null;
      const rows = [];
      let lastColBounds = null;
      const titleGap = Math.max(4, Number(options.titleGap ?? 8) || 8);

      for (const pageNo of pages) {
        const artifact = pageArtifacts.get(pageNo);
        if (!artifact) {
          debug.push(`P${pageNo}:NO_ARTIFACT`);
          continue;
        }

        const currentTitleY = section?.page === pageNo && Number.isFinite(section?.y) ? section.y : null;
        const nextTitleY = nextSection?.page === pageNo && Number.isFinite(nextSection?.y) ? nextSection.y : null;
        const scanTop = currentTitleY != null ? Math.max(0, currentTitleY - titleGap) : 0;
        const scanBottom = nextTitleY != null ? Math.min(artifact.height || Number.MAX_SAFE_INTEGER, nextTitleY - titleGap) : (artifact.height || Number.MAX_SAFE_INTEGER);
        const pageTables = detectGridTablesOnPage(pageNo, {
          ...options,
          scanTop,
          scanBottom
        });
        if (!pageTables.length) {
          debug.push(`P${pageNo}:NO_PAGE_TABLES`);
          continue;
        }

        const pageLines = collectSectionPageLines(startIndex, endIndex, pageNo, options.acceptLine);

        const matchedTables = selectPageTablesForSection(pageTables, section, nextSection, pageNo, {
          ...options,
          fallbackColBounds: lastColBounds
        });
        if (!matchedTables.length) {
          debug.push(`P${pageNo}:NO_MATCHED_TABLE`);
          continue;
        }

        let pageRowCount = 0;
        const pageParseOptions = {
          ...options,
          keepLeadingContinuationRows: rows.length > 0
        };
        for (const matchedTable of matchedTables) {
          const frame = buildGridFrameFromPageTable(matchedTable, options.expectedColumns, lastColBounds);
          if (!frame) continue;

          const pageGrid = buildGridPageTableFromFrame(pageNo, frame, pageParseOptions);
          if (!pageGrid?.rows?.length) continue;

          const lineRows = buildGridRowsFromFrameLines(
            pageLines,
            pageGrid,
            frame,
            frame.colBounds,
            options.expectedColumns || pageGrid.header || [],
            {
              ...pageParseOptions,
              lineRowsStartY: frame.top - Math.max(2, Number(options.tableLineRowLookback ?? 6) || 6)
            }
          );
          const selectedRowsCandidate = selectBestGridRowsCandidate([
            { label: "lineRows", rows: lineRows },
            { label: "frameRows", rows: pageGrid.rows }
          ], options.expectedColumns || pageGrid.header || [], {
            ...pageParseOptions,
            rowSourcePreference: ["lineRows", "frameRows"]
          });
          const finalRows = selectedRowsCandidate?.rows?.length
            ? selectedRowsCandidate.rows
            : (lineRows.length >= pageGrid.rows.length ? lineRows : pageGrid.rows);
          if (!finalRows.length) continue;

          if (pageGrid.colBounds?.length >= 2) {
            lastColBounds = pageGrid.colBounds.slice();
          }
          if (!header) {
            header = buildGridColumnsFromBounds(pageGrid.colBounds || frame.colBounds, options.expectedColumns);
          }
          pageRowCount += finalRows.length;
          rows.push(...finalRows.map((row) => row.slice()));
        }
        if (!pageRowCount) {
          debug.push(`P${pageNo}:NO_GRID_ROWS`);
          continue;
        }
        debug.push(`P${pageNo}:pageTable rows=${pageRowCount} cols=${header.length}`);
      }

      if (!header || !rows.length) {
        return { table: null, debug: debug.join("\n") || "NO_GRID_TABLE", error: "NO_GRID_TABLE" };
      }

      return {
        table: { columns: header, rows },
        debug: debug.join("\n"),
        error: null
      };
    }

    function parseTableByHardConstraints(sectionId, constraintConfig = {}) {
      const section = sections.get(sectionId);
      if (!section || !section.found || section.hidden) {
        return { table: null, debug: "NOT_FOUND_OR_HIDDEN", error: "NOT_FOUND_OR_HIDDEN" };
      }
      const config = {
        ...(constraintConfig || {}),
        sectionId,
        startIndex: Math.max(0, Number(constraintConfig.startIndex ?? section.matchEndIndex ?? section.startIndex ?? 0) || 0),
        endIndex: Math.min(Number(constraintConfig.endIndex ?? section.endIndex ?? flatLines.length) || flatLines.length, flatLines.length)
      };
      if (config.endIndex <= config.startIndex) {
        return { table: null, debug: "no-hard-structure:EMPTY_RANGE", error: "EMPTY_RANGE" };
      }

      if (config.type === "grid-lines") {
        return parseGridLineTableStrict(sectionId, config);
      }
      if (config.type === "coordinate-template") {
        return parseCoordinateTemplateTable(sectionId, config);
      }
      if (config.type === "coordinate-kv-template") {
        return parseCoordinateKvTemplateTable(sectionId, config);
      }
      return { table: null, debug: "no-hard-structure:UNKNOWN_CONSTRAINT_TYPE", error: "NO_HARD_STRUCTURE" };
    }

    function parseGridLineTableStrict(sectionId, config = {}) {
      const section = sections.get(sectionId);
      const pages = collectSectionPageNumbers(config.startIndex, config.endIndex);
      if (!pages.length) {
        return { table: null, debug: "no-hard-structure:NO_SECTION_PAGES", error: "NO_SECTION_PAGES" };
      }

      const nextSection = getNextFoundSection(sectionId);
      const debug = ["source=grid-lines"];
      const rows = [];
      const expectedColumns = Array.isArray(config.expectedColumns) ? config.expectedColumns.slice() : null;
      let header = expectedColumns && expectedColumns.length ? expectedColumns.slice() : null;
      let lastColBounds = null;
      let lastFrameContext = null;
      const titleGap = Math.max(4, Number(config.titleGap ?? 8) || 8);

      for (const pageNo of pages) {
        const artifact = pageArtifacts.get(pageNo);
        if (!artifact) {
          debug.push(`P${pageNo}:NO_ARTIFACT`);
          continue;
        }
        const currentTitleY = section?.page === pageNo && Number.isFinite(section?.y) ? section.y : null;
        const nextTitleY = nextSection?.page === pageNo && Number.isFinite(nextSection?.y) ? nextSection.y : null;
        const scanTop = currentTitleY != null ? Math.max(0, currentTitleY - titleGap) : 0;
        const scanBottom = nextTitleY != null
          ? Math.min(artifact.height || Number.MAX_SAFE_INTEGER, nextTitleY - titleGap)
          : (artifact.height || Number.MAX_SAFE_INTEGER);

        const pageTables = detectGridTablesOnPage(pageNo, {
          ...config,
          scanTop,
          scanBottom
        });
        if (!pageTables.length) {
          debug.push(`P${pageNo}:NO_GRID_TABLES`);
          continue;
        }

        const matchedTables = selectPageTablesForSection(pageTables, section, nextSection, pageNo, {
          ...config,
          fallbackColBounds: lastColBounds
        });
        if (!matchedTables.length) {
          debug.push(`P${pageNo}:NO_MATCHED_GRID_TABLE`);
          continue;
        }

        let pageRows = 0;
        for (const matchedTable of matchedTables) {
          const frame = buildGridFrameFromPageTable(matchedTable, expectedColumns, lastColBounds);
          if (!frame) continue;

          const matrix = buildMatrixFromFrame(pageNo, frame, {
            ...config,
            expectedColumns
          });
          if (!matrix?.rows?.length) continue;

          if (matrix.colBounds?.length >= 2) {
            lastColBounds = matrix.colBounds.slice();
          }
          if (!header) {
            header = buildGridColumnsFromBounds(matrix.colBounds || frame.colBounds, expectedColumns);
          }

          const headerRows = (section?.page === pageNo)
            ? Math.max(0, Number(config.headerRows ?? 1) || 0)
            : Math.max(0, Number(config.continuationHeaderRows ?? 0) || 0);
          let dataRows = matrix.rows
            .slice(headerRows)
            .filter((row) => countNonEmptyGridCells(row) > 0);
          if (!dataRows.length) continue;

          const currentFrameContext = {
            pageNo,
            pageHeight: artifact.height || 0,
            top: matrix.frame?.top ?? frame.top,
            bottom: matrix.frame?.bottom ?? frame.bottom,
            colBounds: matrix.colBounds || frame.colBounds,
            hasSectionTitleOnPage: currentTitleY != null
          };
          if (
            rows.length &&
            dataRows.length &&
            shouldMergeGridPageBreakFirstRow(lastFrameContext, currentFrameContext, dataRows[0], config)
          ) {
            mergeGridRowCellsByPosition(rows[rows.length - 1], dataRows[0]);
            dataRows = dataRows.slice(1);
            debug.push(`P${pageNo}:merge-first-row-with-prev-page`);
          }

          rows.push(...dataRows.map((row) => row.slice()));
          pageRows += dataRows.length;
          lastFrameContext = currentFrameContext;
        }
        debug.push(`P${pageNo}:grid-lines rows=${pageRows}`);
      }

      if (!header || !rows.length) {
        return { table: null, debug: debug.join("\n"), error: "NO_HARD_STRUCTURE" };
      }
      return {
        table: { columns: header, rows },
        debug: debug.join("\n"),
        error: null
      };
    }

    function buildMatrixFromFrame(pageNo, frame, config = {}) {
      const artifact = pageArtifacts.get(pageNo);
      if (!artifact || !frame) return null;
      const rowBounds = Array.isArray(frame.rowBounds) ? frame.rowBounds.slice() : [];
      const colBounds = Array.isArray(frame.colBounds) ? frame.colBounds.slice() : [];
      if (rowBounds.length < 2 || colBounds.length < 2) return null;

      const minRowHeight = Math.max(4, Number(config.minRowHeight ?? 8) || 8);
      const rowCapturePad = Math.max(0, Number(config.rowCapturePad ?? 4) || 4);
      const rawColCapturePad = Number(config.colCapturePad);
      const colCapturePad = Math.max(0, Number.isFinite(rawColCapturePad) ? rawColCapturePad : 3);
      const textItems = config.splitTextItemsByColumnBounds
        ? splitTextItemsByColumnBounds(artifact.textItems, colBounds)
        : artifact.textItems;
      const rows = [];

      for (let r = 0; r < rowBounds.length - 1; r++) {
        const rowTop = rowBounds[r];
        const rowBottom = rowBounds[r + 1];
        if ((rowBottom - rowTop) < minRowHeight) continue;
        const captureTop = rowTop - rowCapturePad;
        const captureBottom = rowBottom + rowCapturePad;

        const row = [];
        for (let c = 0; c < colBounds.length - 1; c++) {
          const colLeft = colBounds[c];
          const colRight = colBounds[c + 1];
          const cellItems = textItems.filter((item) =>
            item.midX >= colLeft - colCapturePad &&
            item.midX < colRight + colCapturePad &&
            item.midY >= captureTop &&
            item.midY < captureBottom
          );
          row.push(joinGridCellText(cellItems));
        }
        if (config.includeEmptyRows || countNonEmptyGridCells(row) > 0) {
          rows.push(row);
        }
      }

      if (!rows.length) return null;
      return {
        rows,
        rowBounds,
        colBounds,
        frame: {
          left: frame.left,
          right: frame.right,
          top: frame.top,
          bottom: frame.bottom,
          rowBounds,
          colBounds
        }
      };
    }

    function areGridColumnBoundsAligned(leftBounds, rightBounds, tolerance = 6) {
      if (!Array.isArray(leftBounds) || !Array.isArray(rightBounds)) return false;
      if (leftBounds.length !== rightBounds.length || leftBounds.length < 2) return false;
      for (let i = 0; i < leftBounds.length; i++) {
        if (Math.abs(leftBounds[i] - rightBounds[i]) > tolerance) return false;
      }
      return true;
    }

    function rowHasAnyTextInColumns(row, columnIndices) {
      if (!Array.isArray(row) || !Array.isArray(columnIndices)) return false;
      return columnIndices.some((index) => String(row[index] ?? "").trim() !== "");
    }

    function mergeGridRowCellsByPosition(targetRow, sourceRow) {
      const maxLen = Math.max(targetRow?.length || 0, sourceRow?.length || 0);
      for (let i = 0; i < maxLen; i++) {
        const left = String(targetRow[i] ?? "").trim();
        const right = String(sourceRow[i] ?? "").trim();
        if (!right) continue;
        if (!left) {
          targetRow[i] = right;
        } else if (right.startsWith(left)) {
          targetRow[i] = right;
        } else if (!left.endsWith(right)) {
          targetRow[i] = `${left}${right}`;
        }
      }
    }

    function shouldMergeGridPageBreakFirstRow(lastFrameContext, currentFrameContext, firstRow, config = {}) {
      if (!config.mergePageBreakFragments) return false;
      if (!lastFrameContext || !currentFrameContext || !Array.isArray(firstRow)) return false;
      if (currentFrameContext.pageNo <= lastFrameContext.pageNo) return false;
      if (currentFrameContext.hasSectionTitleOnPage) return false;

      const colTolerance = Math.max(1, Number(config.pageBreakColumnTolerance ?? 8) || 8);
      if (!areGridColumnBoundsAligned(lastFrameContext.colBounds, currentFrameContext.colBounds, colTolerance)) return false;

      const currentHeight = Math.max(1, Number(currentFrameContext.pageHeight || 0) || 1);
      const previousHeight = Math.max(1, Number(lastFrameContext.pageHeight || 0) || 1);
      const currentTopLimit = Math.max(
        48,
        currentHeight * Math.max(0.05, Number(config.pageBreakContinuationTopRatio ?? 0.24) || 0.24)
      );
      const previousBottomLimit = Math.max(
        80,
        previousHeight * Math.max(0.08, Number(config.pageBreakPreviousBottomRatio ?? 0.24) || 0.24)
      );
      if (currentFrameContext.top > currentTopLimit) return false;
      if ((previousHeight - lastFrameContext.bottom) > previousBottomLimit) return false;

      const signalColumns = Array.isArray(config.pageBreakNewRowSignalColumns) ? config.pageBreakNewRowSignalColumns : [];
      if (signalColumns.length) {
        const requiredSignalHits = Math.max(1, Number(config.pageBreakRequiredNewRowSignalCount ?? 1) || 1);
        const signalHits = signalColumns.filter((index) => String(firstRow[index] ?? "").trim() !== "").length;
        return signalHits < requiredSignalHits;
      }

      const anchorColumns = Array.isArray(config.pageBreakAnchorColumns) ? config.pageBreakAnchorColumns : [];
      if (!anchorColumns.length) return true;
      return !rowHasAnyTextInColumns(firstRow, anchorColumns);
    }

    function parseCoordinateTemplateTable(sectionId, config = {}) {
      const section = sections.get(sectionId);
      const pages = collectSectionPageNumbers(config.startIndex, config.endIndex);
      if (!pages.length) {
        return { table: null, debug: "no-hard-structure:NO_SECTION_PAGES", error: "NO_SECTION_PAGES" };
      }

      const expectedColumns = Array.isArray(config.expectedColumns) ? config.expectedColumns.slice() : null;
      const header = expectedColumns && expectedColumns.length ? expectedColumns.slice() : buildGridColumnsFromBounds(resolveCoordinateColumnBounds(pages[0], config) || [], null);
      const debug = ["source=coordinate-template"];
      const rows = [];
      const rowGroupGap = Math.max(4, Number(config.rowGroupGap ?? 18) || 18);
      const rowStartMinGap = Math.max(4, Number(config.rowStartMinGap ?? rowGroupGap) || rowGroupGap);
      const titleGap = Math.max(0, Number(config.titleGap ?? 8) || 8);
      const nextSection = getNextFoundSection(sectionId);

      for (const pageNo of pages) {
        const artifact = pageArtifacts.get(pageNo);
        if (!artifact) {
          debug.push(`P${pageNo}:NO_ARTIFACT`);
          continue;
        }
        const colBounds = resolveCoordinateColumnBounds(pageNo, config);
        if (!colBounds || colBounds.length < 2) {
          debug.push(`P${pageNo}:NO_TEMPLATE_COLUMNS`);
          continue;
        }

        const currentTitleY = section?.page === pageNo && Number.isFinite(section?.y) ? section.y : null;
        const nextTitleY = nextSection?.page === pageNo && Number.isFinite(nextSection?.y) ? nextSection.y : null;
        const topLimit = currentTitleY != null
          ? currentTitleY + Number(config.firstPageTopOffset ?? 0)
          : Number(config.continuationTop ?? 0);
        const bottomLimit = nextTitleY != null
          ? nextTitleY - titleGap
          : (artifact.height - Number(config.bottomMargin ?? 0));

        const pageLines = collectSectionPageLines(config.startIndex, config.endIndex, pageNo, config.acceptLine)
          .filter((line) =>
            Number.isFinite(line?.y) &&
            line.y >= topLimit - 1 &&
            line.y <= bottomLimit + 1
          )
          .sort((a, b) => a.y - b.y);
        if (!pageLines.length) {
          debug.push(`P${pageNo}:NO_TEMPLATE_LINES`);
          continue;
        }

        const groups = [];
        const anchorColumns = Array.isArray(config.rowStartAnchorColumns) ? config.rowStartAnchorColumns : [];
        let current = null;
        for (const line of pageLines) {
          const lineCells = anchorColumns.length
            ? assignLineTokensToGridColumns(line.tokens || [], colBounds)
            : null;
          const hasAnchorText = anchorColumns.length
            ? anchorColumns.some((index) => String(lineCells?.[index] || "").trim() !== "")
            : false;

          const yGap = current ? Math.abs(line.y - current.lastY) : 0;
          const shouldStartNewGroup = !current ||
            (anchorColumns.length
              ? (hasAnchorText && current.hasAnchorText && yGap > rowStartMinGap)
              : yGap > rowGroupGap);

          if (shouldStartNewGroup) {
            current = { y: line.y, lastY: line.y, lines: [line], hasAnchorText };
            groups.push(current);
            continue;
          }
          current.lines.push(line);
          current.lastY = line.y;
          current.hasAnchorText = current.hasAnchorText || hasAnchorText;
        }

        const headerRows = (section?.page === pageNo)
          ? Math.max(0, Number(config.headerRows ?? 1) || 0)
          : Math.max(0, Number(config.continuationHeaderRows ?? 0) || 0);
        const dataGroups = groups.slice(headerRows);
        let pageRows = 0;
        for (const group of dataGroups) {
          const row = Array.from({ length: Math.max(0, colBounds.length - 1) }, () => "");
          for (const line of group.lines) {
            const cells = assignLineTokensToGridColumns(line.tokens || [], colBounds);
            appendGridRowCells(row, cells);
          }
          if (!countNonEmptyGridCells(row)) continue;
          rows.push(row);
          pageRows += 1;
        }
        debug.push(`P${pageNo}:coordinate-template rows=${pageRows}`);
      }

      if (!header || !header.length || !rows.length) {
        return { table: null, debug: debug.join("\n"), error: "NO_HARD_STRUCTURE" };
      }
      return {
        table: { columns: header, rows },
        debug: debug.join("\n"),
        error: null
      };
    }

    function resolveCoordinateColumnBounds(pageNo, config = {}) {
      const artifact = pageArtifacts.get(pageNo);
      const pageWidth = Number(artifact?.width || config.pageWidth || 595);
      if (Array.isArray(config.columnBounds) && config.columnBounds.length >= 2) {
        return config.columnBounds.slice();
      }
      if (Array.isArray(config.columnRatios) && config.columnRatios.length >= 2) {
        return config.columnRatios.map((ratio) => Number(ratio) * pageWidth);
      }
      const count = Array.isArray(config.expectedColumns) ? config.expectedColumns.length : 0;
      if (!count) return null;
      const left = Number(config.leftRatio ?? 0.06) * pageWidth;
      const right = Number(config.rightRatio ?? 0.94) * pageWidth;
      const out = [];
      for (let i = 0; i <= count; i++) {
        out.push(left + ((right - left) * i / count));
      }
      return out;
    }

    function deriveCoordinateKvHeaderModel(headerLine, config = {}) {
      if (!headerLine) return null;
      if (typeof config.deriveHeaderModel === "function") {
        const model = config.deriveHeaderModel(headerLine);
        if (model?.columns?.length && model?.colStarts?.length) {
          return {
            columns: model.columns.slice(),
            colStarts: model.colStarts.slice()
          };
        }
      }
      const configuredStarts = Array.isArray(config.columnStarts) ? config.columnStarts.slice() : null;
      const configuredColumns = Array.isArray(config.baseColumns) ? config.baseColumns.slice() : null;
      if (configuredStarts?.length && configuredColumns?.length) {
        return { columns: configuredColumns, colStarts: configuredStarts };
      }

      const segs = mergeHeaderSegments(headerLine.tokens || []);
      const columns = configuredColumns?.length
        ? configuredColumns
        : segs.map((seg) => (seg.text || "").trim()).filter(Boolean);
      const colStarts = configuredStarts?.length
        ? configuredStarts
        : segs.slice(0, columns.length).map((seg) => seg.x);
      if (!columns.length || !colStarts.length) return null;
      return { columns, colStarts };
    }

    function normalizeCoordinateKvFieldKey(rawKey, config = {}) {
      if (typeof config.normalizeFieldKey === "function") {
        return config.normalizeFieldKey(rawKey);
      }
      return (rawKey || "").trim();
    }

    function isCoordinateKvRecordStart(line, cells, config = {}) {
      if (typeof config.isRecordStart === "function") {
        return !!config.isRecordStart(line, cells);
      }
      const columnIndex = Math.max(0, Number(config.recordStartColumn ?? 0) || 0);
      const cell = String(cells?.[columnIndex] || "").trim();
      const pattern = config.recordStartPattern;
      if (pattern instanceof RegExp) {
        pattern.lastIndex = 0;
        return pattern.test(cell);
      }
      return countNonEmpty(cells || []) >= Math.max(2, Number(config.recordStartMinCells ?? 2) || 2);
    }

    function parseCoordinateKvTemplateTable(sectionId, config = {}) {
      const section = sections.get(sectionId);
      const startIndex = Math.max(0, Number(config.startIndex ?? section?.matchEndIndex ?? section?.startIndex ?? 0) || 0);
      const endIndex = Math.min(Number(config.endIndex ?? section?.endIndex ?? flatLines.length) || flatLines.length, flatLines.length);
      if (endIndex <= startIndex) {
        return { table: null, debug: "no-hard-structure:EMPTY_RANGE", error: "EMPTY_RANGE" };
      }

      const debug = ["source=coordinate-kv-template", `range=[${startIndex},${endIndex})`];
      let headerIdx = -1;
      for (let i = startIndex; i < endIndex; i++) {
        const line = flatLines[i];
        if (!line?.norm) continue;
        if (typeof config.acceptLine === "function" && !config.acceptLine(line)) continue;
        if (typeof config.headerLineMatcher === "function") {
          if (!config.headerLineMatcher(line)) continue;
        }
        headerIdx = i;
        break;
      }
      if (headerIdx < 0) {
        return { table: null, debug: debug.concat("NO_HEADER_LINE").join("\n"), error: "NO_HEADER_MODEL" };
      }

      const headerLine = flatLines[headerIdx];
      const headerModel = deriveCoordinateKvHeaderModel(headerLine, config);
      if (!headerModel || headerModel.columns.length < 2 || headerModel.colStarts.length < 2) {
        return { table: null, debug: debug.concat(`headerIdx=${headerIdx}`, "HEADER_MODEL_INVALID").join("\n"), error: "NO_HEADER_MODEL" };
      }

      const columns = headerModel.columns.slice();
      const colStarts = headerModel.colStarts.slice();
      debug.push(`headerIdx=${headerIdx}`);
      debug.push(`headerCols=${columns.join("|")}`);
      debug.push(`colStarts=${colStarts.map((x) => Number(x).toFixed(1)).join(",")}`);

      let firstRow = -1;
      for (let i = headerIdx + 1; i < endIndex; i++) {
        const line = flatLines[i];
        if (!line?.norm) continue;
        if (typeof config.acceptLine === "function" && !config.acceptLine(line)) continue;
        if (isDashLineNorm(line.norm)) continue;
        if (line.norm === "无") break;
        const cells = assignTokensToCols(line.tokens || [], colStarts);
        if (isCoordinateKvRecordStart(line, cells, config)) {
          firstRow = i;
          break;
        }
      }
      if (firstRow < 0) {
        return { table: null, debug: debug.concat("NO_RECORD_START").join("\n"), error: "NO_RECORDS" };
      }
      debug.push(`firstRow=${firstRow}`);

      const records = [];
      let current = null;
      let lastField = null;
      const fieldOrder = [];
      const minContinuationCells = Math.max(2, Number(config.baseContinuationMinCells ?? 2) || 2);

      function ensureField(name) {
        if (!name) return;
        if (columns.includes(name)) return;
        if (!fieldOrder.includes(name)) fieldOrder.push(name);
      }

      function flush() {
        if (!current) return;
        records.push(current);
        current = null;
        lastField = null;
      }

      for (let i = firstRow; i < endIndex; i++) {
        const line = flatLines[i];
        if (!line?.norm) continue;
        if (typeof config.acceptLine === "function" && !config.acceptLine(line)) continue;

        if (isDashLineNorm(line.norm)) {
          flush();
          continue;
        }
        if (line.norm === "无") {
          flush();
          continue;
        }

        const raw = (line.text || "").trim();
        const hasColon = raw.includes("：") || raw.includes(":");
        const cells = assignTokensToCols(line.tokens || [], colStarts);
        const nonEmpty = countNonEmpty(cells);

        if (isCoordinateKvRecordStart(line, cells, config)) {
          flush();
          const base = {};
          for (let c = 0; c < columns.length; c++) {
            base[columns[c]] = (cells[c] ?? "").toString().trim();
          }
          current = { base, fields: {} };
          lastField = null;
          continue;
        }

        if (!current) continue;

        if (!hasColon && nonEmpty >= minContinuationCells) {
          appendBaseContinuation(current.base, columns, cells);
          continue;
        }

        const split = splitByFirstColon(raw);
        if (!split) continue;
        if (split.hasColon) {
          const key = normalizeCoordinateKvFieldKey(split.key, config);
          const value = (split.value || "").trim();
          if (key) {
            current.fields[key] = current.fields[key] ? (current.fields[key] + value) : value;
            lastField = key;
            ensureField(key);
          } else if (lastField) {
            current.fields[lastField] = (current.fields[lastField] || "") + raw;
          }
        } else if (lastField) {
          current.fields[lastField] = (current.fields[lastField] || "") + split.value;
        } else {
          const fallbackField = config.fallbackFieldName || "";
          if (fallbackField) {
            current.fields[fallbackField] = (current.fields[fallbackField] || "") + split.value;
            lastField = fallbackField;
            ensureField(fallbackField);
          }
        }
      }
      flush();

      if (!records.length) {
        return { table: null, debug: debug.concat("RECORDS_EMPTY").join("\n"), error: "NO_RECORDS" };
      }

      const finalColumns = columns.concat(fieldOrder.filter((name) => !columns.includes(name)));
      const rows = records.map((record) => finalColumns.map((column) => {
        if (columns.includes(column)) return (record.base[column] ?? "").toString().trim();
        return (record.fields[column] ?? "").toString().trim();
      }));

      return {
        table: { columns: finalColumns, rows },
        debug: debug.concat(`rows=${rows.length}`).join("\n"),
        error: null
      };
    }

    function collectSectionPageLines(startIndex, endIndex, pageNo, acceptLine) {
      const lines = [];
      for (let i = Math.max(0, startIndex); i < Math.min(endIndex, flatLines.length); i++) {
        const line = flatLines[i];
        if (!line?.norm || line.page !== pageNo) continue;
        if (typeof acceptLine === "function" && !acceptLine(line)) continue;
        lines.push(line);
      }
      return lines;
    }

    function measureSectionPageBounds(lines) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const line of lines || []) {
        if (Number.isFinite(line?.y)) {
          minY = Math.min(minY, line.y);
          maxY = Math.max(maxY, line.y);
        }
        for (const token of line?.tokens || []) {
          const x = Number(token?.x);
          if (!Number.isFinite(x)) continue;
          const w = Number(token?.w);
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x + (Number.isFinite(w) && w > 0 ? w : 0));
        }
      }
      if (!Number.isFinite(minX) || !Number.isFinite(maxX)) return null;
      return { minX, maxX, minY: Number.isFinite(minY) ? minY : 0, maxY: Number.isFinite(maxY) ? maxY : 0 };
    }

    function ensureFrameBoundary(bounds, value, position, tolerance) {
      if (!Number.isFinite(value)) return bounds;
      const out = (bounds || []).slice();
      if (!out.length) return [value];
      if (position === "start") {
        if (Math.abs(out[0] - value) > tolerance) out.unshift(value);
        else out[0] = value;
      } else {
        const last = out.length - 1;
        if (Math.abs(out[last] - value) > tolerance) out.push(value);
        else out[last] = value;
      }
      return out;
    }

    function resolveTableFrameForPage(section, band, pageLines, options = {}) {
      const artifact = pageArtifacts.get(band.page);
      if (!artifact || !pageLines?.length) return null;

      const textBounds = measureSectionPageBounds(pageLines);
      if (!textBounds) return null;

      const mergeTolerance = Math.max(1, Number(options.mergeTolerance ?? 5) || 5);
      const minBoundaryGap = Math.max(4, Number(options.minBoundaryGap ?? Math.max(mergeTolerance + 1, 8)) || Math.max(mergeTolerance + 1, 8));
      const framePaddingY = Math.max(12, Number(options.framePaddingY ?? 24) || 24);

      let verticalClusters = clusterLinePositions(
        artifact.verticalLines.filter((line) => (Math.max(line.y1, line.y2) - Math.min(line.y1, line.y2)) >= 18),
        "vertical",
        mergeTolerance
      );
      if (verticalClusters.length < 2) return null;

      const leftBoundary = [...verticalClusters]
        .filter((cluster) => cluster.pos <= textBounds.minX + 6)
        .sort((a, b) => b.pos - a.pos)[0] || verticalClusters[0];
      const rightBoundary = [...verticalClusters]
        .filter((cluster) => cluster.pos >= textBounds.maxX - 6)
        .sort((a, b) => a.pos - b.pos)[0] || verticalClusters[verticalClusters.length - 1];
      if (!leftBoundary || !rightBoundary || rightBoundary.pos <= leftBoundary.pos) return null;

      const tableLeft = leftBoundary.pos;
      const tableRight = rightBoundary.pos;
      const tableWidth = Math.max(1, tableRight - tableLeft);
      const frameTopHint = Math.min(...verticalClusters.map((cluster) => cluster.start));
      const frameBottomHint = Math.max(...verticalClusters.map((cluster) => cluster.end));
      const searchTop = Math.max(0, Math.min(frameTopHint, textBounds.minY - framePaddingY));
      const searchBottom = Math.min(artifact.height || Number.MAX_SAFE_INTEGER, Math.max(frameBottomHint, textBounds.maxY + framePaddingY));

      let horizontalClusters = clusterLinePositions(
        artifact.horizontalLines.filter((line) => {
          const y = (line.y1 + line.y2) / 2;
          if (y < searchTop - mergeTolerance || y > searchBottom + mergeTolerance) return false;
          const overlap = Math.min(Math.max(line.x1, line.x2), tableRight) - Math.max(Math.min(line.x1, line.x2), tableLeft);
          return overlap >= Math.max(24, tableWidth * 0.45);
        }),
        "horizontal",
        mergeTolerance
      );
      if (horizontalClusters.length < 2) return null;

      const topBoundary = [...horizontalClusters]
        .filter((cluster) => cluster.pos <= textBounds.minY + mergeTolerance)
        .sort((a, b) => b.pos - a.pos)[0] || horizontalClusters[0];
      const bottomBoundary = [...horizontalClusters]
        .filter((cluster) => cluster.pos >= textBounds.maxY - mergeTolerance)
        .sort((a, b) => a.pos - b.pos)[0] || horizontalClusters[horizontalClusters.length - 1];
      if (!topBoundary || !bottomBoundary || bottomBoundary.pos <= topBoundary.pos) return null;

      let rowBounds = compressGridBounds(
        horizontalClusters
          .filter((cluster) => cluster.pos >= topBoundary.pos - mergeTolerance && cluster.pos <= bottomBoundary.pos + mergeTolerance)
          .map((cluster) => cluster.pos),
        minBoundaryGap
      );
      rowBounds = ensureFrameBoundary(rowBounds, topBoundary.pos, "start", mergeTolerance);
      rowBounds = ensureFrameBoundary(rowBounds, bottomBoundary.pos, "end", mergeTolerance);
      if (rowBounds.length < 2) return null;

      const colClusters = clusterLinePositions(
        artifact.verticalLines.filter((line) => {
          const x = (line.x1 + line.x2) / 2;
          return x >= tableLeft - mergeTolerance && x <= tableRight + mergeTolerance;
        }),
        "vertical",
        mergeTolerance
      ).filter((cluster) => {
        const overlap = Math.min(cluster.end, bottomBoundary.pos) - Math.max(cluster.start, topBoundary.pos);
        return overlap >= Math.max(20, (bottomBoundary.pos - topBoundary.pos) * 0.2);
      });

      let colBounds = compressGridBounds(
        colClusters.map((cluster) => cluster.pos),
        minBoundaryGap
      );
      colBounds = ensureFrameBoundary(colBounds, tableLeft, "start", mergeTolerance);
      colBounds = ensureFrameBoundary(colBounds, tableRight, "end", mergeTolerance);
      colBounds = fitGridBoundsToExpectedColumns(colBounds, options.expectedColumns);
      if (colBounds.length < 2) return null;

      return {
        left: tableLeft,
        right: tableRight,
        top: topBoundary.pos,
        bottom: bottomBoundary.pos,
        rowBounds,
        colBounds
      };
    }

    function buildGridPageTableFromFrame(pageNo, frame, options = {}) {
      const artifact = pageArtifacts.get(pageNo);
      if (!artifact || !frame) return null;

      const rowBounds = frame.rowBounds || [];
      const colBounds = frame.colBounds || [];
      const minRowHeight = Math.max(6, Number(options.minRowHeight ?? 10) || 10);
      const rowCapturePad = Math.max(2, Number(options.rowCapturePad ?? 6) || 6);
      const matrixRows = [];

      for (let r = 0; r < rowBounds.length - 1; r++) {
        const rowTop = rowBounds[r];
        const rowBottom = rowBounds[r + 1];
        if ((rowBottom - rowTop) < minRowHeight) continue;

        const captureTop = r === 0 ? rowTop - rowCapturePad : rowTop;
        const captureBottom = r === rowBounds.length - 2 ? rowBottom + rowCapturePad : rowBottom;

        const row = [];
        for (let c = 0; c < colBounds.length - 1; c++) {
          const colLeft = colBounds[c];
          const colRight = colBounds[c + 1];
          const cellItems = artifact.textItems.filter((item) =>
            item.midX >= colLeft - 4 &&
            item.midX <= colRight + 4 &&
            item.midY >= captureTop &&
            item.midY <= captureBottom
          );
          row.push(joinGridCellText(cellItems));
        }
        if (row.some((cell) => String(cell || "").trim() !== "")) {
          matrixRows.push(row);
        }
      }

      if (!matrixRows.length) return null;

      let dataStartIndex = 0;
      let leadingContinuationRows = [];
      if (Array.isArray(options.expectedColumns) && options.expectedColumns.length) {
        const firstDataIndex = matrixRows.findIndex((row) => looksLikeGridDataRow(row) && !looksLikeExpectedGridHeader(row, options.expectedColumns));
        dataStartIndex = firstDataIndex >= 0 ? firstDataIndex : 0;
        if (options.keepLeadingContinuationRows && dataStartIndex > 0) {
          leadingContinuationRows = matrixRows
            .slice(0, dataStartIndex)
            .filter((row) => isLeadingContinuationGridRow(row, options))
            .map((row) => row.slice());
        }
      } else if (matrixRows.length >= 2) {
        dataStartIndex = 1;
      }

      const header = Array.isArray(options.expectedColumns) && options.expectedColumns.length
        ? options.expectedColumns.slice()
        : matrixRows[0].slice();
      const rows = leadingContinuationRows.concat(matrixRows.slice(dataStartIndex).map((row) => row.slice()));
      if (!rows.length) return null;
      return { header, rows, rowBounds: frame.rowBounds.slice(), colBounds: frame.colBounds.slice(), frame, dataStartIndex };
    }

    function buildGridRowsFromFrameBands(pageLines, pageGrid, colBounds) {
      const rowBounds = pageGrid?.rowBounds || [];
      const dataStartIndex = Math.max(0, Number(pageGrid?.dataStartIndex ?? 0) || 0);
      if (rowBounds.length < 2 || dataStartIndex >= rowBounds.length - 1) return [];

      const grouped = new Map();
      for (const line of pageLines || []) {
        if (!Number.isFinite(line?.y)) continue;
        let bandIndex = -1;
        for (let i = dataStartIndex; i < rowBounds.length - 1; i++) {
          if (line.y >= rowBounds[i] - 1 && line.y < rowBounds[i + 1] + 1) {
            bandIndex = i;
            break;
          }
        }
        if (bandIndex < 0) continue;
        const cells = assignLineTokensToGridColumns(line.tokens || [], colBounds);
        if (!countNonEmptyGridCells(cells)) continue;
        const current = grouped.get(bandIndex) || Array.from({ length: Math.max(0, colBounds.length - 1) }, () => "");
        appendGridRowCells(current, cells);
        grouped.set(bandIndex, current);
      }

      return Array.from(grouped.entries())
        .sort((a, b) => a[0] - b[0])
        .map((entry) => entry[1])
        .filter((cells) => countNonEmptyGridCells(cells) > 0);
    }

    function buildGridRowsFromFrameLines(pageLines, pageGrid, frame, colBounds, header, options = {}) {
      const dataStartIndex = Math.max(0, Number(pageGrid?.dataStartIndex ?? 0) || 0);
      const rowBounds = pageGrid?.rowBounds || [];
      const explicitStartY = Number.isFinite(options.lineRowsStartY) ? Number(options.lineRowsStartY) : null;
      const dataStartY = explicitStartY != null
        ? explicitStartY
        : (rowBounds.length >= 2 && dataStartIndex < rowBounds.length ? rowBounds[dataStartIndex] : frame.top);

      const lines = [];
      for (const line of pageLines || []) {
        if (!Number.isFinite(line?.y)) continue;
        if (line.y < dataStartY - 1 || line.y > frame.bottom + 1) continue;
        lines.push(line);
      }

      const rows = [];
      let currentRow = null;
      let startedData = false;
      for (const line of lines) {
        const cells = assignLineTokensToGridColumns(line.tokens || [], colBounds);
        const nonEmpty = countNonEmptyGridCells(cells);
        if (!nonEmpty) continue;

        const isHeaderLine = looksLikeExpectedGridHeader(cells, header);
        const isDataLine = looksLikeGridDataRow(cells);
        if (!startedData) {
          const firstCell = String(cells[0] || "").trim();
          if (isHeaderLine) continue;
          if (options.keepLeadingContinuationRows && isLeadingContinuationGridRow(cells, options)) {
            startedData = true;
            currentRow = cells.slice();
            continue;
          }
          if (!isDataLine && !firstCell) continue;
          if (!isDataLine && nonEmpty < 2) continue;
          startedData = true;
        }
        if (isHeaderLine) continue;
        if (!isDataLine && !currentRow) continue;

        if (shouldStartNewGridRow(cells, currentRow, options)) {
          if (currentRow) rows.push(currentRow.slice());
          currentRow = cells.slice();
          continue;
        }
        if (!currentRow) {
          currentRow = cells.slice();
          continue;
        }
        appendGridRowCells(currentRow, cells);
      }
      if (currentRow) rows.push(currentRow.slice());
      return rows;
    }

    function parseTableByGridLines(sectionId, options = {}) {
      const section = sections.get(sectionId);
      if (!section || !section.found || section.hidden) {
        return { table: null, debug: "NOT_FOUND_OR_HIDDEN", error: "NOT_FOUND_OR_HIDDEN" };
      }

      const startIndex = Math.max(0, Number(options.startIndex ?? section.matchEndIndex ?? section.startIndex ?? 0) || 0);
      const endIndex = Math.min(Number(options.endIndex ?? section.endIndex ?? flatLines.length) || flatLines.length, flatLines.length);
      if (endIndex <= startIndex) {
        return { table: null, debug: "EMPTY_RANGE", error: "EMPTY_RANGE" };
      }

      if (options.tableSelectionMode === "page-tables") {
        return parseTableByDetectedPageTables(section, startIndex, endIndex, options);
      }

      const pageBands = buildSectionPageBands(startIndex, endIndex, options.acceptLine);
      if (!pageBands.length) {
        return { table: null, debug: "NO_SECTION_LINES", error: "NO_SECTION_LINES" };
      }

      const debug = [];
      let header = null;
      const rows = [];
      let lastColBounds = null;
      let lastFrame = null;

      for (const band of pageBands) {
        const pageLines = collectSectionPageLines(startIndex, endIndex, band.page, options.acceptLine);
        let pageGrid = null;
        let colBounds = null;
        let usedFrame = false;
        const pageParseOptions = {
          ...options,
          keepLeadingContinuationRows: rows.length > 0
        };

        if (options.useTableFrame !== false) {
          let frame = resolveTableFrameForPage(section, band, pageLines, options);
          if (frame && Array.isArray(options.expectedColumns) && options.expectedColumns.length) {
            const expectedBoundaryCount = options.expectedColumns.length + 1;
            if (frame.colBounds.length !== expectedBoundaryCount && lastColBounds?.length === expectedBoundaryCount) {
              frame = { ...frame, colBounds: lastColBounds.slice() };
            }
          } else if (!frame && lastFrame && Array.isArray(lastFrame.colBounds) && lastFrame.colBounds.length >= 2) {
            frame = {
              ...lastFrame,
              top: Math.min(band.topY, band.bottomY),
              bottom: Math.max(band.topY, band.bottomY),
              rowBounds: null
            };
          }

          if (frame) {
            if ((!Array.isArray(frame.colBounds) || frame.colBounds.length < 2) && lastColBounds?.length >= 2) {
              frame = { ...frame, colBounds: lastColBounds.slice() };
            }
            pageGrid = buildGridPageTableFromFrame(band.page, frame, pageParseOptions);
            if (pageGrid?.colBounds?.length >= 2) {
              colBounds = pageGrid.colBounds.slice();
              lastColBounds = colBounds.slice();
              lastFrame = pageGrid.frame ? {
                left: pageGrid.frame.left,
                right: pageGrid.frame.right,
                top: pageGrid.frame.top,
                bottom: pageGrid.frame.bottom,
                colBounds: pageGrid.frame.colBounds.slice()
              } : lastFrame;
              usedFrame = true;
            }
          }
        }

        if (!pageGrid && options.enableLegacyLineFallback) {
          pageGrid = buildGridPageTable(band.page, band.topY, band.bottomY, options);
          colBounds = pageGrid?.colBounds || resolveGridColumnBounds(band.page, band.topY, band.bottomY, options);
          if (colBounds?.length >= 2) {
            colBounds = fitGridBoundsToExpectedColumns(colBounds, options.expectedColumns);
            lastColBounds = colBounds.slice();
          }
        }

        if ((!pageGrid || !colBounds || colBounds.length < 2) && lastColBounds?.length >= 2) {
          colBounds = lastColBounds.slice();
        }
        if (!colBounds || colBounds.length < 2) {
          debug.push(`P${band.page}:NO_GRID_COLUMNS`);
          continue;
        }
        if (!header) {
          header = buildGridColumnsFromBounds(colBounds, options.expectedColumns);
        }

        const headerLikeFromGrid = pageGrid?.header?.length
          ? looksLikeExpectedGridHeader(pageGrid.header, header)
          : false;
        if (usedFrame && pageGrid && pageGrid.rows?.length) {
          const pageRows = headerLikeFromGrid
            ? pageGrid.rows.map((row) => row.slice())
            : [pageGrid.header.slice()].concat(pageGrid.rows.map((row) => row.slice()));
          const filteredPageRows = pageRows.filter((cells) => {
            const nonEmpty = countNonEmptyGridCells(cells);
            if (!nonEmpty) return false;
            if (looksLikeExpectedGridHeader(cells, header)) return false;
            if (!looksLikeGridDataRow(cells) && !(pageParseOptions.keepLeadingContinuationRows && isLeadingContinuationGridRow(cells, pageParseOptions))) {
              return false;
            }
            return true;
          });

          const bandRows = buildGridRowsFromFrameBands(pageLines, pageGrid, colBounds);
          const lineRows = buildGridRowsFromFrameLines(pageLines, pageGrid, {
            ...(pageGrid.frame || { top: band.topY, bottom: band.bottomY }),
            bottom: Math.max(pageGrid?.frame?.bottom ?? Number.NEGATIVE_INFINITY, band.bottomY)
          }, colBounds, header, {
            ...pageParseOptions,
            lineRowsStartY: Math.min(pageGrid?.frame?.top ?? Number.MAX_SAFE_INTEGER, band.topY) - 1
          });

          const selectedCandidate = selectBestGridRowsCandidate([
            { label: "frameRows", rows: filteredPageRows },
            { label: "bandRows", rows: bandRows },
            { label: "lineRows", rows: lineRows }
          ], header, pageParseOptions);

          if (selectedCandidate?.rows?.length) {
            rows.push(...selectedCandidate.rows.map((row) => row.slice()));
            debug.push(`P${band.page}:${selectedCandidate.label}=${selectedCandidate.rows.length}${headerLikeFromGrid ? " header" : ""}`);
            continue;
          }
        }

        if (!options.enableLegacyLineFallback) {
          debug.push(`P${band.page}:NO_FRAME_ROWS`);
          continue;
        }

        let dataStartY = band.topY - 1;
        if (headerLikeFromGrid && pageGrid?.rowBounds?.length >= 2) {
          dataStartY = pageGrid.rowBounds[1];
        }

        const fallbackLines = [];
        for (const line of pageLines) {
          if (!Number.isFinite(line.y) || line.y < dataStartY - 1 || line.y > band.bottomY + (options.bandPadding ?? 28)) continue;
          fallbackLines.push(line);
        }

        let pageRowCount = 0;
        let currentRow = null;
        let startedData = false;
        for (const line of fallbackLines) {
          const cells = assignLineTokensToGridColumns(line.tokens || [], colBounds);
          const nonEmpty = countNonEmptyGridCells(cells);
          if (!nonEmpty) continue;

          const isHeaderLine = looksLikeExpectedGridHeader(cells, header);
          const isDataLine = looksLikeGridDataRow(cells);
          if (!startedData) {
            const firstCell = String(cells[0] || "").trim();
            if (isHeaderLine) continue;
            if (pageParseOptions.keepLeadingContinuationRows && isLeadingContinuationGridRow(cells, pageParseOptions)) {
              startedData = true;
              currentRow = cells.slice();
              continue;
            }
            if (!isDataLine && !firstCell) continue;
            if (!isDataLine && nonEmpty < 2) continue;
            startedData = true;
          }
          if (isHeaderLine) continue;
          if (!isDataLine && !currentRow) continue;

          if (shouldStartNewGridRow(cells, currentRow, pageParseOptions)) {
            if (currentRow) {
              rows.push(currentRow.slice());
              pageRowCount++;
            }
            currentRow = cells.slice();
            continue;
          }

          if (!currentRow) {
            currentRow = cells.slice();
            continue;
          }
          appendGridRowCells(currentRow, cells);
        }
        if (currentRow) {
          rows.push(currentRow.slice());
          pageRowCount++;
        }
        debug.push(`P${band.page}:cols=${header.length} lineRows=${pageRowCount}${headerLikeFromGrid ? " header" : ""}`);
      }

      if (!header || !rows.length) {
        return { table: null, debug: debug.join("\n") || "NO_GRID_TABLE", error: "NO_GRID_TABLE" };
      }

      return {
        table: { columns: header, rows },
        debug: debug.join("\n"),
        error: null
      };
    }

    // ========= Title detection (concat window) =========
    function findByConcatRegex(flat, regex, maxJoin = 22, startFrom = 0) {
      for (let i = startFrom; i < flat.length; i++) {
        let acc = "";
        for (let k = 0; k <= maxJoin; k++) {
          const idx = i + k;
          if (idx >= flat.length) break;
          acc += flat[idx].norm;
          if (regex.test(acc)) {
            return { index: i, page: flat[i].page, y: flat[i].y, matchEndIndex: idx + 1 };
          }
        }
      }
      return null;
    }

    // ========= Sections state =========
    function initSectionsState() {
      sections = new Map();
      const strat = getStrategy();
      for (const id of strat.sectionOrder) {
        const def = strat.sectionDefs.find(d => d.id === id);
        sections.set(id, {
          id,
          label: def?.label ?? id,
          found: false,
          page: null,
          y: null,
          startIndex: null,
          matchEndIndex: null,
          endIndex: null,
          hidden: false,

          parsed: false,
          parseError: null,
          table: null,     // {columns, rows}
          debug: null
        });
      }
      expandedIds = new Set();
      totalCountEl.textContent = String(strat.sectionOrder.length);
      shownCountEl.textContent = "0";
      hiddenCountEl.textContent = "0";
    }

    function syncSectionAnchor(sectionId, hit) {
      const section = sections.get(sectionId);
      if (!section || !hit) return;
      section.found = true;
      section.page = hit.page;
      section.y = hit.y;
      section.startIndex = hit.index;
      section.matchEndIndex = hit.matchEndIndex;
    }

    function upperBound(arr, x) {
      let lo = 0, hi = arr.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid] <= x) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    }

    function mergeHeaderSegments(tokens) {
      const toks = (tokens || []).slice().sort((a,b)=>a.x-b.x);
      const segs = [];
      let cur = null;
      const MERGE_GAP = 22;

      for (const t of toks) {
        const txt = (t.text ?? "").trim();
        if (!txt) continue;
        if (!cur) {
          cur = { x: t.x, lastX: t.x, text: txt };
          continue;
        }
        const gap = t.x - cur.lastX;
        if (gap <= MERGE_GAP) {
          cur.text += txt;
          cur.lastX = t.x;
        } else {
          segs.push(cur);
          cur = { x: t.x, lastX: t.x, text: txt };
        }
      }
      if (cur) segs.push(cur);

      return segs
        .map(s => ({ x: s.x, text: (s.text || "").trim() }))
        .filter(s => s.text && s.text !== "/" && s.text !== "\\" && !isDashLineNorm(normalizeText(s.text)));
    }

    function assignTokensToCols(tokens, colStarts) {
      const cols = Array.from({length: colStarts.length}, ()=>[]);
      const sorted = (tokens || []).slice().sort((a,b)=>a.x-b.x);

      function colIndexByX(x) {
        const idx = upperBound(colStarts, x) - 1;
        return Math.max(0, Math.min(colStarts.length - 1, idx));
      }

      for (const t of sorted) {
        const txt = (t.text ?? "");
        if (!txt.trim()) continue;
        const xAnchor = Number.isFinite(t.xMid) ? t.xMid : t.x;
        const ci = colIndexByX(xAnchor);
        cols[ci].push(txt);
      }
      return cols.map(parts => parts.join("").trim());
    }

    function looksLikeRowStartCell0(cell0) {
      const s = (cell0 || "").replace(/\s+/g, "");
      if (!s) return false;

      if (/^\d{1,3}$/.test(s)) {
        const n = Number(s);
        if (Number.isFinite(n) && n >= 1 && n <= 999) return true;
      }
      if (/^\d{6,40}$/.test(s)) return true;
      if (/^[A-Za-z0-9\-]{6,}$/.test(s) && /\d/.test(s)) return true;

      return false;
    }

    function isCurrencyLike(s) {
      const t = (s || "").trim().toUpperCase();
      if (!t) return false;
      if (/^[A-Z]{3}$/.test(t)) return true;
      if (t === "RMB") return true;
      return false;
    }

    function hasDateLike(s) {
      const t = (s || "").trim();
      if (!t) return false;
      return /\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2}/.test(t);
    }

    function hasAmountLike(s) {
      const t = (s || "").trim();
      if (!t) return false;
      if (/[\d,]+\.\d+/.test(t)) return true;
      if (/[\d,]{4,}/.test(t) && /\d/.test(t)) return true;
      return false;
    }

    function splitByFirstColon(text) {
      if (text == null) return null;
      const s = String(text).trim();
      if (!s) return null;
      const idx1 = s.indexOf("：");
      const idx2 = s.indexOf(":");
      let idx = -1;

      if (idx1 >= 0 && idx2 >= 0) {
        idx = Math.min(idx1, idx2);
      } else if (idx1 >= 0) {
        idx = idx1;
      } else if (idx2 >= 0) {
        idx = idx2;
      }

      if (idx <= 0) return { key: null, value: s, hasColon: false };
      const key = s.slice(0, idx).trim();
      const val = s.slice(idx + 1).trim();
      return { key, value: val, hasColon: true };
    }

    function normalizeKeyForColumn(key) {
      const k = normalizeText(key || "");
      if (!k) return "";
      if (k.includes("账户类型")) return "账户类型";
      if (k.includes("是否存在冻结") || k.includes("冻结,担保") || k.includes("冻结担保") || k.includes("使用限制")) {
        return "是否存在冻结、担保或其他使用限制";
      }
      if (k.includes("是否属于资金归集账户") || k.includes("资金归集账户")) return "是否属于资金归集账户";
      if (k.includes("账户名称")) return "账户名称";
      if (k.includes("备注")) return "备注";
      return (key || "").trim();
    }

    function isHeaderCandidateLine(line) {
      if (!line || !line.norm) return false;
      if (isNoiseNorm(line.norm)) return false;
      if (line.norm === "无") return false;
      if (isDashLineNorm(line.norm)) return false;

      if (line.text && (line.text.includes("：") || line.text.includes(":"))) return false;

      const segs = mergeHeaderSegments(line.tokens || []);
      if (segs.length < 2) return false;

      const joined = segs.map(s => s.text).join("");
      if (!/[A-Za-z\u4e00-\u9fa5]/.test(joined)) return false;

      let good = 0;
      for (const s of segs) {
        const t = (s.text || "").trim();
        if (!t) continue;
        if (/^[\/\\]+$/.test(t)) continue;
        if (/^[\d\.,]+$/.test(t)) continue;
        good++;
      }
      if (good < 2) return false;

      return true;
    }

    function isMainRowLine(cells, rawText) {
      const txt = (rawText || "").trim();
      if (!txt) return false;
      const hasColon = txt.includes("：") || txt.includes(":");
      const nonEmpty = countNonEmpty(cells);
      if (nonEmpty < 2) return false;

      const c0 = (cells[0] || "").trim();
      if (looksLikeRowStartCell0(c0)) return true;

      const anyDate = cells.some(hasDateLike);
      const anyAmt = cells.some(hasAmountLike);

      if (!hasColon) {
        if (isCurrencyLike(c0) && (anyDate || anyAmt || nonEmpty >= 3)) return true;
        if ((anyDate && anyAmt) || (anyAmt && nonEmpty >= 3) || (anyDate && nonEmpty >= 3)) return true;
        return false;
      }

      if (isCurrencyLike(c0) && anyAmt) return true;

      return false;
    }

    function appendBaseContinuation(baseObj, columns, cells) {
      for (let i = 0; i < columns.length && i < cells.length; i++) {
        const v = (cells[i] || "").trim();
        if (!v) continue;
        baseObj[columns[i]] = (baseObj[columns[i]] ? (baseObj[columns[i]] + v) : v);
      }
    }

    function countNonEmpty(arr) {
      let c = 0;
      for (const x of arr) if ((x || "").trim()) c++;
      return c;
    }

    // ========= 通用全段填充辅助 =========
    function extractGlobalFillValueForSection(section) {
      if (!section || !section.found) return null;
      const start = Math.max(0, section.startIndex ?? 0);
      const end = Math.min(section.endIndex ?? flatLines.length, flatLines.length);
      for (let i = start; i < end; i++) {
        const ln = flatLines[i];
        if (!ln || !ln.norm) continue;
        if (!ln.norm.includes(GLOBAL_FILL_MARK_NORM)) continue;
        const raw = (ln.text || "").trim();
        let idx = raw.indexOf("：");
        if (idx < 0) idx = raw.indexOf(":");
        let val = idx >= 0 ? raw.slice(idx + 1).trim() : "";
        // Continue capturing subsequent lines until end of section
        for (let j = i + 1; j < end; j++) {
          const nextLn = flatLines[j];
          if (!nextLn || !nextLn.norm) continue;
          if (isNoiseNorm(nextLn.norm)) continue;
          val += (nextLn.text || "").trim();
        }
        return val;
      }
      return null;
    }

    function findGlobalFillColumnIndex(columns) {
      let bestIdx = -1;
      let bestScore = 0;
      for (let i = 0; i < columns.length; i++) {
        const txt = columns[i] || "";
        const norm = normalizeText(txt);
        if (!norm) continue;
        let score = 0;
        if (norm.includes("抵(质)押品/担保人") || norm.includes("抵(质)押品")) {
          score = 100;
        } else {
          if (norm.includes("抵押") || norm.includes("质押")) score += 40;
          if (norm.includes("担保人") || norm.includes("保证人")) score += 40;
        }
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      if (bestScore <= 0) return -1;
      return bestIdx;
    }

    function applyGlobalFillFromMarker(sectionId, table) {
      if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return;
      if (!table.rows.length) return;
      const s = sections.get(sectionId);
      if (!s || !s.found) return;
      const val = extractGlobalFillValueForSection(s);
      if (val == null) return;
      const colIndex = findGlobalFillColumnIndex(table.columns);
      if (colIndex < 0) return;
      for (let r = 0; r < table.rows.length; r++) {
        const row = table.rows[r] || [];
        while (row.length <= colIndex) row.push("");
        row[colIndex] = val;
        table.rows[r] = row;
      }
    }

    function getTemplateHeaderStandardizer() {
      return window.__EBANK_TEMPLATE_HEADER_STANDARDIZER__ || null;
    }

    function applyTemplateStandardColumns(sectionId, table) {
      const standardizer = getTemplateHeaderStandardizer();
      if (!standardizer || typeof standardizer.standardizeTable !== "function") return;
      standardizer.standardizeTable({
        bankId: getStrategy().id,
        sectionId,
        table
      });
    }

    // ========= S1 原逻辑（保持你确认“正确”的逻辑） =========
    function adjustTableColumnsForSection(sectionId, table) {
      if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return;
      const strat = getStrategy();
      if (typeof strat.adjustTableColumns === "function") {
        strat.adjustTableColumns(sectionId, table);
      }
    }

    // ========= Unified parse entry =========
    function parseSectionToTable(sectionId) {
      const s = sections.get(sectionId);
      if (!s || !s.found || s.hidden) return { table: null, debug: "NOT_FOUND_OR_HIDDEN", error: "NOT_FOUND_OR_HIDDEN" };
      const strat = getStrategy();
      if (typeof strat.parseSectionToTable === "function") {
        return strat.parseSectionToTable(sectionId);
      }
      return { table: null, debug: "NO_PARSER_REGISTERED", error: "NO_PARSER_REGISTERED" };
    }

    async function parseSectionIfNeeded(sectionId) {
      const s = sections.get(sectionId);
      if (!s || !s.found || s.hidden) return;
      if (s.parsed) return;

      const res = parseSectionToTable(sectionId);
      if (res && res.table && res.table.rows && res.table.rows.length > 0) {
        adjustTableColumnsForSection(sectionId, res.table);
        applyTemplateStandardColumns(sectionId, res.table);
        applyGlobalFillFromMarker(sectionId, res.table);
      }
      s.parsed = true;
      s.table = res.table;
      s.debug = res.debug;
      s.parseError = res.error;
    }

    // ========= Export Excel per section =========
    function sanitizeSheetName(name) {
      let s = (name || "Sheet").toString();
      s = s.replace(/[\[\]\:\*\?\/\\]/g, "_");
      s = s.replace(/\s+/g, "");
      if (s.length > 31) s = s.slice(0, 31);
      if (!s) s = "Sheet";
      return s;
    }

    function buildSectionSheetName(sectionId) {
      const def = getStrategy().sectionDefs.find(d => d.id === sectionId);
      const label = def ? def.label : sectionId;
      const prefix = sectionId.toUpperCase().replaceAll("_", "-");
      return sanitizeSheetName(`${prefix}_${label}`);
    }

    function buildExportFileName(sectionId) {
      const def = getStrategy().sectionDefs.find(d => d.id === sectionId);
      const label = def ? def.label : sectionId;
      const pdfPart = currentPdfNamePrefix || "PDF";
      const bankName = getStrategy().name;
      return `${label}_${pdfPart}_${bankName}转换结果.xlsx`;
    }

    function buildWorksheetFromTable(table, keepStyles) {
      const cols = table.columns || [];
      const rows = table.rows || [];
      const ws = {};
      const allRows = [cols].concat(rows);
      let maxCol = cols.length;
      for (let r = 0; r < allRows.length; r++) {
        const row = allRows[r] || [];
        if (row.length > maxCol) maxCol = row.length;
        for (let c = 0; c < row.length; c++) {
          const addr = XLSX.utils.encode_cell({ r, c });
          // Force text format for all cells
          const cell = { v: String(row[c] ?? ""), t: "s", z: "@" };
          if (keepStyles) {
            const isHeader = r === 0;
            cell.s = {
              font: isHeader ? { bold: true } : {},
              alignment: {
                horizontal: c === 0 ? "left" : "left",
                vertical: "top",
                wrapText: true
              }
            };
          }
          ws[addr] = cell;
        }
      }
      ws["!ref"] = XLSX.utils.encode_range({
        s: { r: 0, c: 0 },
        e: { r: allRows.length - 1, c: Math.max(0, maxCol - 1) }
      });
      ws["!cols"] = cols.map(function (h) {
        const len = String(h || "").length;
        return { wch: Math.min(60, Math.max(10, len + 2)) };
      });
      return ws;
    }

    async function exportSectionXlsx(sectionId) {
      const s = sections.get(sectionId);
      if (!s || !s.found || s.hidden) {
        setError("该段未定位或已隐藏，无法导出。");
        return;
      }

      if (!s.parsed) {
        convertStatus.textContent = `正在解析并导出：${s.label}…`;
        await parseSectionIfNeeded(sectionId);
      }

      if (!s.table || !s.table.columns || !s.table.rows) {
        setError(`该段无法导出：未解析到表格（${s.parseError || "UNKNOWN"}）。可展开查看 debug。`);
        return;
      }

      const sheetName = buildSectionSheetName(sectionId);
      const wb = XLSX.utils.book_new();
      const ws = buildWorksheetFromTable(s.table, true);

      XLSX.utils.book_append_sheet(wb, ws, sheetName);

      const fileName = buildExportFileName(sectionId);
      XLSX.writeFile(wb, fileName);

      convertStatus.textContent = `已导出：${s.label}（${fileName}）`;
      setError("");
    }

    async function exportAllSectionsXlsx() {
      let fileCount = 0;
      const strat = getStrategy();
      for (const id of strat.sectionOrder) {
        const s = sections.get(id);
        if (!s || !s.found || s.hidden) continue;
        if (!s.parsed) {
          convertStatus.textContent = `正在解析：${s.label}…`;
          await parseSectionIfNeeded(id);
        }
        if (!s.table || !s.table.columns || !s.table.rows || !s.table.rows.length) continue;
        const sheetName = buildSectionSheetName(id);
        const wb = XLSX.utils.book_new();
        const ws = buildWorksheetFromTable(s.table, true);
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
        const fileName = buildExportFileName(id);
        XLSX.writeFile(wb, fileName);
        fileCount++;
      }
      if (!fileCount) {
        setError("没有可导出的段落。");
        return;
      }
      convertStatus.textContent = `已导出全部段落（${fileCount} 个 Excel 文件）。`;
      setError("");
    }

    // ========= Render =========
    function renderTableCellContent(value) {
      const text = (value ?? "").toString();
      return escapeHtml(text).replace(
        /([0-9０-９][0-9０-９A-Za-z０-９.,，:：+\-/%／()（）\s]*)/g,
        '<span class="table-number mono">$1</span>'
      );
    }

    function isNumericDominantCell(value) {
      const text = (value ?? "").toString().trim();
      if (!/[0-9０-９]/.test(text)) return false;
      const rest = text.replace(/[0-9０-９A-Za-z.,，:：+\-/%／()（）\s]/g, "");
      return rest.length === 0;
    }

    function renderTableHtml(table) {
      if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) {
        return `<div class="section-message">未解析到表格。</div>`;
      }
      if (table.rows.length === 0) {
        return `<div class="section-message">表格为空。</div>`;
      }

      const cols = table.columns.map(c => c || "");
      const rows = table.rows;

      return `
        <div class="section-table-wrap">
          <table class="vtbl">
            <thead>
              <tr>
                <th class="sysseq">#</th>
                ${cols.map(c => `<th>${escapeHtml(c)}</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${rows.map((r, idx) => `
                <tr>
                  <td class="sysseq mono">${idx + 1}</td>
                  ${cols.map((_, ci) => {
                    const value = (r[ci] ?? "").toString();
                    const cls = isNumericDominantCell(value) ? ` class="table-number-cell mono"` : "";
                    return `<td${cls}>${renderTableCellContent(value)}</td>`;
                  }).join("")}
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
    }

    function renderSectionBody(s) {
      if (!s.found) return `<div class="section-message">未定位到该标题。</div>`;
      if (s.hidden) return `<div class="section-message">该段内容仅为“无”（含虚线/噪声），已按规则隐藏。</div>`;

      if (!s.parsed) {
        return `<div class="section-message">已展开，首次展开会自动解析；也可直接点击右侧“导出 Excel”。</div>`;
      }

      if (!s.table) {
        return `
          <div class="section-message">未解析到表格（${escapeHtml(s.parseError || "UNKNOWN")}）。</div>
          ${s.debug ? `<pre class="snip mono">${escapeHtml(s.debug)}</pre>` : ""}
        `;
      }

      return renderTableHtml(s.table);
    }

    function renderSectionsList() {
      let shown = 0;
      let hidden = 0;
      const items = [];
      const strat = getStrategy();

      for (const id of strat.sectionOrder) {
        const s = sections.get(id);

        if (s.hidden) { hidden++; continue; }
        shown++;

        const isExpanded = expandedIds.has(id);

        const anchorInfo = (s.found && isExpanded)
          ? `标题锚点：P${s.page} · y=${s.y?.toFixed(1) ?? "-"}${
              s.parsed && s.table
                ? ` · rows=${s.table.rows.length} cols=${s.table.columns.length} 已抽取：${s.table.rows.length} 行 · ${s.table.columns.length} 列`
                : ""
            }`
          : "";

        const status = s.found
          ? `<span class="section-status section-status--ok">已定位</span><span class="section-anchor mono">P${s.page}</span>${
              anchorInfo ? `<span class="section-anchor section-anchor--detail mono">· ${anchorInfo}</span>` : ""
            }`
          : `<span class="section-status section-status--missing">未匹配</span>`;

        const actions = `
          <button type="button" data-act="jump" data-id="${id}"
            class="app-button app-button--secondary app-button--mini ${pdfObjectUrl ? "" : "opacity-40 cursor-not-allowed"}"
            ${pdfObjectUrl ? "" : "disabled"}>
            跳转
          </button>

          <button type="button" data-act="export" data-id="${id}"
            class="app-button app-button--accent app-button--mini ${s.found ? "" : "opacity-40 cursor-not-allowed"}"
            ${s.found ? "" : "disabled"}>
            导出 Excel
          </button>
        `;

        const body = (s.found && isExpanded)
          ? `<div class="section-card__body section-body-enter">
               ${renderSectionBody(s)}
             </div>`
          : "";

        items.push(`
          <article class="section-card ${isExpanded ? "is-expanded" : ""} ${s.found ? "section-card--interactive" : "section-card--disabled"}" data-id="${id}">
            <div class="section-card__header" data-id="${id}" aria-expanded="${isExpanded ? "true" : "false"}">
              <div class="section-card__meta">
                <div class="section-card__title">${escapeHtml(s.label)}</div>
                <div class="section-card__status">${status}</div>
              </div>
              <div class="section-card__actions">
                ${actions}
              </div>
            </div>
            ${body}
          </article>
        `);
      }

      shownCountEl.textContent = String(shown);
      hiddenCountEl.textContent = String(hidden);
      sectionsList.innerHTML = items.join("") || `<div class="sections-empty">无可显示项目。</div>`;
      bindKamiLiquidPointer(sectionsList);
    }

    async function toggleSectionCard(id) {
      if (!id) return;
      const s = sections.get(id);
      if (!s || !s.found || s.hidden) return;

      const willExpand = !expandedIds.has(id);
      expandedIds = willExpand ? new Set([id]) : new Set();

      if (willExpand && !s.parsed) {
        try {
          convertStatus.textContent = `正在解析：${s.label}…`;
          await parseSectionIfNeeded(id);
          convertStatus.textContent = `解析完成：${s.label}`;
        } catch (err) {
          console.error(err);
          setError(`解析失败：${s.label}`);
        }
      }

      renderSectionsList();
      if (willExpand) scrollExpandedSectionIntoView(id);
    }

    function scrollExpandedSectionIntoView(id) {
      if (!id || !sectionsList) return;
      requestAnimationFrame(() => {
        const card = sectionsList.querySelector(`.section-card[data-id="${CSS.escape(id)}"]`);
        if (!card) return;
        card.scrollIntoView({ block: "nearest", inline: "nearest" });
      });
    }

    // ========= Build flatLines =========
    async function buildAllLinesWithHeaderFooterCutAndEndTruncate() {
      flatLines = [];
      pageArtifacts = new Map();
      truncatedByEndMarker = false;
      filterStats = { total: 0, kept: 0, header: 0, footer: 0 };

      setProgress(0, totalPages);

      for (let p = 1; p <= totalPages; p++) {
        const page = await pdfDoc.getPage(p);
        const viewport = page.getViewport({ scale: 1.0 });

        const pageHeightPdfUnits = Array.isArray(page.view) ? (page.view[3] - page.view[1]) : null;
        const tc = await page.getTextContent();
        const opList = await page.getOperatorList();

        const lines = buildLinesFromTextContent(tc, viewport, pageHeightPdfUnits);
        const textItems = buildTextItemsFromTextContent(tc, viewport, pageHeightPdfUnits);
        const gridLines = extractGridLinesFromOperatorList(opList, viewport);
        pageArtifacts.set(p, {
          page: p,
          width: Number(viewport.width) || 0,
          height: Number(viewport.height) || 0,
          textItems,
          horizontalLines: gridLines.horizontal,
          verticalLines: gridLines.vertical
        });
        const pageStartIndex = flatLines.length;
        const strat = getStrategy();

        for (const ln of lines) {
          if (!ln || !ln.norm) continue;
          if (strat.lineFilterMode !== "footer-only" && isNoiseNorm(ln.norm)) continue;
          flatLines.push({ page: p, y: ln.y, text: ln.text, norm: ln.norm, tokens: ln.tokens });
        }

        const searchFrom = Math.max(0, pageStartIndex - 50);
        const markerIndex = findEndMarkerIndex(flatLines, searchFrom);
        if (markerIndex != null) {
          truncatedByEndMarker = true;
          flatLines = flatLines.slice(0, markerIndex);
          break;
        }

        setProgress(p, totalPages);
        await new Promise(r => setTimeout(r, 0));
      }

      setProgress(totalPages, totalPages);
    }

    // ========= Analyze titles =========
    async function analyzeTitlesAndSplit() {
      if (!pdfDoc) return;

      initSectionsState();
      showSectionsProcessing("正在提取文字层并识别标题...");
      convertStatus.textContent = "正在提取文字层并识别标题（无需 OCR）…";
      setError("");

      await buildAllLinesWithHeaderFooterCutAndEndTruncate();

      const strat = getStrategy();
      const starts = typeof strat.findSectionStarts === "function" ? strat.findSectionStarts() : [];

      starts.sort((a,b) => a.index - b.index);
      for (let i = 0; i < starts.length; i++) {
        const cur = starts[i];
        const next = starts[i + 1] ?? null;
        const s = sections.get(cur.id);
        const defaultEndIndex = next ? next.index : flatLines.length;
        let resolvedEndIndex = defaultEndIndex;
        if (s && typeof strat.resolveSectionEndIndex === "function") {
          const customEndIndex = strat.resolveSectionEndIndex(s, defaultEndIndex);
          if (
            Number.isFinite(customEndIndex) &&
            customEndIndex >= (s.matchEndIndex ?? s.startIndex ?? 0) &&
            customEndIndex <= defaultEndIndex
          ) {
            resolvedEndIndex = customEndIndex;
          }
        }
        s.endIndex = resolvedEndIndex;
      }

      let hidden = 0;
      for (const id of strat.sectionOrder) {
        const s = sections.get(id);
        if (!s.found) continue;
        const contentStart = s.matchEndIndex ?? (s.startIndex ?? 0);
        const shouldHide = typeof strat.shouldHideSection === "function"
          ? strat.shouldHideSection(s, contentStart)
          : false;
        if (shouldHide) {
          s.hidden = true;
          hidden++;
        }
      }
      if (typeof strat.finalizeVisibility === "function") {
        hidden += strat.finalizeVisibility();
      }

      const foundCount = starts.length;
      const endMsg = truncatedByEndMarker ? "（检测到结束标记，已截断）" : "";
      const hfMsg = typeof strat.buildFilterSummary === "function"
        ? strat.buildFilterSummary(filterStats)
        : `页眉过滤${filterStats.header}，页脚过滤${filterStats.footer}，保留${filterStats.kept}/${filterStats.total}`;
      const hiddenLabel = strat.emptyLabel || "仅无";
      convertStatus.textContent = `识别完成：命中 ${foundCount}/${strat.sectionOrder.length} 个标题。${endMsg} 已隐藏 ${hidden} 项“${hiddenLabel}”。（${hfMsg}）`;

      renderSectionsList();
      showSectionsList();
    }

    // ========= Jump bugfix =========
    let pdfFrameUrlSerial = 0;

    function schedulePdfObjectUrlRevoke(url) {
      if (!url) return;
      setTimeout(() => {
        try {
          URL.revokeObjectURL(url);
        } catch {}
      }, 15000);
    }

    function refreshPdfObjectUrl() {
      if (!pdfSourceBlob) return pdfObjectUrl;
      const previousUrl = pdfObjectUrl;
      pdfObjectUrl = URL.createObjectURL(pdfSourceBlob);
      schedulePdfObjectUrlRevoke(previousUrl);
      return pdfObjectUrl;
    }

    function buildViewerUrlForPage(page, options = {}) {
      const pageNumber = Number(page);
      const baseUrl = options.refreshObjectUrl ? refreshPdfObjectUrl() : pdfObjectUrl;
      const serial = ++pdfFrameUrlSerial;
      const fragmentParts = [];
      if (Number.isFinite(pageNumber) && pageNumber > 1) {
        fragmentParts.push(`page=${encodeURIComponent(String(pageNumber))}`);
      }
      fragmentParts.push("zoom=page-width");
      fragmentParts.push(`nav=${Date.now()}-${serial}`);
      return `${baseUrl}#${fragmentParts.join("&")}`;
    }

    let pdfFrameNavToken = 0;

    function resetPdfFrame() {
      const current = pdfFrame;
      if (!current?.parentNode) return pdfFrame;
      const next = document.createElement("iframe");
      next.id = current.id || "pdfFrame";
      next.title = current.title || "PDF Preview";
      next.className = current.className || "";
      next.style.colorScheme = "light";
      current.parentNode.replaceChild(next, current);
      pdfFrame = next;
      return pdfFrame;
    }

    function navigatePdfIframe(url, options = {}) {
      const {
        resetFrame = false,
        reapplyDelays = [90, 360, 1200]
      } = options;
      const targetFrame = resetFrame ? resetPdfFrame() : pdfFrame;
      const navToken = ++pdfFrameNavToken;
      const delays = Array.isArray(reapplyDelays) ? reapplyDelays.slice() : [30, 320, 1200];

      try {
        targetFrame.style.colorScheme = "light";
        targetFrame.src = "about:blank";
        for (const delay of delays) {
          setTimeout(() => {
            if (navToken !== pdfFrameNavToken) return;
            if (targetFrame !== pdfFrame) return;
            targetFrame.src = url;
          }, Math.max(0, Number(delay) || 0));
        }
      } catch {
        if (navToken === pdfFrameNavToken && targetFrame === pdfFrame) {
          targetFrame.src = url;
        }
      }
    }

    function jumpToSection(id) {
      const s = sections.get(id);
      if (!s || !s.page || !pdfObjectUrl) return;

      const page = Number(s.page);
      if (!Number.isFinite(page) || page <= 0) return;

      const url = buildViewerUrlForPage(page, { refreshObjectUrl: true });
      openInNewTab.href = url;
      navigatePdfIframe(url, {
        resetFrame: true,
        reapplyDelays: page === 1 ? [140, 520, 1500] : undefined
      });
    }

    // ========= Load / Clear =========
    async function loadPdfFromFile(file) {
      if (!file) return;
      if (file.type !== "application/pdf") {
        setError("请选择 PDF 文件（application/pdf）。");
        return;
      }

      setError("");
      const fullName = file.name || "";
      fileNameEl.textContent = fullName;
      const dotIdx = fullName.lastIndexOf(".");
      const baseName = dotIdx > 0 ? fullName.slice(0, dotIdx) : fullName;
      const safeBase = baseName.replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, "");
      currentPdfNamePrefix = safeBase.slice(0, 10) || "PDF";

      pdfSourceBlob = file;
      refreshPdfObjectUrl();

      const initUrl = buildViewerUrlForPage(1);
      pdfFrame.src = initUrl;

      openInNewTab.href = initUrl;
      openInNewTab.classList.remove("opacity-50", "pointer-events-none");

      emptyState.classList.add("hidden");
      if (sectionsPanel) sectionsPanel.classList.remove("hidden");
      showSectionsProcessing("正在加载 PDF...");
      runLayoutSmokeTests();

      convertStatus.textContent = "正在加载 PDF…";

      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      pdfDoc = await loadingTask.promise;

      totalPages = pdfDoc.numPages;
      setUIEnabled(true);

      const autoBank = await detectBankByFirstPageText();
      if (autoBank) {
        currentBank = autoBank;
        updateThemeColor(currentBank);
        const bankMsgs = {
          CCB: "已自动应用建行解析规则",
          BOC: "已自动应用中行解析规则",
          CMB: "已自动应用招行解析规则",
          ICBC: "已自动应用工行解析规则",
          CITIC: "已自动应用中信银行解析规则"
        };
        const msg = bankMsgs[autoBank] || `已自动应用${getStrategy().name}解析规则`;
        convertStatus.textContent = msg;
        console.info(msg);
      } else {
        const msg = "该银行暂未适配，已停止自动解析。";
        currentBank = null;
        updateThemeColor("DEFAULT");
        convertStatus.textContent = msg;
        console.info(msg);
        setUIEnabled(false);
        setSectionsPlaceholderContent({
          label: "Unsupported",
          message: "该银行暂未适配，请联系维护者配置规则。"
        });
        showSectionsPlaceholder();
        throw createUnsupportedBankError();
      }

      await analyzeTitlesAndSplit();
    }

    function clearAll() {
      pdfDoc = null;
      totalPages = 0;
      flatLines = [];
      pageArtifacts = new Map();
      expandedIds = new Set();
      truncatedByEndMarker = false;
      currentBank = null;
      pdfSourceBlob = null;

      if (pdfObjectUrl) {
        URL.revokeObjectURL(pdfObjectUrl);
        pdfObjectUrl = null;
      }

      pdfFrame.src = "about:blank";
      openInNewTab.href = "about:blank";
      openInNewTab.classList.add("opacity-50", "pointer-events-none");

      fileInput.value = "";
      fileNameEl.textContent = "未选择文件";
      convertStatus.textContent = "等待上传 PDF…";

      emptyState.classList.remove("hidden");
      setSectionsPlaceholderContent({ label: "Ready", message: "等待上传 PDF..." });
      showSectionsPlaceholder();
      updateThemeColor("DEFAULT");

      setUIEnabled(false);
      setProgress(0, 0);
      setError("");

      initSectionsState();
      runLayoutSmokeTests();
    }

    // ========= Event delegation =========
    function bindSectionsListDelegationOnce() {
      if (!sectionsList) return;
      if (sectionsList.__delegationBound) return;
      sectionsList.__delegationBound = true;

      sectionsList.addEventListener("click", async (e) => {
        const btn = e.target.closest("button");
        if (btn && sectionsList.contains(btn)) {
          const act = btn.dataset.act || btn.getAttribute("data-act");
          const id  = btn.dataset.id  || btn.getAttribute("data-id");

          if (!act) return;
          if (btn.disabled) return;

          e.preventDefault();
          e.stopPropagation();

          if (act === "jump") {
            if (!id) return;
            jumpToSection(id);
            return;
          }

          if (act === "export") {
            if (!id) return;
            try {
              await exportSectionXlsx(id);
            } catch (err) {
              console.error(err);
              setError("导出失败：请查看控制台错误信息。");
            }
            return;
          }
          return;
        }

        const header = e.target.closest(".section-card__header");
        if (!header || !sectionsList.contains(header)) return;

        const id = header.dataset.id || header.closest(".section-card")?.dataset.id;
        if (!id) return;

        e.preventDefault();
        await toggleSectionCard(id);
      }, false);
    }

    // ========= Events =========
    fileInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      try { await loadPdfFromFile(file); }
      catch (err) {
        console.error(err);
        setError(humanErrorMessage(err));
      }
    });

    clearBtn.addEventListener("click", () => clearAll());

    reanalyzeBtn.addEventListener("click", async () => {
      if (!pdfDoc) return;
      try { await analyzeTitlesAndSplit(); }
      catch (err) {
        console.error(err);
        setError("标题识别失败：请在控制台查看错误信息。");
      }
    });

    // Drag & Drop
    ["dragenter", "dragover"].forEach((evtName) => {
      dropZone.addEventListener(evtName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.add("ring-theme");
      });
    });
    ["dragleave", "drop"].forEach((evtName) => {
      dropZone.addEventListener(evtName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.remove("ring-theme");
      });
    });
    dropZone.addEventListener("drop", async (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      try { await loadPdfFromFile(file); }
      catch (err) {
        console.error(err);
        setError(humanErrorMessage(err));
      }
    });

    dropZone.addEventListener("click", (e) => {
      if (emptyState.classList.contains("hidden")) return;
      if (e.target.closest("#emptyState")) return;
      fileInput.click();
    });

    if (exportAllSectionsBtn) {
      exportAllSectionsBtn.addEventListener("click", async () => {
        if (!pdfDoc) {
          setError("请先加载并解析 PDF。");
          return;
        }
        try {
          await exportAllSectionsXlsx();
        } catch (err) {
          console.error(err);
          setError("批量导出失败：" + humanErrorMessage(err));
        }
      });
    }

    function syncPanelAlignment() {
      const leftPanel = document.getElementById("leftPanel");
      const rightPanel = sectionsPanel;
      if (!leftPanel || !rightPanel) return;
      if (window.matchMedia("(max-width: 1023px)").matches) {
        leftPanel.style.marginTop = "";
        leftPanel.style.minHeight = "";
        return;
      }
      const leftRect = leftPanel.getBoundingClientRect();
      const rightRect = rightPanel.getBoundingClientRect();
      const diffTop = leftRect.top - rightRect.top;
      if (diffTop > 0.5) leftPanel.style.marginTop = `${-diffTop}px`;
      else if (diffTop < -0.5) leftPanel.style.marginTop = "";
      else leftPanel.style.marginTop = "";
      if (rightRect.height > 0) leftPanel.style.minHeight = `${rightRect.height}px`;
    }

    function runLayoutSmokeTests() {
      try {
        const shell = document.querySelector('[data-role="header-shell"]');
        const actions = document.querySelector('[data-role="header-actions"]');
        if (shell && actions) {
          const shellRect = shell.getBoundingClientRect();
          const actionsRect = actions.getBoundingClientRect();
          if (Math.abs(shellRect.right - actionsRect.right) > 4) {
            console.warn("布局测试: 按钮未与左侧版面最右侧对齐");
          }
        }

        const panel = sectionsPanel;
        const placeholder = sectionsPlaceholder;
        if (panel && placeholder) {
          const panelRect = panel.getBoundingClientRect();
          const phRect = placeholder.getBoundingClientRect();
          if (phRect.height < panelRect.height * 0.4) {
            console.warn("布局测试: 未上传提示未充分占据表格整理区域高度");
          }
        }

        const leftCol = document.querySelector("main > :first-child");
        const rightCol = document.querySelector("main > :nth-child(2)");
        if (leftCol && rightCol) {
          const leftRect = leftCol.getBoundingClientRect();
          const rightRect = rightCol.getBoundingClientRect();

          // 底部对齐：允许 1px 以内误差
          if (Math.abs(leftRect.bottom - rightRect.bottom) > 1) {
            console.warn("布局测试: 左右版面底部未对齐", {
              leftBottom: leftRect.bottom,
              rightBottom: rightRect.bottom
            });
          }

          // 宽度比例检测：目标 4:6，允许 2% 误差
          const totalWidth = leftRect.width + rightRect.width;
          if (totalWidth > 0) {
            const leftRatio = leftRect.width / totalWidth;
            const diff = Math.abs(leftRatio - 0.4);
            if (diff > 0.02) {
              console.warn("布局测试: 左右宽度比例偏离 4:6", {
                leftRatio,
                rightRatio: 1 - leftRatio
              });
            }
          }
        }
        syncPanelAlignment();
      } catch (err) {
        console.warn("布局测试运行出错", err);
      }
    }

    // ========= Debug hooks =========
    async function loadPdfFromUrl(url) {
      if (!url) throw new Error("缺少样本地址。");
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`下载样本失败：${response.status}`);
      }
      const blob = await response.blob();
      const urlObj = new URL(url, window.location.href);
      const fileName = decodeURIComponent(urlObj.pathname.split("/").pop() || "sample.pdf");
      const file = new File([blob], fileName, { type: blob.type || "application/pdf" });
      await loadPdfFromFile(file);
      return fileName;
    }

    function buildSectionSnapshot(sectionId, previewRows = 2) {
      const section = sections.get(sectionId);
      if (!section) {
        return { id: sectionId, found: false, hidden: false, parsed: false, table: null };
      }

      const snapshot = {
        id: section.id,
        label: section.label,
        found: section.found,
        hidden: section.hidden,
        page: section.page,
        parsed: section.parsed,
        parseError: section.parseError || null,
        debug: section.debug || null,
        exportFileName: section.found && !section.hidden ? buildExportFileName(sectionId) : null,
        table: null
      };

      if (section.table) {
        snapshot.table = {
          columns: Array.isArray(section.table.columns) ? section.table.columns.slice() : [],
          rowCount: Array.isArray(section.table.rows) ? section.table.rows.length : 0,
          previewRows: Array.isArray(section.table.rows)
            ? section.table.rows.slice(0, previewRows).map((row) => row.slice())
            : []
        };
      }

      return snapshot;
    }

    async function buildLoadedPdfSnapshot(options = {}) {
      if (!pdfDoc) throw new Error("请先加载 PDF。");
      const previewRows = Math.max(0, Number(options.previewRows ?? 2) || 2);
      const parseAll = options.parseAll !== false;
      const strat = getStrategy();

      if (parseAll) {
        for (const id of strat.sectionOrder) {
          const section = sections.get(id);
          if (!section || !section.found || section.hidden) continue;
          await parseSectionIfNeeded(id);
        }
      }

      const sectionSnapshots = strat.sectionOrder.map((id) => buildSectionSnapshot(id, previewRows));
      const snapshot = {
        appVersion: APP_VERSION,
        generatedAt: new Date().toISOString(),
        pdfName: fileNameEl.textContent || null,
        pdfPageCount: totalPages || 0,
        bankId: strat.id,
        bankName: strat.name,
        foundSectionIds: sectionSnapshots.filter((s) => s.found).map((s) => s.id),
        hiddenSectionIds: sectionSnapshots.filter((s) => s.hidden).map((s) => s.id),
        parsedSectionIds: sectionSnapshots.filter((s) => s.parsed && !s.parseError).map((s) => s.id),
        failedSectionIds: sectionSnapshots.filter((s) => s.parsed && s.parseError).map((s) => s.id),
        sections: sectionSnapshots
      };

      window.__LATEST_SNAPSHOT__ = snapshot;
      document.documentElement.dataset.snapshotReady = "true";
      return snapshot;
    }

    function normalizePdfInputToFile(input, options = {}) {
      if (input instanceof File) return input;
      const fileName = options.fileName || "captured.pdf";
      const fileOptions = { type: "application/pdf" };
      if (input instanceof Blob) {
        return new File([input], fileName, { type: input.type || fileOptions.type });
      }
      if (input instanceof ArrayBuffer) {
        return new File([input], fileName, fileOptions);
      }
      if (ArrayBuffer.isView(input)) {
        const view = input;
        const buffer = view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength);
        return new File([buffer], fileName, fileOptions);
      }
      throw new Error("不支持的 PDF 输入类型。");
    }

    function buildWorkbookForSection(sectionId) {
      const s = sections.get(sectionId);
      if (!s || !s.found || s.hidden || !s.table || !s.table.columns || !s.table.rows) return null;
      const wb = XLSX.utils.book_new();
      const ws = buildWorksheetFromTable(s.table, true);
      XLSX.utils.book_append_sheet(wb, ws, buildSectionSheetName(sectionId));
      return {
        workbook: wb,
        section: s,
        fileName: buildExportFileName(sectionId),
        rowCount: s.table.rows.length,
        columnCount: s.table.columns.length
      };
    }

    function normalizeWorkbookArrayBuffer(output) {
      if (output instanceof ArrayBuffer) return output;
      if (ArrayBuffer.isView(output)) {
        return output.buffer.slice(output.byteOffset, output.byteOffset + output.byteLength);
      }
      throw new Error("无法生成 Excel ArrayBuffer。");
    }

    async function buildSectionExcelPayload(sectionId) {
      const s = sections.get(sectionId);
      if (!s || !s.found || s.hidden) return null;
      if (!s.parsed) await parseSectionIfNeeded(sectionId);
      if (!s.table || !s.table.columns || !s.table.rows || !s.table.rows.length) return null;

      const built = buildWorkbookForSection(sectionId);
      if (!built) return null;

      const output = XLSX.write(built.workbook, { bookType: "xlsx", type: "array" });
      return {
        sectionId,
        label: built.section.label,
        fileName: built.fileName,
        mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        arrayBuffer: normalizeWorkbookArrayBuffer(output),
        rowCount: built.rowCount,
        columnCount: built.columnCount
      };
    }

    async function buildAllSectionExcelPayloads() {
      const payloads = [];
      const strat = getStrategy();
      for (const id of strat.sectionOrder) {
        const payload = await buildSectionExcelPayload(id);
        if (payload) payloads.push(payload);
      }
      return payloads;
    }

    async function parseConfirmStructPdf(input, options = {}) {
      clearAll();
      const file = normalizePdfInputToFile(input, options);
      await loadPdfFromFile(file);
      const snapshot = await buildLoadedPdfSnapshot({
        parseAll: options.parseAll !== false,
        previewRows: options.previewRows ?? 2
      });
      const excelPayloads = options.includeExcelPayloads === false
        ? []
        : await buildAllSectionExcelPayloads();
      return {
        ...snapshot,
        excelPayloads,
        importableCount: excelPayloads.length
      };
    }

    async function initializeDebugHooks() {
      window.__BANK_CONFIRMATION_DEBUG__ = {
        loadPdfFromUrl,
        buildLoadedPdfSnapshot,
        getLatestSnapshot: () => window.__LATEST_SNAPSHOT__ || null
      };

      window.__CONFIRMSTRUCT_CORE__ = {
        parseConfirmStructPdf,
        buildSectionExcelPayload,
        buildAllSectionExcelPayloads,
        buildLoadedPdfSnapshot,
        getLatestSnapshot: () => window.__LATEST_SNAPSHOT__ || null
      };

      const params = new URLSearchParams(window.location.search);
      const samplePath = params.get("sample");
      const shouldSnapshot = params.get("snapshot") === "1";
      if (!samplePath) return;

      try {
        document.documentElement.dataset.snapshotReady = "loading";
        await loadPdfFromUrl(samplePath);
        if (shouldSnapshot) {
          const previewRows = Math.max(0, Number(params.get("previewRows") ?? 2) || 2);
          await buildLoadedPdfSnapshot({ parseAll: true, previewRows });
        }
      } catch (err) {
        document.documentElement.dataset.snapshotReady = "error";
        document.documentElement.dataset.snapshotError = String(err?.message || err || "UNKNOWN");
        console.error(err);
        setError(`调试自动加载失败：${humanErrorMessage(err)}`);
      }
    }
    function getFooterCutoffYPt() {
      const strat = getStrategy();
      const custom = Number(strat?.footerCutoffYPt);
      return Number.isFinite(custom) && custom > 0 ? custom : FOOTER_CUTOFF_Y_PT;
    }
