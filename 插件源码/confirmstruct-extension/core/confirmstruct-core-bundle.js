// ===== 开发源码/通用引擎/template-header-standardizer.js =====
(function initTemplateHeaderStandardizer() {
  const STANDARD_COLUMNS = Object.freeze({
    s1: Object.freeze(["账户名称", "银行账号", "币种", "利率", "账户类型", "账户余额", "是否属于资金归集（资金池或其他资金管理）账户", "起始日期", "终止日期", "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）", "备注"]),
    s2: Object.freeze(["借款人名称", "借款账号", "币种", "余额", "借款日期", "到期日期", "利率", "抵（质）押品/担保人", "备注"]),
    s3: Object.freeze(["账户名称", "银行账号", "币种", "注销账户日"]),
    s4: Object.freeze(["账户名称", "银行结算账号/借据编号/贷款账号", "资金借入方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"]),
    s5: Object.freeze(["账户名称", "银行结算账号/借据编号/贷款账号", "资金借出方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"]),
    s6_1: Object.freeze(["被担保人", "担保方式", "币种", "担保余额", "担保到期日", "担保合同编号", "备注"]),
    s6_2: Object.freeze(["被担保人", "担保方式", "币种", "担保金额", "担保到期日", "担保合同编号", "备注"]),
    s7: Object.freeze(["银行承兑汇票号码", "结算账户账号", "币种", "票面金额", "出票日", "到期日", "抵（质）押品"]),
    s8: Object.freeze(["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日", "贴现日", "贴现率", "贴现净额"]),
    s9: Object.freeze(["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日"]),
    s10: Object.freeze(["信用证号码", "受益人", "币种", "信用证金额", "到期日", "未使用金额"]),
    s11: Object.freeze(["类别", "合约号码", "贵行卖出币种", "贵行买入币种", "未履行的合约买卖金额", "汇率", "交收日期"]),
    s12: Object.freeze(["证券或其他产权文件名称", "证券代码或产权文件编号", "数量", "币种", "金额"]),
    s13: Object.freeze(["产品名称", "产品类型(封闭式/开放式)", "币种", "持有份额", "产品净值", "购买日", "到期日", "是否被用于担保或存在其他使用限制"]),
    s14: Object.freeze(["内容"]),
    s15: Object.freeze(["资金提供机构名称(即拨入资金的具体机构)", "资金提供机构账号", "资金使用机构名称(即向该具体机构拨出资金)", "资金使用机构账号", "币种", "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)", "备注"])
  });

  const COMMON_ALIASES = Object.freeze({
    s1: Object.freeze({
      "是否属于资金归集（资金池或其他资金管理）账户": Object.freeze(["是否属于资金归集账户"]),
      "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）": Object.freeze(["是否存在冻结、担保或其他使用限制"])
    }),
    s7: Object.freeze({
      "结算账户账号": Object.freeze(["结算账号", "银行账号"]),
      "抵（质）押品": Object.freeze(["抵(质)押品", "抵（质）押品/担保人", "抵(质)押品/担保人"])
    }),
    s12: Object.freeze({
      "证券或其他产权文件名称": Object.freeze(["有价证券或其他产权文件名称"])
    }),
    s13: Object.freeze({
      "产品类型(封闭式/开放式)": Object.freeze(["产品类型（封闭式/开放式）", "产品类型"])
    }),
    s15: Object.freeze({
      "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)": Object.freeze(["截止询证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)", "截至函证基准日拨入或拨出资金余额", "截止询证基准日拨入或拨出资金余额"])
    })
  });

  const bankAliasRegistry = Object.create(null);

  function normalizeHeaderKey(text) {
    if (!text) return "";
    return String(text)
      .replace(/[\s\u3000]/g, "")
      .replace(/（/g, "(")
      .replace(/）/g, ")")
      .replace(/．/g, ".")
      .replace(/[－–—]/g, "-")
      .replace(/：/g, ":")
      .replace(/，/g, ",")
      .replace(/、/g, ",")
      .replace(/\(\%\)|\(%\)|%/g, "");
  }

  function cloneAliasConfig(sectionMap) {
    const out = Object.create(null);
    for (const [sectionId, columnMap] of Object.entries(sectionMap || {})) {
      const sectionOut = Object.create(null);
      for (const [standardColumn, aliases] of Object.entries(columnMap || {})) {
        sectionOut[standardColumn] = Array.isArray(aliases) ? aliases.slice() : [];
      }
      out[sectionId] = sectionOut;
    }
    return out;
  }

  function registerBankAliases(bankId, sectionMap) {
    if (!bankId || !sectionMap || typeof sectionMap !== "object") return;
    if (!bankAliasRegistry[bankId]) {
      bankAliasRegistry[bankId] = Object.create(null);
    }
    const cloned = cloneAliasConfig(sectionMap);
    for (const [sectionId, columnMap] of Object.entries(cloned)) {
      if (!bankAliasRegistry[bankId][sectionId]) {
        bankAliasRegistry[bankId][sectionId] = Object.create(null);
      }
      for (const [standardColumn, aliases] of Object.entries(columnMap)) {
        bankAliasRegistry[bankId][sectionId][standardColumn] = aliases.slice();
      }
    }
  }

  function getStandardColumns(sectionId) {
    return Array.isArray(STANDARD_COLUMNS[sectionId]) ? STANDARD_COLUMNS[sectionId].slice() : null;
  }

  function getAliasCandidates(bankId, sectionId, standardColumn) {
    const candidates = [standardColumn];
    const commonSection = COMMON_ALIASES[sectionId];
    if (commonSection && Array.isArray(commonSection[standardColumn])) {
      candidates.push(...commonSection[standardColumn]);
    }
    const bankSection = bankAliasRegistry[bankId]?.[sectionId];
    if (bankSection && Array.isArray(bankSection[standardColumn])) {
      candidates.push(...bankSection[standardColumn]);
    }
    return candidates;
  }

  function buildSourceEntries(columns) {
    const entries = [];
    for (let i = 0; i < columns.length; i++) {
      entries.push({
        index: i,
        text: columns[i] == null ? "" : String(columns[i]),
        normalized: normalizeHeaderKey(columns[i]),
        used: false
      });
    }
    return entries;
  }

  function findMatchingSourceIndex(sourceEntries, candidates) {
    const normalizedCandidates = candidates
      .map((candidate) => normalizeHeaderKey(candidate))
      .filter(Boolean);
    if (!normalizedCandidates.length) return -1;

    for (const candidate of normalizedCandidates) {
      const hit = sourceEntries.find((entry) => !entry.used && entry.normalized === candidate);
      if (hit) {
        hit.used = true;
        return hit.index;
      }
    }

    return -1;
  }

  function standardizeTable({ bankId, sectionId, table }) {
    if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return;
    const standardColumns = getStandardColumns(sectionId);
    if (!standardColumns || !standardColumns.length) return;

    const sourceEntries = buildSourceEntries(table.columns);
    const matchedIndexes = standardColumns.map((columnName) =>
      findMatchingSourceIndex(sourceEntries, getAliasCandidates(bankId, sectionId, columnName))
    );

    const allMatchedByPosition =
      table.columns.length === standardColumns.length &&
      matchedIndexes.every((index, position) => index === position);

    table.columns = standardColumns.slice();
    if (allMatchedByPosition) return;

    table.rows = table.rows.map((row) => {
      const sourceRow = Array.isArray(row) ? row : [];
      return matchedIndexes.map((index) => (index >= 0 && index < sourceRow.length) ? sourceRow[index] : "");
    });
  }

  window.__EBANK_TEMPLATE_HEADER_STANDARDIZER__ = {
    getStandardColumns,
    registerBankAliases,
    standardizeTable,
    normalizeHeaderKey
  };
})();

// ===== 开发源码/通用引擎/runtime.js =====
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

// ===== 开发源码/银行规则/中国建设银行/规则包.js =====
const CCB_PHYSICAL_TABLE_SECTIONS = new Set(["s1", "s2", "s3", "s6_1", "s6_2", "s7", "s8", "s9", "s10", "s13", "s15"]);

(function registerCcbBankRule() {
  registerBankRule({
    id: "CCB",
    name: "中国建设银行",
    detectPriority: 20,
    lineFilterMode: "footer-only",
    emptyLabel: "无此事项信息",
    detectorPhrases: [
      "如需核验回函内容有效性，可以通过微信扫描二维码，进入我行官方微信小程序查验函证内容，核验期限为近1年。"
    ],
    sectionOrder: [
      "s1","s2","s3","s4","s5","s6_1","s6_2","s7","s8","s9","s10","s11","s12","s13","s14","s15"
    ],
    sectionDefs: [
      { id: "s1",  label: "1. 银行存款", re: /^1\.?银行存款/ },
      { id: "s2",  label: "2. 银行借款", re: /^2\.?银行借款/ },
      { id: "s3",  label: "3. 自…至…期间内注销的银行存款账户（或仅“注销的银行存款账户”）",
        re: /^3\.?自\d{4}年\d{1,2}月\d{1,2}日起至\d{4}年\d{1,2}月\d{1,2}日期间内注销的银行存款账户/
      },
      { id: "s4",  label: "4. 本公司作为委托人的委托贷款", re: /^4\.?本公司作为委托人的委托贷款/ },
      { id: "s5",  label: "5. 本公司作为借款人的委托贷款", re: /^5\.?本公司作为借款人的委托贷款/ },
      { id: "s6_1", label: "6.(1) 担保-本公司为其他单位提供的、以贵行为担保受益人的担保",
        re: /^6\.?\(?1\)?担保-?本公司为其他单位提供的,?以贵行为担保受益人的担保/
      },
      { id: "s6_2", label: "6.(2) 担保-贵行向本公司提供的担保(如保函业务、备用信用证业务等)",
        re: /^6\.?\(?2\)?担保-?贵行向本公司提供的担保\(如保函业务,备用信用证业务等\)/
      },
      { id: "s7",  label: "7. 本公司为出票人且由贵行承兑而尚未支付的银行承兑汇票",
        re: /^7\.?本公司为出票人且由贵行承兑而尚未支付的银行承兑汇票/
      },
      { id: "s8",  label: "8. 本公司向贵行已贴现而尚未到期的商业汇票",
        re: /^8\.?本公司向贵行已贴现而尚未到期的商业汇票/
      },
      { id: "s9",  label: "9. 本公司为持票人且由贵行托收(或由本公司提示付款)的商业汇票",
        re: /^9\.?本公司为持票人且由贵行托收\(或由本公司提示付款\)的商业汇票/
      },
      { id: "s10", label: "10. 本公司为申请人、由贵行开具的、未履行完毕的不可撤销信用证",
        re: /^10\.?本公司为申请人,由贵行开具的,未履行完毕的不可撤销信用证/
      },
      { id: "s11", label: "11. 本公司与贵行之间未履行完毕的外汇买卖合约",
        re: /^11\.?本公司与贵行之间未履行完毕的外汇买卖合约/
      },
      { id: "s12", label: "12. 本公司存放于贵行托管的证券或其他产权文件",
        re: /^12\.?本公司存放于贵行托管的证券或其他产权文件/
      },
      { id: "s13", label: "13. 本公司购买的由贵行发行的未到期银行理财产品",
        re: /^13\.?本公司购买的由贵行发行的未到期银行理财产品/
      },
      { id: "s14", label: "14. 其他", re: /^14\.?其他/ },
      { id: "s15", label: "15. 附表 资金归集（资金池或其他资金管理）账户具体信息",
        re: /^15\.?附表资金归集\(资金池或其他资金管理\)账户具体信息/
      }
    ],
    matchesFirstPage(raw, rawNorm) {
      return this.detectorPhrases.some((phrase) => raw.includes(phrase) || rawNorm.includes(normalizeText(phrase)));
    },
    findSectionStarts() {
      const starts = [];
      const foundSet = new Set();

      for (const def of this.sectionDefs) {
        const hit = findByConcatRegex(flatLines, def.re, 12, 0);
        if (!hit) continue;
        foundSet.add(def.id);
        starts.push({ id: def.id, ...hit });
        syncSectionAnchor(def.id, hit);
      }

      if (!foundSet.has("s3")) {
        const hit3 = findS3FuzzyCCB(flatLines);
        if (hit3) {
          foundSet.add("s3");
          starts.push({ id: "s3", ...hit3 });
          syncSectionAnchor("s3", hit3);
        }
      }

      if (!foundSet.has("s15")) {
        const hit15 = findS15FuzzyCCB(flatLines);
        if (hit15) {
          foundSet.add("s15");
          starts.push({ id: "s15", ...hit15 });
          syncSectionAnchor("s15", hit15);
        }
      }

      return starts;
    },
    shouldHideSection(section, contentStartIndex) {
      return detectNoItemSectionCCB(section, contentStartIndex);
    },
    finalizeVisibility() {
      const s15 = sections.get("s15");
      if (s15 && !s15.found && !s15.hidden) {
        s15.hidden = true;
        return 1;
      }
      return 0;
    },
    parseSectionToTable(sectionId) {
      return parseSectionToTableCCB(sectionId);
    },
    adjustTableColumns(sectionId, table) {
      adjustTableColumnsForSectionLegacyCCB(sectionId, table);
    },
    templateColumnAliases: {
      s1: {
        "是否属于资金归集（资金池或其他资金管理）账户": ["是否属于资金归集账户"],
        "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）": ["是否存在冻结、担保或其他使用限制"]
      },
      s7: {
        "结算账户账号": ["结算账号", "银行账号"],
        "抵（质）押品": ["抵（质）押品/担保人", "抵(质)押品/担保人"]
      },
      s12: {
        "证券或其他产权文件名称": ["有价证券或其他产权文件名称"]
      },
      s13: {
        "产品类型(封闭式/开放式)": ["产品类型（封闭式/开放式）", "产品类型"]
      },
      s15: {
        "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)": [
          "截止询证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)",
          "截至函证基准日拨入或拨出资金余额",
          "截止询证基准日拨入或拨出资金余额"
        ]
      }
    },
    buildFilterSummary(stats) {
      return `页脚过滤${stats.footer}，保留${stats.kept}/${stats.total}`;
    }
  });
})();

// ========= CCB 专用实现（由 runtime.js 收口） =========

    function detectNoItemSectionCCB(section, contentStartIdx) {
      const end = Math.min(section.endIndex ?? flatLines.length, flatLines.length);
      const baseStart = Math.min(
        contentStartIdx ?? 0,
        (section.startIndex != null ? section.startIndex : (contentStartIdx ?? 0))
      );
      const start = Math.max(0, baseStart);
      if (end <= start) return false;

      const slice = flatLines.slice(start, end);
      let hit = -1;
      for (let i = 0; i < slice.length; i++) {
        if (slice[i]?.norm?.includes(NO_ITEM_TOKEN)) { hit = i; break; }
      }
      if (hit < 0) return false;

      for (let i = hit; i < slice.length; i++) {
        const n = slice[i]?.norm || "";
        if (!n) continue;
        if (n.includes("序号")) return false;
      }
      return true;
    }

    function findS3FuzzyCCB(flat) {
      const reNo3 = /^3[\.、]/;
      const key = "注销的银行存款账户";
      const WINDOW = 40;

      for (let i = 0; i < flat.length; i++) {
        if (!reNo3.test(flat[i].norm)) continue;
        let acc = "";
        for (let j = i; j < Math.min(flat.length, i + WINDOW); j++) {
          acc += flat[j].norm;
          if (acc.includes(key)) return { index: i, page: flat[i].page, y: flat[i].y, matchEndIndex: j + 1 };
        }
      }
      return null;
    }

    function findS15FuzzyCCB(flat) {
      const reNo15 = /^15[\.、]/;
      const k0 = "附表";
      const k1 = "资金归集";
      const k2 = "账户具体信息";
      const WINDOW = 60;

      for (let i = 0; i < flat.length; i++) {
        if (!reNo15.test(flat[i].norm)) continue;
        let acc = "";
        for (let j = i; j < Math.min(flat.length, i + WINDOW); j++) {
          acc += flat[j].norm;
          if (acc.includes(k0) && acc.includes(k1) && acc.includes(k2)) {
            return { index: i, page: flat[i].page, y: flat[i].y, matchEndIndex: j + 1 };
          }
        }
      }
      return null;
    }

    function colIndexByXCCB(anchorX, colStarts) {
      const idx = upperBound(colStarts, anchorX) - 1;
      return Math.max(0, Math.min(colStarts.length - 1, idx));
    }

    function mergeHeaderTokensSameLineCCB(tokens) {
      const merged = [];
      let cur = null;

      const sorted = (tokens || []).slice().sort((a,b)=>a.x-b.x);
      for (const t of sorted) {
        const raw = (t.text ?? "").trim();
        if (!raw) continue;

        if (!cur) {
          cur = { startX: t.x, text: raw, lastX: t.x };
          continue;
        }

        const gap = t.x - cur.lastX;
        const singleChar = raw.length === 1;
        const curIsSeq = cur.text.includes("序号");
        const rawIsSeq = raw.includes("序号");
        const canMergeSeq = (cur.text === "序" && raw === "号");

        if (!curIsSeq && !rawIsSeq && (gap <= HEADER_TOKEN_MERGE_GAP || (singleChar && gap <= HEADER_SINGLE_CHAR_GAP))) {
          cur.text += raw;
          cur.lastX = t.x;
        } else if (canMergeSeq && gap <= HEADER_SINGLE_CHAR_GAP) {
          cur.text += raw;
          cur.lastX = t.x;
        } else {
          merged.push({ startX: cur.startX, text: cur.text });
          cur = { startX: t.x, text: raw, lastX: t.x };
        }
      }
      if (cur) merged.push({ startX: cur.startX, text: cur.text });
      return merged;
    }

    function isRowStartLineStrictCCB(line, colStarts) {
      if (!colStarts || colStarts.length < 2) return false;
      const seqStart = colStarts[0];
      const seqEnd = colStarts[1];
      const left = seqStart - ROW_MARK_X_PAD;
      const right = seqEnd + ROW_MARK_X_PAD;
      const leftBandEnd = seqStart + SEQ_LEFT_BAND_PT;

      const toks = (line.tokens ?? []).slice().sort((a,b)=>a.x-b.x);
      for (const t of toks) {
        const raw = (t.text ?? "").trim();
        if (!SEQ_TOKEN_RE.test(raw)) continue;

        const xAnchor = Number.isFinite(t.xMid) ? t.xMid : t.x;
        if (xAnchor >= left && xAnchor <= right && xAnchor >= seqStart && xAnchor <= leftBandEnd) {
          const n = Number(raw);
          if (Number.isFinite(n) && n >= 1 && n <= 999) return true;
        }
      }
      return false;
    }

    function buildHeaderCandidateCCB(flat, hStart, rangeEnd) {
      const firstLine = flat[hStart];
      const headTokens = (firstLine?.tokens ?? []);
      if (!headTokens.length) return null;

      let headSegments = mergeHeaderTokensSameLineCCB(headTokens);
      headSegments = trySplitS1HeaderSegmentsCCB(headSegments, headTokens);
      if (headSegments.length < 2) return null;

      const colStarts = headSegments.map(sg => sg.startX);
      const colLabels = headSegments.map(sg => sg.text);

      let firstRowLine = -1;
      const scanLimit = Math.min(rangeEnd, hStart + 160);
      for (let i = hStart + 1; i < scanLimit; i++) {
        if (isRowStartLineStrictCCB(flat[i], colStarts)) { firstRowLine = i; break; }
      }
      if (firstRowLine < 0) return null;

      for (let li = hStart + 1; li <= firstRowLine - 1; li++) {
        const toks = (flat[li].tokens ?? []).slice().sort((a,b)=>a.x-b.x);
        for (const t of toks) {
          const txt = (t.text ?? "").trim();
          if (!txt) continue;
          const xAnchor = (Number.isFinite(t.xMid) ? t.xMid : t.x) + HEADER_COL_ASSIGN_PAD;
          const idx = colIndexByXCCB(xAnchor, colStarts);
          colLabels[idx] = (colLabels[idx] || "") + txt;
        }
      }

      return {
        hStart,
        firstRowLine,
        headerEnd: firstRowLine - 1,
        colStarts,
        columns: colLabels.map(x => x.trim())
      };
    }

    function trySplitS1HeaderSegmentsCCB(headSegments, headTokens) {
      const lineNorm = normalizeText(headTokens.map(t => t.text || "").join(""));
      if (!lineNorm.includes("序号类型编号")) return headSegments;

      let mergedToken = null;
      for (const t of headTokens) {
        const n = normalizeText(t.text || "");
        if (n.includes("序号类型编号")) { mergedToken = t; break; }
      }
      if (!mergedToken || !Number.isFinite(mergedToken.w) || mergedToken.w <= 0) return headSegments;

      const baseX = mergedToken.x;
      const w = mergedToken.w;
      const seqSeg = { startX: baseX, text: "序号" };
      const typeSeg = { startX: baseX + w / 3, text: "类型" };
      const codeSeg = { startX: baseX + (w * 2) / 3, text: "编号" };

      const rest = headSegments.filter(s => {
        const n = normalizeText(s.text || "");
        if (!n) return false;
        if (n.includes("序号") || n.includes("类型") || n.includes("编号")) return false;
        return s.startX > baseX + w * 0.6;
      });

      return [seqSeg, typeSeg, codeSeg, ...rest];
    }

    function findTableHeaderCandidatesCCB(flat, start, end) {
      const cands = [];
      for (let i = start; i < end; i++) {
        const line = flat[i];
        if (!line?.tokens?.length) continue;
        if (!line.norm.includes("序号")) continue;
        if (/^\d+/.test(line.norm)) continue;

        const model = buildHeaderCandidateCCB(flat, i, end);
        if (!model) continue;
        if (model.columns.length < 2) continue;
        if (!normalizeText(model.columns[0]).includes("序号")) continue;

        cands.push(model);
        i = model.headerEnd;
      }

      for (let k = 0; k < cands.length; k++) {
        const cur = cands[k];
        const next = cands[k + 1];
        cur.segmentEnd = next ? next.hStart : end;
      }
      return cands;
    }

    function parseTableFromCandidateCCB(flat, cand) {
      const start = cand.firstRowLine;
      const end = cand.segmentEnd;
      const colStarts = cand.colStarts;

      const rowStarts = [];
      for (let i = start; i < end; i++) {
        if (isRowStartLineStrictCCB(flat[i], colStarts)) rowStarts.push(i);
      }
      if (!rowStarts.length) return null;

      const rows = [];
      for (let r = 0; r < rowStarts.length; r++) {
        const rs = rowStarts[r];
        const re = (r + 1 < rowStarts.length) ? rowStarts[r + 1] : end;

        const cells = Array.from({ length: colStarts.length }, () => "");
        for (let li = rs; li < re; li++) {
          const toks = (flat[li].tokens ?? []).slice().sort((a,b)=>a.x-b.x);
          if (!toks.length) continue;

          const lineParts = Array.from({ length: colStarts.length }, () => []);
          for (const t of toks) {
            const txt = (t.text ?? "");
            if (!txt.trim()) continue;
            const xAnchor = Number.isFinite(t.xMid) ? t.xMid : t.x;
            const c = colIndexByXCCB(xAnchor, colStarts);
            lineParts[c].push(txt);
          }

          for (let c = 0; c < lineParts.length; c++) {
            const part = lineParts[c].join("").replace(/[\r\n]+/g, "").trim();
            if (!part) continue;
            cells[c] = (cells[c] || "") + part;
          }
        }

        if (cells.join("").trim().length === 0) continue;
        for (let i = 0; i < cells.length; i++) cells[i] = (cells[i] || "").replace(/[\r\n]+/g, "");
        rows.push(cells);
      }

      return { columns: cand.columns, rows };
    }

    function parseTableFromCandidateCCBWithAnchor(flat, cand, anchorMode) {
      const start = cand.firstRowLine;
      const end = cand.segmentEnd;
      const colStarts = cand.colStarts;

      const rowStarts = [];
      for (let i = start; i < end; i++) {
        if (isRowStartLineStrictCCB(flat[i], colStarts)) rowStarts.push(i);
      }
      if (!rowStarts.length) return null;

      const rows = [];
      for (let r = 0; r < rowStarts.length; r++) {
        const rs = rowStarts[r];
        const re = (r + 1 < rowStarts.length) ? rowStarts[r + 1] : end;

        const cells = Array.from({ length: colStarts.length }, () => "");
        for (let li = rs; li < re; li++) {
          const toks = (flat[li].tokens ?? []).slice().sort((a,b)=>a.x-b.x);
          if (!toks.length) continue;

          const lineParts = Array.from({ length: colStarts.length }, () => []);
          for (const t of toks) {
            const txt = (t.text ?? "");
            if (!txt.trim()) continue;
            const xAnchor = anchorMode === "left"
              ? (Number.isFinite(t.x) ? t.x : t.xMid)
              : (Number.isFinite(t.xMid) ? t.xMid : t.x);
            const c = colIndexByXCCB(xAnchor, colStarts);
            lineParts[c].push(txt);
          }

          for (let c = 0; c < lineParts.length; c++) {
            const part = lineParts[c].join("").replace(/[\r\n]+/g, "").trim();
            if (!part) continue;
            cells[c] = (cells[c] || "") + part;
          }
        }

        if (cells.join("").trim().length === 0) continue;
        for (let i = 0; i < cells.length; i++) cells[i] = (cells[i] || "").replace(/[\r\n]+/g, "");
        rows.push(cells);
      }

      return { columns: cand.columns, rows };
    }

    function pickCandidateByKeywordsCCB(cands, keywords) {
      for (const c of cands) {
        const h = normalizeText((c.columns || []).join(" "));
        let ok = true;
        for (const k of keywords) {
          if (!h.includes(normalizeText(k))) { ok = false; break; }
        }
        if (ok) return c;
      }
      return null;
    }

    function extractSeqFromCellCCB(cell0) {
      const m = normalizeText(cell0 || "").match(/^(\d{1,3})/);
      return m ? Number(m[1]) : null;
    }

    function mergeTwoTablesBySeqCCB(left, right) {
      if (!left || !right) return left || null;

      const lCols = left.columns || [];
      const rCols = right.columns || [];
      const mergedCols = lCols.concat(rCols.slice(1));

      const rMap = new Map();
      for (const row of right.rows || []) {
        const seq = extractSeqFromCellCCB(row?.[0]);
        if (seq == null) continue;
        rMap.set(seq, row);
      }

      const mergedRows = [];
      for (const lrow of left.rows || []) {
        const seq = extractSeqFromCellCCB(lrow?.[0]);
        const rrow = (seq != null) ? rMap.get(seq) : null;
        const addon = rrow ? rrow.slice(1) : Array.from({ length: Math.max(0, rCols.length - 1) }, () => "");
        mergedRows.push((lrow || []).concat(addon));
      }

      return { columns: mergedCols, rows: mergedRows };
    }

    function postProcessS1TypeCodeCCB(table) {
      if (!table || !Array.isArray(table.rows) || !Array.isArray(table.columns)) return table;

      const norm = (s) => (s ?? "").toString().replace(/\s+/g, "");
      const typeIdx = (() => {
        const i = table.columns.findIndex(c => normalizeText(c) === "类型");
        return i >= 0 ? i : -1;
      })();
      const codeIdx = (() => {
        const i = table.columns.findIndex(c => normalizeText(c) === "编号");
        return i >= 0 ? i : -1;
      })();

      if (typeIdx < 0 || codeIdx < 0) return table;

      for (const row of table.rows) {
        if (!row || row.length <= Math.max(typeIdx, codeIdx)) continue;

        const typeRaw = norm(row[typeIdx]);
        if (!typeRaw) continue;

        const m = typeRaw.match(/^(活期|定期)(.+)$/);
        if (!m) continue;

        const typeOnly = m[1];
        const extra = norm(m[2]);

        row[typeIdx] = typeOnly;

        if (!extra) continue;

        const codeRaw = norm(row[codeIdx]);
        if (!codeRaw) {
          row[codeIdx] = extra;
        } else if (!codeRaw.includes(extra)) {
          row[codeIdx] = extra + codeRaw;
        }
      }
      return table;
    }

    function postProcessCurrencyRateCCB(table) {
      if (!table || !Array.isArray(table.rows) || !Array.isArray(table.columns)) return table;

      const ccyIdx = table.columns.findIndex(c => normalizeText(c) === "币种");
      const rateIdx = table.columns.findIndex(c => normalizeText(c).includes("利率"));
      if (ccyIdx < 0 || rateIdx < 0) return table;

      const norm = (s) => (s ?? "").toString().replace(/\s+/g, "");
      const rateRe = /(\d{1,3}(?:\.\d+)?)/;

      for (const row of table.rows) {
        if (!row || row.length <= Math.max(ccyIdx, rateIdx)) continue;
        const ccyRaw = norm(row[ccyIdx]);
        if (!ccyRaw) continue;

        const m = ccyRaw.match(/^([\u4e00-\u9fa5A-Za-z]+)(\d{1,3}(?:\.\d+)?)$/);
        if (!m) continue;

        const ccyText = m[1];
        const rateText = m[2];

        row[ccyIdx] = ccyText;

        const existRate = norm(row[rateIdx]);
        if (!existRate) {
          row[rateIdx] = rateText;
        } else if (!rateRe.test(existRate)) {
          row[rateIdx] = rateText + existRate;
        }
      }
      return table;
    }

    function pickIndexByNamesCCB(columns, names, fallbackIdx) {
      if (Array.isArray(columns)) {
        for (const name of names) {
          const n = normalizeText(name);
          if (!n) continue;
          const idx = columns.findIndex(c => normalizeText(c) === n);
          if (idx >= 0) return idx;
        }
      }
      return (Number.isFinite(fallbackIdx) ? fallbackIdx : -1);
    }

    function getCellByIndex(row, idx) {
      if (!row || idx == null || idx < 0 || idx >= row.length) return "";
      return (row[idx] ?? "").toString();
    }

    function normalizeValueCell(val) {
      return (val ?? "").toString().trim();
    }

    function joinWithDash(a, b) {
      const aa = normalizeValueCell(a);
      const bb = normalizeValueCell(b);
      if (!aa && !bb) return "";
      if (aa && bb) return `${aa}-${bb}`;
      return aa || bb;
    }

    function joinWithSpace(a, b) {
      const aa = normalizeValueCell(a);
      const bb = normalizeValueCell(b);
      if (!aa && !bb) return "";
      if (aa && bb) return `${aa} ${bb}`;
      return aa || bb;
    }

    function formatRatePercentCCB(val) {
      const raw = normalizeValueCell(val);
      if (!raw) return "";
      if (/%|％/.test(raw)) return raw;
      if (/^-?[\d.]+$/.test(raw)) return `${raw}%`;
      return raw;
    }

    function transformS1StandardCCB(table) {
      if (!table || !Array.isArray(table.rows) || !Array.isArray(table.columns)) return table;

      const cols = table.columns;
      const idxAccountName = pickIndexByNamesCCB(cols, ["账户名称"], 4);
      const idxBankAcc = pickIndexByNamesCCB(cols, ["银行账号"], 3);
      const idxTermNo = pickIndexByNamesCCB(cols, ["定期笔号"], 5);
      const idxCurrency = pickIndexByNamesCCB(cols, ["币种"], 6);
      const idxRate = pickIndexByNamesCCB(cols, ["利率(%)","利率"], 7);
      const idxType = pickIndexByNamesCCB(cols, ["类型"], 1);
      const idxAccountType = pickIndexByNamesCCB(cols, ["账户类型"], 10);
      const idxBalance = pickIndexByNamesCCB(cols, ["账户余额"], 8);
      const idxCol1 = pickIndexByNamesCCB(cols, ["栏位1"], 9);
      const idxStartDate = pickIndexByNamesCCB(cols, ["起始日期"], 11);
      const idxEndDate = pickIndexByNamesCCB(cols, ["终止日期"], 12);
      const idxCol2 = pickIndexByNamesCCB(cols, ["栏位2"], 13);
      const idxRemark = pickIndexByNamesCCB(cols, ["备注"], 14);

      const outCols = [
        "账户名称",
        "银行账号",
        "币种",
        "利率",
        "账户类型",
        "账户余额",
        "是否属于资金归集（资金池或其他资金管理）账户",
        "起始日期",
        "终止日期",
        "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）",
        "备注"
      ];

      const rows = table.rows.map(row => {
        const accountName = getCellByIndex(row, idxAccountName);
        const bankAcc = getCellByIndex(row, idxBankAcc);
        const termNo = getCellByIndex(row, idxTermNo);
        const currency = getCellByIndex(row, idxCurrency);
        const rate = formatRatePercentCCB(getCellByIndex(row, idxRate));
        const type = getCellByIndex(row, idxType);
        const accountType = getCellByIndex(row, idxAccountType);
        const balance = getCellByIndex(row, idxBalance);
        const col1 = getCellByIndex(row, idxCol1);
        const startDate = getCellByIndex(row, idxStartDate);
        const endDate = getCellByIndex(row, idxEndDate);
        const col2 = getCellByIndex(row, idxCol2);
        const remark = getCellByIndex(row, idxRemark);

        return [
          normalizeValueCell(accountName),
          joinWithDash(bankAcc, termNo),
          normalizeValueCell(currency),
          joinWithSpace(type, rate),
          normalizeValueCell(accountType),
          normalizeValueCell(balance),
          normalizeValueCell(col1),
          normalizeValueCell(startDate),
          normalizeValueCell(endDate),
          normalizeValueCell(col2),
          normalizeValueCell(remark)
        ];
      });

      return { columns: outCols, rows };
    }

    function transformS2StandardCCB(table) {
      if (!table || !Array.isArray(table.rows) || !Array.isArray(table.columns)) return table;

      const cols = table.columns;
      const idxBorrower = pickIndexByNamesCCB(cols, ["借款人名称"], 0);
      const idxLoanAcc = pickIndexByNamesCCB(cols, ["借款账号"], 1);
      const idxCurrency = pickIndexByNamesCCB(cols, ["币种"], 2);
      const idxBalance = pickIndexByNamesCCB(cols, ["余额"], 3);
      const idxStartDate = pickIndexByNamesCCB(cols, ["借款日期"], 4);
      const idxEndDate = pickIndexByNamesCCB(cols, ["到期日期"], 5);
      const idxRate = pickIndexByNamesCCB(cols, ["利率(%)","利率"], 6);
      const idxCol1 = pickIndexByNamesCCB(cols, ["栏位1"], 7);
      const idxRemark = pickIndexByNamesCCB(cols, ["备注"], 8);

      const outCols = [
        "借款人名称",
        "借款账号",
        "币种",
        "余额",
        "借款日期",
        "到期日期",
        "利率",
        "抵（质）押品/担保人",
        "备注"
      ];

      const rows = table.rows.map(row => ([
        normalizeValueCell(getCellByIndex(row, idxBorrower)),
        normalizeValueCell(getCellByIndex(row, idxLoanAcc)),
        normalizeValueCell(getCellByIndex(row, idxCurrency)),
        normalizeValueCell(getCellByIndex(row, idxBalance)),
        normalizeValueCell(getCellByIndex(row, idxStartDate)),
        normalizeValueCell(getCellByIndex(row, idxEndDate)),
        formatRatePercentCCB(getCellByIndex(row, idxRate)),
        normalizeValueCell(getCellByIndex(row, idxCol1)),
        normalizeValueCell(getCellByIndex(row, idxRemark))
      ]));

      return { columns: outCols, rows };
    }

    function applyRatePercentByHeaderCCB(table) {
      if (!table || !Array.isArray(table.rows) || !Array.isArray(table.columns)) return table;
      const rateCols = [];
      for (let i = 0; i < table.columns.length; i++) {
        const n = normalizeText(table.columns[i] || "");
        if (n.includes("率(%)")) rateCols.push(i);
      }
      if (!rateCols.length) return table;

      for (const row of table.rows) {
        if (!row) continue;
        for (const idx of rateCols) {
          if (idx < 0 || idx >= row.length) continue;
          row[idx] = formatRatePercentCCB(row[idx]);
        }
      }
      return table;
    }

    function removeColumnAtCCB(table, idx) {
      if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return table;
      if (!Number.isFinite(idx) || idx < 0 || idx >= table.columns.length) return table;
      const columns = table.columns.slice(0, idx).concat(table.columns.slice(idx + 1));
      const rows = table.rows.map(r => {
        const row = r || [];
        return row.slice(0, idx).concat(row.slice(idx + 1));
      });
      return { columns, rows };
    }

    function standardizeHeadersCCB(table, sectionId) {
      if (!table || !Array.isArray(table.columns)) return table;
      const columns = table.columns.map(c => {
        let t = (c ?? "").toString();
        t = t.replace(/\(\%\)|（\%）|（%）|\(%\)/g, "");
        if (sectionId === "s7") {
          t = t.replace(/抵\(质\)押品/g, "抵（质）押品");
        }
        return t;
      });

      if (sectionId === "s15" && columns.length >= 7) {
        columns[5] = "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)";
        columns[6] = "备注";
      }

      return { columns, rows: table.rows };
    }

    function dropSeqColumnCCB(table) {
      if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return table;
      const idx = table.columns.findIndex(c => normalizeText(c).includes("序号"));
      if (idx < 0) return table;
      return removeColumnAtCCB(table, idx);
    }

    function dropRemarkColumnCCB(table) {
      if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return table;
      const idx = table.columns.findIndex(c => normalizeText(c) === "备注");
      if (idx < 0) return table;
      return removeColumnAtCCB(table, idx);
    }

    function standardizeS2PlusCCB(table, sectionId) {
      let t = dropSeqColumnCCB(table);
      t = standardizeHeadersCCB(t, sectionId);

      const secNum = (() => {
        const m = (sectionId || "").match(/^s(\d+)/);
        return m ? Number(m[1]) : null;
      })();

      if (secNum != null && secNum >= 7 && secNum <= 13) {
        t = dropRemarkColumnCCB(t);
      }
      return t;
    }

    function postProcessS11SellBuyCCB(table) {
      if (!table || !Array.isArray(table.rows) || !Array.isArray(table.columns)) return table;
      const cols = table.columns;
      const sellIdx = cols.findIndex(c => normalizeText(c) === normalizeText("贵行卖出币种"));
      const buyIdx = cols.findIndex(c => normalizeText(c) === normalizeText("贵行买入币种"));
      if (sellIdx < 0 || buyIdx < 0) return table;

      const currencyTokens = [
        "人民币元","人民币","美元","欧元","港币","日元","英镑","澳元","加元",
        "新加坡元","瑞士法郎","韩元","丹麦克朗","瑞典克朗","挪威克朗","泰铢","新西兰元"
      ];
      const tokenRe = new RegExp(`(${currencyTokens.join("|")}|[A-Za-z]{3})`, "g");

      for (const row of table.rows) {
        if (!row || row.length <= Math.max(sellIdx, buyIdx)) continue;
        const sellRaw = normalizeValueCell(row[sellIdx]);
        const buyRaw = normalizeValueCell(row[buyIdx]);
        if (!sellRaw) continue;

        const matches = [];
        let m;
        tokenRe.lastIndex = 0;
        while ((m = tokenRe.exec(sellRaw)) !== null) {
          matches.push({ text: m[1], index: m.index });
        }
        if (matches.length < 2) continue;
        if (buyRaw && buyRaw !== matches[0].text) continue;

        row[sellIdx] = matches[0].text;
        row[buyIdx] = sellRaw.slice(matches[1].index).trim();
      }
      return table;
    }

    function postProcessS11CurrencyAmountCCB(table) {
      if (!table || !Array.isArray(table.rows) || !Array.isArray(table.columns)) return table;
      const cols = table.columns;
      const buyIdx = cols.findIndex(c => normalizeText(c) === normalizeText("贵行买入币种"));
      const amtIdx = cols.findIndex(c => normalizeText(c) === normalizeText("未履行的合约买卖金额"));
      if (buyIdx < 0 || amtIdx < 0) return table;

      for (const row of table.rows) {
        if (!row || row.length <= Math.max(buyIdx, amtIdx)) continue;
        const buyRaw = normalizeValueCell(row[buyIdx]);
        if (!buyRaw) continue;

        const mergedIdx = buyRaw.search(/[A-Za-z]{3}\d/);
        const cleaned = buyRaw.replace(/\s+/g, "");
        const hasComposite = /[A-Za-z]{3}\d/.test(cleaned) || /[A-Za-z]{3}\/[A-Za-z]{3}\d/.test(cleaned);
        if (mergedIdx >= 0 || hasComposite) {
          const cutIdx = mergedIdx >= 0 ? mergedIdx : (buyRaw.search(/[A-Za-z]{3}/));
          if (cutIdx <= 0) continue;
          const amt = buyRaw.slice(cutIdx).trim();
          if (amt) {
            const exist = normalizeValueCell(row[amtIdx]);
            row[amtIdx] = exist ? (amt + exist) : amt;
          }
          row[buyIdx] = buyRaw.slice(0, cutIdx).trim();
          continue;
        }

        const digitIdx = buyRaw.search(/\d/);
        if (digitIdx <= 0) continue;

        const ccy = buyRaw.slice(0, digitIdx).trim();
        const amt = buyRaw.slice(digitIdx).trim();
        if (!ccy || !amt) continue;

        row[buyIdx] = ccy;
        if (amt) {
          const exist = normalizeValueCell(row[amtIdx]);
          row[amtIdx] = exist ? (amt + exist) : amt;
        }
      }
      return table;
    }

    function buildS14ContentTableCCB(section) {
      if (!section) return null;
      const start = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
      const end = Math.min(section.endIndex ?? flatLines.length, flatLines.length);
      const parts = [];
      for (let i = start; i < end; i++) {
        const ln = flatLines[i];
        if (!ln || !ln.norm) continue;
        if (isNoiseNorm(ln.norm)) continue;
        if (ln.norm.includes(NO_ITEM_TOKEN)) continue;
        const txt = (ln.text || "").trim();
        if (txt) parts.push(txt);
      }
      const content = parts.join("");
      if (!content) return null;
      return { columns: ["内容"], rows: [[content]] };
    }

    function getExpectedCoordinateColumnsCCB(sectionId) {
      const mapping = {
        s1: ["账户名称", "银行账号", "币种", "利率", "账户类型", "账户余额", "是否属于资金归集（资金池或其他资金管理）账户", "起始日期", "终止日期", "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）", "备注"],
        s2: ["借款人名称", "借款账号", "币种", "余额", "借款日期", "到期日期", "利率", "抵（质）押品/担保人", "备注"],
        s3: ["账户名称", "银行账号", "币种", "注销账户日"],
        s4: ["账户名称", "银行结算账号/借据编号/贷款账号", "资金借入方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"],
        s5: ["账户名称", "银行结算账号/借据编号/贷款账号", "资金借出方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"],
        s6_1: ["被担保人", "担保方式", "币种", "担保余额", "担保到期日", "担保合同编号", "备注"],
        s6_2: ["被担保人", "担保方式", "币种", "担保金额", "担保到期日", "担保合同编号", "备注"],
        s7: ["银行承兑汇票号码", "结算账户账号", "币种", "票面金额", "出票日", "到期日", "抵（质）押品"],
        s8: ["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日", "贴现日", "贴现率", "贴现净额"],
        s9: ["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日"],
        s10: ["信用证号码", "受益人", "币种", "信用证金额", "到期日", "未使用金额"],
        s11: ["类别", "合约号码", "贵行卖出币种", "贵行买入币种", "未履行的合约买卖金额", "汇率", "交收日期"],
        s12: ["证券或其他产权文件名称", "证券代码或产权文件编号", "数量", "币种", "金额"],
        s13: ["产品名称", "产品类型(封闭式/开放式)", "币种", "持有份额", "产品净值", "购买日", "到期日", "是否被用于担保或存在其他使用限制"],
        s15: ["资金提供机构名称(即拨入资金的具体机构)", "资金提供机构账号", "资金使用机构名称(即向该具体机构拨出资金)", "资金使用机构账号", "币种", "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)", "备注"]
      };
      return mapping[sectionId] ? mapping[sectionId].slice() : null;
    }

    function getCoordinateConstraintCCB(sectionId, start, end) {
      const expectedColumns = getExpectedCoordinateColumnsCCB(sectionId);
      if (!expectedColumns) return null;
      return {
        type: "coordinate-template",
        startIndex: start,
        endIndex: end,
        expectedColumns,
        leftRatio: 0.055,
        rightRatio: 0.945,
        headerRows: sectionId === "s1" || sectionId === "s15" ? 1 : 2,
        continuationHeaderRows: 0,
        rowStartAnchorColumns: [0],
        rowStartMinGap: ({
          s1: 10,
          s2: 16,
          s3: 8
        })[sectionId] ?? 4,
        rowGroupGap: 18,
        firstPageTopOffset: 0,
        bottomMargin: 32,
        acceptLine(line) {
          return !!line?.norm && !isNoiseNorm(line.norm) && !isDashLineNorm(line.norm);
        }
      };
    }

    function parseCoordinateCandidateCCB(sectionId, start, end) {
      const constraint = getCoordinateConstraintCCB(sectionId, start, end);
      if (!constraint) return null;
      const parsed = parseTableByHardConstraints(sectionId, constraint);
      if (!parsed?.table?.rows?.length) return parsed;

      let table = parsed.table;
      if (sectionId === "s2") {
        table = standardizeS2PlusCCB(transformS2StandardCCB(table), sectionId);
      } else if (sectionId === "s11") {
        table = applyRatePercentByHeaderCCB(table);
        table = postProcessS11SellBuyCCB(table);
        table = postProcessS11CurrencyAmountCCB(table);
        table = standardizeS2PlusCCB(table, sectionId);
      } else {
        table = standardizeS2PlusCCB(table, sectionId);
      }

      return {
        table,
        debug: parsed.debug,
        error: null
      };
    }

    function parsePhysicalCandidateRawCCB(sectionId, cand, options = {}) {
      if (!cand) return { table: null, debug: "NO_HEADER", error: "NO_HEADER" };
      const effectiveCand = sectionId === "s11" ? adjustS11HeaderCandidateCCB(cand) : cand;
      const table = options.anchorMode
        ? parseTableFromCandidateCCBWithAnchor(flatLines, effectiveCand, options.anchorMode)
        : parseTableFromCandidateCCB(flatLines, effectiveCand);

      const debug = [
        "source=ccb-physical-table",
        `headerIdx=${effectiveCand.hStart}`,
        `headerCols=${(effectiveCand.columns || []).join("|")}`,
        `colStarts=${(effectiveCand.colStarts || []).map((x) => Number(x).toFixed(1)).join(",")}`
      ];

      if (!table?.rows?.length) {
        return { table: null, debug: debug.concat("NO_RECORDS").join("\n"), error: "NO_RECORDS" };
      }

      return {
        table,
        debug: debug.concat(`rows=${table.rows.length}`).join("\n"),
        error: null
      };
    }

    function standardizePhysicalTableCCB(sectionId, parsed) {
      if (!parsed?.table?.rows?.length) return parsed;

      let table = parsed.table;
      if (sectionId === "s2") {
        table = standardizeS2PlusCCB(transformS2StandardCCB(table), sectionId);
      } else if (sectionId === "s11") {
        table = applyRatePercentByHeaderCCB(table);
        table = postProcessS11SellBuyCCB(table);
        table = postProcessS11CurrencyAmountCCB(table);
        table = standardizeS2PlusCCB(table, sectionId);
      } else {
        table = applyRatePercentByHeaderCCB(table);
        table = standardizeS2PlusCCB(table, sectionId);
      }

      return {
        table,
        debug: parsed.debug,
        error: null
      };
    }

    function parseS1PhysicalTwoTablesCCB(cands) {
      const leftCand = pickCandidateByKeywordsCCB(cands, ["银行账号", "账户名称"]) || cands[0];
      const rightCand = pickCandidateByKeywordsCCB(cands, ["栏位1", "账户类型"]) ||
        pickCandidateByKeywordsCCB(cands, ["账户类型", "起始日期"]);

      const leftParsed = parsePhysicalCandidateRawCCB("s1", leftCand);
      const rightParsed = parsePhysicalCandidateRawCCB("s1", rightCand);
      const leftTable = leftParsed?.table?.rows?.length ? leftParsed.table : null;
      const rightTable = rightParsed?.table?.rows?.length ? rightParsed.table : null;
      const merged = mergeTwoTablesBySeqCCB(leftTable, rightTable) || leftTable || rightTable;
      if (!merged || !merged.rows || !merged.rows.length) {
        return {
          table: null,
          debug: [
            "source=ccb-physical-table:s1-two-tables",
            `left=${leftParsed?.debug || leftParsed?.error || "NO_TABLE"}`,
            `right=${rightParsed?.debug || rightParsed?.error || "NO_TABLE"}`
          ].join("\n"),
          error: "NO_RECORDS"
        };
      }

      const fixed = postProcessS1TypeCodeCCB(merged);
      const rateFixed = postProcessCurrencyRateCCB(fixed);
      return {
        table: transformS1StandardCCB(rateFixed),
        debug: [
          "source=ccb-physical-table:s1-two-tables",
          `left=${leftParsed?.debug || ""}`,
          `right=${rightParsed?.debug || ""}`
        ].join("\n"),
        error: null
      };
    }

    function parsePhysicalTableGraphCCB(sectionId, start, end) {
      const cands = findTableHeaderCandidatesCCB(flatLines, start, end);
      if (!cands.length) return { table: null, debug: "NO_HEADER", error: "NO_HEADER" };

      if (sectionId === "s1") {
        return parseS1PhysicalTwoTablesCCB(cands);
      }

      const cand = sectionId === "s2"
        ? (pickCandidateByKeywordsCCB(cands, ["借款人名称", "借款账号"]) || cands[0])
        : cands[0];
      const parsed = parsePhysicalCandidateRawCCB(sectionId, cand, {
        anchorMode: sectionId === "s11" ? "left" : null
      });
      return standardizePhysicalTableCCB(sectionId, parsed);
    }

    function normalizeHeaderKeyCCB(text) {
      return normalizeText(text || "");
    }

       function adjustS11HeaderCandidateCCB(cand) {
      if (!cand) return cand;
      const fixedStarts = [52, 106, 162, 216, 272, 326, 381, 437, 491];
      const columns = [
        "序号",
        "类别",
        "合约号码",
        "贵行卖出币种",
        "贵行买入币种",
        "未履行的合约买卖金额",
        "汇率",
        "交收日期",
        "备注"
      ];
      return {
        ...cand,
        colStarts: fixedStarts.slice(),
        columns: columns.slice()
      };
    }

    function parseSectionToTableCCB(sectionId) {
      const s = sections.get(sectionId);
      if (!s || !s.found || s.hidden) return { table: null, debug: "NOT_FOUND_OR_HIDDEN", error: "NOT_FOUND_OR_HIDDEN" };

      const contentStart = Math.max(0, s.matchEndIndex ?? s.startIndex ?? 0);
      const end = Math.min(s.endIndex ?? flatLines.length, flatLines.length);

      if (detectNoItemSectionCCB(s, contentStart)) {
        s.hidden = true;
        return { table: null, debug: "NO_ITEM", error: "NO_ITEM" };
      }

      if (sectionId === "s14") {
        const table = buildS14ContentTableCCB(s);
        if (table) return { table, debug: null, error: null };
        s.hidden = true;
        return { table: null, debug: "NO_CONTENT", error: "NO_CONTENT" };
      }

      if (CCB_PHYSICAL_TABLE_SECTIONS.has(sectionId)) {
        return parsePhysicalTableGraphCCB(sectionId, contentStart, end) || {
          table: null,
          debug: "CCB_PHYSICAL_TABLE_UNAVAILABLE",
          error: "CCB_PHYSICAL_TABLE_UNAVAILABLE"
        };
      }

      /*
       * TEMP_COMPAT: true
       * reason: CCB 已验证等价的正式覆盖段落已由 ccb-physical-table 覆盖；剩余未覆盖段落暂保留旧候选解析入口。
       * remove_condition: CCB s11 等剩余非空样本补齐、完成物理表图校准、正式回归通过后删除该旧路径。
       */
      const cands = findTableHeaderCandidatesCCB(flatLines, contentStart, end);
      if (!cands.length) return { table: null, debug: "NO_HEADER", error: "NO_HEADER" };

      if (sectionId === "s1") {
        let c1 = pickCandidateByKeywordsCCB(cands, ["银行账号", "账户名称"]) || cands[0];
        let c2 = pickCandidateByKeywordsCCB(cands, ["栏位1", "账户类型"]) || pickCandidateByKeywordsCCB(cands, ["账户类型", "起始日期"]);

        const t1 = c1 ? parseTableFromCandidateCCB(flatLines, c1) : null;
        const t2 = c2 ? parseTableFromCandidateCCB(flatLines, c2) : null;
        const merged = mergeTwoTablesBySeqCCB(t1, t2) || t1 || t2;
        if (!merged || !merged.rows || !merged.rows.length) return { table: null, debug: "NO_RECORDS", error: "NO_RECORDS" };
        const fixed = postProcessS1TypeCodeCCB(merged);
        const rateFixed = postProcessCurrencyRateCCB(fixed);
        return { table: transformS1StandardCCB(rateFixed), debug: null, error: null };
      }
      const table = parseTableFromCandidateCCB(flatLines, cands[0]);
      if (!table || !table.rows || !table.rows.length) return { table: null, debug: "NO_RECORDS", error: "NO_RECORDS" };
      if (sectionId === "s2") {
        const std = transformS2StandardCCB(table);
        return { table: standardizeS2PlusCCB(std, sectionId), debug: null, error: null };
      }
      if (sectionId === "s11") {
        const cand = adjustS11HeaderCandidateCCB(cands[0]);
        const t11 = parseTableFromCandidateCCBWithAnchor(flatLines, cand, "left");
        if (!t11 || !t11.rows || !t11.rows.length) return { table: null, debug: "NO_RECORDS", error: "NO_RECORDS" };
        const rateFixed = applyRatePercentByHeaderCCB(t11);
        const sellFixed = postProcessS11SellBuyCCB(rateFixed);
        const merged = postProcessS11CurrencyAmountCCB(sellFixed);
        return { table: standardizeS2PlusCCB(merged, sectionId), debug: null, error: null };
      }
      const rateFixed = applyRatePercentByHeaderCCB(table);
      return { table: standardizeS2PlusCCB(rateFixed, sectionId), debug: null, error: null };
    }

    function adjustTableColumnsForSectionLegacyCCB() {
      // 建行在各段解析过程中已完成列整理，这里保留空实现用于规则包统一调用。
    }

// ===== 开发源码/银行规则/中国银行/规则包.js =====
const BOC_COORDINATE_KV_SECTIONS = new Set(["s2", "s3", "s4", "s5", "s6_1", "s7", "s8", "s9", "s10", "s11"]);

(function registerBocBankRule() {
  registerBankRule({
    id: "BOC",
    name: "中国银行",
    detectPriority: 10,
    lineFilterMode: "header-footer",
    emptyLabel: "仅无",
    detectorPhrases: [
      "特回复该客户在我行业务如下：本页以下空白"
    ],
    sectionOrder: [
      "s1","s2","s3","s4","s5","s6_1","s6_2","s7","s8","s9","s10","s11","s12","s13","s14","s15"
    ],
    sectionDefs: [
      { id: "s1",  label: "1．银行存款", re: /^1\.?银行存款/ },
      { id: "s2",  label: "2．银行借款", re: /^2\.?银行借款/ },
      { id: "s3",  label: "3．自…起至…期间内注销的银行存款账户", re: /^3\.?自\d{4}年\d{1,2}月\d{1,2}日起至\d{4}年\d{1,2}月\d{1,2}日期间内注销的银行存款账户/ },
      { id: "s4",  label: "4．该公司作为委托方的委托贷款", re: /^4\.?该公司作为委托方的委托贷款/ },
      { id: "s5",  label: "5．该公司作为借款方的委托贷款", re: /^5\.?该公司作为借款方的委托贷款/ },
      { id: "s6_1", label: "6．担保（1）该公司为其他单位提供的、以本行为担保受益人的担保",
        re: /^6\.?担保.*\(?1\)?.*该公司为其他单位提供的.*[、,].*以本行为担保受益人的担保/
      },
      { id: "s6_2", label: "6．担保（2）本行向该公司提供的担保",
        re: /^(?:6\.?担保.*)?\(?2\)?.*本行向该公司提供的担保/
      },
      { id: "s7",  label: "7．该公司为出票人且由本行承兑而尚未支付的银行承兑汇票", re: /^7\.?该公司为出票人且由本行承兑而尚未支付的银行承兑汇票/ },
      { id: "s8",  label: "8．该公司向本行已贴现而尚未到期的商业汇票", re: /^8\.?该公司向本行已贴现而尚未到期的商业汇票/ },
      { id: "s9",  label: "9．该公司为持票人且由我行托收（或由该公司提示付款）的商业汇票", re: /^9\.?该公司为持票人且由我行托收\(?或由该公司提示付款\)?的商业汇票/ },
      { id: "s10", label: "10．该公司为申请人、由本行开具的、未履行完毕的不可撤销信用证", re: /^10\.?该公司为申请人.*本行开具.*未履行完毕的不可撤销信用证/ },
      { id: "s11", label: "11．本行与该公司之间未履行完毕的外汇买卖合约", re: /^11\.?本行与该公司之间未履行完毕的外汇买卖合约/ },
      { id: "s12", label: "12．该公司存放于本行托管的有价证券或其他产权文件", re: /^12\.?该公司存放于本行托管的有价证券或其他产权文件/ },
      { id: "s13", label: "13．该公司购买的由本行发行的未到期银行理财产品", re: /^13\.?该公司购买的由本行发行的未到期银行理财产品/ },
      { id: "s14", label: "14．其他", re: /^14\.?其他/ },
      { id: "s15", label: "附表 资金归集（资金池或其他资金管理）账户具体信息", re: /^附表[:：]?资金归集(?:\(资金池或其他资金管理\))?账户具体信息/ }
    ],
    matchesFirstPage(raw, rawNorm) {
      return this.detectorPhrases.some((phrase) => raw.includes(phrase) || rawNorm.includes(normalizeText(phrase)));
    },
    findSectionStarts() {
      const starts = [];

      for (const def of this.sectionDefs) {
        if (def.id === "s6_2" || def.id === "s15") continue;
        const hit = findByConcatRegex(flatLines, def.re, 26, 0);
        if (!hit) continue;
        starts.push({ id: def.id, ...hit });
        syncSectionAnchor(def.id, hit);
      }

      const def62 = this.sectionDefs.find((def) => def.id === "s6_2");
      if (def62) {
        const s61 = sections.get("s6_1");
        let hit62 = null;
        if (s61?.found) {
          const from = Math.max(0, s61.matchEndIndex ?? s61.startIndex ?? 0);
          hit62 = findByConcatRegex(flatLines, def62.re, 120, from);
        } else {
          hit62 = findByConcatRegex(flatLines, def62.re, 80, 0);
        }
        if (hit62) {
          starts.push({ id: "s6_2", ...hit62 });
          syncSectionAnchor("s6_2", hit62);
        }
      }

      const def15 = this.sectionDefs.find((def) => def.id === "s15");
      if (def15) {
        const s14 = sections.get("s14");
        const from = s14?.found
          ? Math.max(0, s14.matchEndIndex ?? s14.startIndex ?? 0)
          : 0;
        const hit15 = findByConcatRegex(flatLines, def15.re, 48, from);
        if (hit15) {
          starts.push({ id: "s15", ...hit15 });
          syncSectionAnchor("s15", hit15);
        }
      }

      return starts;
    },
    shouldHideSection(section, contentStartIndex) {
      if (section?.id === "s14") {
        return detectS14NoItemBOC(section, contentStartIndex);
      }
      return detectNoItemByOnlyWu(section, contentStartIndex);
    },
    resolveSectionEndIndex(section, defaultEndIndex) {
      if (section?.id === "s15") {
        return resolveS15EndIndexBOC(section, defaultEndIndex);
      }
      return defaultEndIndex;
    },
    parseSectionToTable(sectionId) {
      const section = sections.get(sectionId);
      if (!section || !section.found || section.hidden) {
        return { table: null, debug: "NOT_FOUND_OR_HIDDEN", error: "NOT_FOUND_OR_HIDDEN" };
      }

      const start = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
      const end = Math.min(section.endIndex ?? flatLines.length, flatLines.length);

      if (sectionId === "s1") {
        return parseCoordinateKvBOC(sectionId, start, end) || {
          table: null,
          debug: "COORDINATE_KV_UNAVAILABLE",
          error: "COORDINATE_KV_UNAVAILABLE"
        };
      }
      if (sectionId === "s6_2") {
        return parseCoordinateKvBOC(sectionId, section.startIndex ?? start, end) || {
          table: null,
          debug: "COORDINATE_KV_UNAVAILABLE",
          error: "COORDINATE_KV_UNAVAILABLE"
        };
      }
      if (sectionId === "s14") {
        return parseS14BOC(section, start, end);
      }
      if (sectionId === "s15") {
        return parseS15BOC(section, start, end);
      }
      if (BOC_COORDINATE_KV_SECTIONS.has(sectionId)) {
        return parseCoordinateKvBOC(sectionId, start, end) || {
          table: null,
          debug: "COORDINATE_KV_UNAVAILABLE",
          error: "COORDINATE_KV_UNAVAILABLE"
        };
      }

      const parsed = parseSection_StrategyA_FirstHeader(sectionId);
      if (parsed && parsed.table && parsed.table.rows && parsed.table.rows.length > 0) return parsed;
      if (parsed && parsed.error === "ONLY_WU") return parsed;
      return parsed || { table: null, debug: "UNKNOWN_FAIL", error: "UNKNOWN_FAIL" };
    },
    adjustTableColumns(sectionId, table) {
      adjustTableColumnsForSectionLegacyBOC(sectionId, table);
    },
    templateColumnAliases: {
      s1: {
        "是否属于资金归集（资金池或其他资金管理）账户": ["是否属于资金归集账户"],
        "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）": [
          "是否存在冻结、担保或其他使用限制",
          "是否存在冻结、担保或其他使用限制(如是,请注明相关情形)"
        ]
      },
      s7: {
        "结算账户账号": ["结算账号", "银行账号"],
        "抵（质）押品": ["抵（质）押品/担保人", "抵(质)押品/担保人"]
      },
      s12: {
        "证券或其他产权文件名称": ["有价证券或其他产权文件名称"]
      },
      s13: {
        "产品类型(封闭式/开放式)": ["产品类型（封闭式/开放式）", "产品类型"]
      },
      s15: {
        "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)": [
          "截止询证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)",
          "截至函证基准日拨入或拨出资金余额",
          "截止询证基准日拨入或拨出资金余额",
          "截至函证基准日净拨入资金余额",
          "截至函证基准日净拨出资金余额"
        ]
      }
    },
    buildFilterSummary(stats) {
      return `页眉过滤${stats.header}，页脚过滤${stats.footer}，保留${stats.kept}/${stats.total}`;
    }
  });
})();

// ========= BOC 专用实现（由 runtime.js 收口） =========

    const BOC_S14_SUBITEM_TITLES = [
      "法人账户透支业务",
      "人民币货币掉期",
      "人民币对外汇期权、外汇期权、国际贵金属期权",
      "交叉货币掉期、外汇货币掉期、利率掉期、利率期权、掉期期权",
      "商品期权",
      "商品远期、国际贵金属即远掉期",
      "国际贵金属拆借",
      "人民币黄金拆借",
      "人民币贵金属远掉期",
      "贵金属租赁",
      "人民币贵金属期权",
      "法人积利金",
      "买入返售、卖出回购",
      "信用拆借",
      "代销子公司理财",
      "已签订合同但尚未提供资金的贷款",
      "数字人民币"
    ].map(normalizeText);

    function isBocS14SubitemTitleNorm(norm) {
      return BOC_S14_SUBITEM_TITLES.includes(norm || "");
    }

    function isBocS14HeaderNorm(norm) {
      const n = norm || "";
      return n.includes("交易号") && n.includes("本金币种") && n.includes("银行买卖方向") && n.includes("起息日");
    }

    function isBocS15TitleNorm(norm) {
      return /^附表:?资金归集(?:\(资金池或其他资金管理\))?账户具体信息/.test(norm || "");
    }

    function isBocTailTextNorm(norm) {
      const n = norm || "";
      return n === "银行确认" || n === "说明:" || n.startsWith("本行确认上述") || n.includes("本询证函回函中所列信息应严格保密");
    }

    function isBocS14IgnorableNorm(norm) {
      const n = norm || "";
      if (!n) return true;
      if (isNoiseNorm(n) || isDashLineNorm(n)) return true;
      if (n === "无") return true;
      if (isBocS14HeaderNorm(n)) return true;
      return false;
    }

    function collectS14LinesBOC(section, contentStartIdx) {
      const start = Math.max(0, contentStartIdx ?? section?.matchEndIndex ?? section?.startIndex ?? 0);
      const end = Math.min(section?.endIndex ?? flatLines.length, flatLines.length);
      const lines = [];

      for (let i = start; i < end; i++) {
        const line = flatLines[i];
        if (!line?.norm) continue;
        if (isBocS15TitleNorm(line.norm) || isBocTailTextNorm(line.norm)) break;
        if (isNoiseNorm(line.norm) || isDashLineNorm(line.norm)) continue;
        lines.push(line);
      }

      return lines;
    }

    function splitS14BlocksBOC(section, contentStartIdx) {
      const lines = collectS14LinesBOC(section, contentStartIdx);
      const blocks = [];
      let current = null;
      let skippingCollateralTail = false;
      const unclassified = [];

      for (const line of lines) {
        const norm = line.norm || "";

        if (isBocS14SubitemTitleNorm(norm)) {
          current = { title: (line.text || "").trim(), norm, lines: [] };
          blocks.push(current);
          skippingCollateralTail = false;
          continue;
        }

        if (norm.includes(GLOBAL_FILL_MARK_NORM)) {
          skippingCollateralTail = true;
          continue;
        }
        if (skippingCollateralTail) {
          continue;
        }

        if (!current) {
          if (!isBocS14IgnorableNorm(norm)) unclassified.push(line);
          continue;
        }

        current.lines.push(line);
      }

      return { blocks, unclassified };
    }

    function s14BlockHasMeaningfulContentBOC(block) {
      return (block?.lines || []).some((line) => !isBocS14IgnorableNorm(line.norm));
    }

    function extractS14MeaningfulBlocksBOC(section, contentStartIdx) {
      const parsed = splitS14BlocksBOC(section, contentStartIdx);
      const meaningfulBlocks = parsed.blocks.filter(s14BlockHasMeaningfulContentBOC);
      const unclassified = parsed.unclassified.filter((line) => !isBocS14IgnorableNorm(line.norm));
      return { meaningfulBlocks, unclassified };
    }

    function detectS14NoItemBOC(section, contentStartIdx) {
      const { meaningfulBlocks, unclassified } = extractS14MeaningfulBlocksBOC(section, contentStartIdx);
      if (meaningfulBlocks.length > 0) return false;
      if (unclassified.length > 0) return false;
      return true;
    }

    function makeS14FieldBOC(key, value) {
      const k = (key || "").trim();
      const v = (value || "").trim();
      if (!k || !v) return null;
      return { key: k, value: v };
    }

    function appendS14FieldBOC(fields, key, value) {
      const field = makeS14FieldBOC(key, value);
      if (field) fields.push(field);
    }

    function formatS14FieldsBOC(fields) {
      return (fields || []).map((field) => `${field.key}：${field.value}；`).join("");
    }

    function parseS14DerivativeMainLineBOC(text) {
      const compact = String(text || "").replace(/\s+/g, "");
      const currencyRe = "(?:CNY|USD|EUR|JPY|HKD|GBP|AUD|CAD|CHF|SGD|RMB)";
      const dateRe = "\\d{4}/\\d{1,2}/\\d{1,2}";
      const re = new RegExp(`^(.+?)(${currencyRe})(.*?)(${dateRe})(${dateRe})(${dateRe})(${dateRe})$`);
      const m = compact.match(re);
      if (!m) return [];

      const fields = [];
      appendS14FieldBOC(fields, "交易号", m[1]);
      appendS14FieldBOC(fields, "本金币种", m[2]);
      appendS14FieldBOC(fields, "银行买卖方向", m[3]);
      appendS14FieldBOC(fields, "交易日", m[4]);
      appendS14FieldBOC(fields, "到期日", m[5]);
      appendS14FieldBOC(fields, "结算日", m[6]);
      appendS14FieldBOC(fields, "起息日", m[7]);
      return fields;
    }

    function parseS14DerivativeBlockBOC(block) {
      const rows = parseS14DerivativeBlockRowsBOC(block);
      return rows?.length ? rows.flat() : null;
    }

    function parseS14DerivativeBlockRowsBOC(block) {
      const rows = [];
      const fields = [];

      function pushCurrent() {
        if (!fields.length) return;
        rows.push(fields.splice(0));
      }

      for (const line of block.lines || []) {
        const text = (line.text || "").trim();
        const norm = line.norm || "";
        if (!text || isBocS14IgnorableNorm(norm)) continue;

        const mainFields = parseS14DerivativeMainLineBOC(text);
        if (mainFields.length) {
          pushCurrent();
          fields.push(...mainFields);
          continue;
        }

        const kv = splitByFirstColon(text);
        if (kv?.hasColon) {
          appendS14FieldBOC(fields, kv.key, kv.value);
        }
      }

      pushCurrent();
      return rows.length ? rows : null;
    }

    function isS14DigitalRmbDataLineBOC(line) {
      const tokens = getS14LineTokensBOC(line);
      const first = normalizeText(tokens[0] || "");
      return tokens.length >= 4 && /^\d{8,}$/.test(first);
    }

    function parseS14DigitalRmbBlockRowsBOC(block) {
      const lines = block.lines || [];
      const headerIdx = lines.findIndex((line) => {
        const norm = line?.norm || "";
        return norm.includes("钱包ID") && norm.includes("钱包余额") && norm.includes("钱包类型") && norm.includes("钱包状态");
      });
      if (headerIdx < 0) return null;

      const headerLine = lines[headerIdx];
      const headerTokens = (headerLine.tokens || []).map((token) => String(token?.text || "").trim()).filter(Boolean);
      if (headerTokens.length < 4) return null;

      const rows = [];
      for (let i = headerIdx + 1; i < lines.length; i++) {
        const dataLine = lines[i];
        if (!isS14DigitalRmbDataLineBOC(dataLine)) continue;

        const dataTokens = getS14LineTokensBOC(dataLine);
        const fields = [];
        for (let j = 0; j < 4; j++) {
          appendS14FieldBOC(fields, headerTokens[j], dataTokens[j]);
        }

        for (let j = i + 1; j < lines.length; j++) {
          const line = lines[j];
          if (isS14DigitalRmbDataLineBOC(line)) break;
          if (!(line?.norm || "").startsWith("企业名称:")) continue;
          const kv = splitByFirstColon(line.text || "");
          if (kv?.hasColon) appendS14FieldBOC(fields, kv.key, kv.value);
          break;
        }

        if (fields.length) rows.push(fields);
      }

      return rows.length ? rows : null;
    }

    function parseS14DigitalRmbBlockBOC(block) {
      const rows = parseS14DigitalRmbBlockRowsBOC(block);
      return rows?.length ? rows[0] : null;
    }

    function getS14LineTokensBOC(line) {
      return (line?.tokens || [])
        .map((token) => String(token?.text || "").trim())
        .filter((text) => text && !isDashLineNorm(normalizeText(text)));
    }

    function isS14PlainTableLineBOC(line) {
      const text = String(line?.text || "").trim();
      const norm = line?.norm || "";
      if (!text || !norm || isBocS14IgnorableNorm(norm)) return false;
      if (text.includes("：") || text.includes(":")) return false;
      return getS14LineTokensBOC(line).length >= 2;
    }

    function appendS14PairedTableFieldsBOC(fields, headerLine, dataLine) {
      const headers = getS14LineTokensBOC(headerLine);
      const values = getS14LineTokensBOC(dataLine);
      if (headers.length < 2 || values.length < 2) return false;

      for (let i = 0; i < headers.length; i++) {
        let value = values[i] || "";
        if (i === headers.length - 1 && values.length > headers.length) {
          value = values.slice(i).join("");
        }
        appendS14FieldBOC(fields, headers[i], value);
      }
      return true;
    }

    function findNextS14MeaningfulLineIndexBOC(lines, fromIndex) {
      for (let i = fromIndex; i < lines.length; i++) {
        const line = lines[i];
        if (!line?.norm || isBocS14IgnorableNorm(line.norm)) continue;
        return i;
      }
      return -1;
    }

    function parseS14GenericBlockBOC(block) {
      const lines = block?.lines || [];
      const fields = [];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const text = String(line?.text || "").trim();
        const norm = line?.norm || "";
        if (!text || isBocS14IgnorableNorm(norm)) continue;

        const kv = splitByFirstColon(text);
        if (kv?.hasColon) {
          appendS14FieldBOC(fields, kv.key, kv.value);
          continue;
        }

        if (isS14PlainTableLineBOC(line)) {
          const nextIndex = findNextS14MeaningfulLineIndexBOC(lines, i + 1);
          if (nextIndex >= 0 && isS14PlainTableLineBOC(lines[nextIndex])) {
            const paired = appendS14PairedTableFieldsBOC(fields, line, lines[nextIndex]);
            if (paired) {
              i = nextIndex;
              continue;
            }
          }
        }
      }

      return fields.length ? fields : null;
    }

    function parseS14GenericBlockRowsBOC(block) {
      const lines = block?.lines || [];
      const rows = [];
      const pendingFields = [];
      let headerLine = null;
      let currentRow = null;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const text = String(line?.text || "").trim();
        const norm = line?.norm || "";
        if (!text || isBocS14IgnorableNorm(norm)) continue;

        const kv = splitByFirstColon(text);
        if (kv?.hasColon) {
          const field = makeS14FieldBOC(kv.key, kv.value);
          if (!field) continue;
          if (currentRow) {
            currentRow.push(field);
          } else {
            pendingFields.push(field);
          }
          continue;
        }

        if (!isS14PlainTableLineBOC(line)) continue;

        if (!headerLine) {
          const nextIndex = findNextS14MeaningfulLineIndexBOC(lines, i + 1);
          if (nextIndex >= 0 && isS14PlainTableLineBOC(lines[nextIndex])) {
            headerLine = line;
            currentRow = null;
          }
          continue;
        }

        const rowFields = pendingFields.splice(0);
        const paired = appendS14PairedTableFieldsBOC(rowFields, headerLine, line);
        if (paired && rowFields.length) {
          rows.push(rowFields);
          currentRow = rowFields;
          continue;
        }

        const nextIndex = findNextS14MeaningfulLineIndexBOC(lines, i + 1);
        if (nextIndex >= 0 && isS14PlainTableLineBOC(lines[nextIndex])) {
          headerLine = line;
          currentRow = null;
        }
      }

      if (!rows.length && pendingFields.length) rows.push(pendingFields);
      return rows.length ? rows : null;
    }

    function parseS14StructuredBlockBOC(block) {
      if (!block) return null;
      if (block.norm === normalizeText("数字人民币")) {
        return parseS14DigitalRmbBlockBOC(block) || parseS14GenericBlockBOC(block);
      }
      if (block.norm === normalizeText("人民币对外汇期权、外汇期权、国际贵金属期权")) {
        return parseS14DerivativeBlockBOC(block) || parseS14GenericBlockBOC(block);
      }
      return parseS14GenericBlockBOC(block);
    }

    function parseS14StructuredBlockRowsBOC(block) {
      if (!block) return null;
      if (block.norm === normalizeText("数字人民币")) {
        return parseS14DigitalRmbBlockRowsBOC(block) || parseS14GenericBlockRowsBOC(block);
      }
      if (block.norm === normalizeText("人民币对外汇期权、外汇期权、国际贵金属期权")) {
        return parseS14DerivativeBlockRowsBOC(block) || parseS14GenericBlockRowsBOC(block);
      }
      return parseS14GenericBlockRowsBOC(block);
    }

    function formatS14BlockBOC(block) {
      const rows = formatS14BlockRowsBOC(block);
      return rows.length ? rows.join("") : null;
    }

    function formatS14BlockRowsBOC(block) {
      const rowFields = parseS14StructuredBlockRowsBOC(block);
      if (!rowFields?.length) return [];
      return rowFields
        .map((fields) => fields?.length ? `${block.title}：${formatS14FieldsBOC(fields)}` : "")
        .filter(Boolean);
    }

    function parseS14BOC(section, start, end) {
      const { meaningfulBlocks, unclassified } = extractS14MeaningfulBlocksBOC(section, start);
      const rows = [];

      for (const block of meaningfulBlocks) {
        const blockRows = formatS14BlockRowsBOC(block);
        if (!blockRows.length) {
          section.hidden = true;
          return { table: null, debug: `S14_TEXT_RANGE=[${start},${end}) UNSUPPORTED_SUBTABLE=${block.title}`, error: "UNSUPPORTED_S14_SUBTABLE" };
        }
        rows.push(...blockRows.map((text) => [text]));
      }

      if (unclassified.length) {
        section.hidden = true;
        return { table: null, debug: `S14_TEXT_RANGE=[${start},${end}) UNCLASSIFIED_LINES=${unclassified.length}`, error: "UNSUPPORTED_S14_SUBTABLE" };
      }

      if (!rows.length) {
        return { table: null, debug: `S14_TEXT_RANGE=[${start},${end}) ONLY_WU`, error: "ONLY_WU" };
      }

      return {
        table: { columns: ["内容"], rows },
        debug: `S14_TEXT_RANGE=[${start},${end}) blocks=${meaningfulBlocks.length}`,
        error: null
      };
    }

    function extractAfterColonTextBOC(text) {
      const parsed = splitByFirstColon(text);
      return parsed?.hasColon ? (parsed.value || "").trim() : "";
    }

    function parseS15MainLineBOC(line) {
      const tokens = (line?.tokens || [])
        .map((token) => String(token?.text || "").trim())
        .filter(Boolean);

      if (tokens.length >= 4 && /^\d+$/.test(tokens[0]) && isCurrencyLike(tokens[1])) {
        return {
          currency: tokens[1],
          providerAccount: tokens[2],
          useAccount: tokens[3]
        };
      }

      const norm = line?.norm || "";
      const m = norm.match(/^(\d+)([A-Z]{3})(\d{16,80})$/);
      if (!m) return null;
      const accounts = m[3];
      if (accounts.length % 2 !== 0) return null;
      const half = accounts.length / 2;
      return {
        currency: m[2],
        providerAccount: accounts.slice(0, half),
        useAccount: accounts.slice(half)
      };
    }

    function normalizeS15AmountBOC(text, norm) {
      let amount = extractAfterColonTextBOC(text).replace(/\s+/g, "");
      if (!amount) return "";
      amount = amount.replace(/^\+/, "");

      const isIn = (norm || "").includes("净拨入资金余额");
      const isOut = (norm || "").includes("净拨出资金余额");

      if (isIn) {
        return amount.startsWith("-") ? amount : `-${amount}`;
      }
      if (isOut) {
        return amount.startsWith("-") ? amount.slice(1) : amount;
      }
      return amount;
    }

    function shouldFinishS15RowsBOC(norm) {
      const n = norm || "";
      return n.startsWith("附表说明") || n === "银行确认" || n.startsWith("本行确认上述") || n === "说明:";
    }

    function resolveS15EndIndexBOC(section, defaultEndIndex) {
      const start = Math.max(0, section?.matchEndIndex ?? section?.startIndex ?? 0);
      const end = Math.min(defaultEndIndex ?? flatLines.length, flatLines.length);
      for (let i = start; i < end; i++) {
        const norm = flatLines[i]?.norm || "";
        if (norm.startsWith("附表说明")) return i;
      }
      return defaultEndIndex;
    }

    function parseS15BOC(section, start, end) {
      const rows = [];
      let current = null;

      function pushCurrent() {
        if (!current) return;
        const row = [
          current.providerName || "",
          current.providerAccount || "",
          current.useName || "",
          current.useAccount || "",
          current.currency || "",
          current.amount || "",
          current.remark || ""
        ];
        if (row.some((cell) => String(cell || "").trim())) rows.push(row);
        current = null;
      }

      for (let i = start; i < end; i++) {
        const line = flatLines[i];
        const norm = line?.norm || "";
        const text = (line?.text || "").trim();
        if (!norm || isNoiseNorm(norm) || isDashLineNorm(norm)) continue;
        if (shouldFinishS15RowsBOC(norm)) break;
        if (norm.includes("序号") && norm.includes("币种") && norm.includes("资金提供机构账号")) continue;

        const main = parseS15MainLineBOC(line);
        if (main) {
          pushCurrent();
          current = {
            currency: main.currency,
            providerAccount: main.providerAccount,
            useAccount: main.useAccount,
            providerName: "",
            useName: "",
            amount: "",
            remark: ""
          };
          continue;
        }

        if (!current) continue;

        if (norm.includes("截至函证基准日净拨入资金余额") || norm.includes("截至函证基准日净拨出资金余额")) {
          current.amount = normalizeS15AmountBOC(text, norm);
          continue;
        }
        if (norm.startsWith("资金提供机构名称:")) {
          current.providerName = extractAfterColonTextBOC(text);
          continue;
        }
        if (norm.startsWith("资金使用机构名称:")) {
          current.useName = extractAfterColonTextBOC(text);
          continue;
        }
      }

      pushCurrent();

      if (!rows.length) {
        return { table: null, debug: `S15_APPENDIX_RANGE=[${start},${end}) NO_ROWS`, error: "NO_ROWS" };
      }

      return {
        table: {
          columns: [
            "资金提供机构名称(即拨入资金的具体机构)",
            "资金提供机构账号",
            "资金使用机构名称(即向该具体机构拨出资金)",
            "资金使用机构账号",
            "币种",
            "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)",
            "备注"
          ],
          rows
        },
        debug: `S15_APPENDIX_RANGE=[${start},${end}) rows=${rows.length}`,
        error: null
      };
    }

    function getExpectedCoordinateColumnsBOC(sectionId) {
      const mapping = {
        s1: ["账户名称", "银行账号", "币种", "利率", "账户类型", "账户余额", "是否属于资金归集（资金池或其他资金管理）账户", "起始日期", "终止日期", "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）", "备注"],
        s2: ["借款人名称", "借款账号", "币种", "余额", "借款日期", "到期日期", "利率", "抵（质）押品/担保人", "备注"],
        s3: ["账户名称", "银行账号", "币种", "注销账户日"],
        s4: ["账户名称", "银行结算账号/借据编号/贷款账号", "资金借入方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"],
        s5: ["账户名称", "银行结算账号/借据编号/贷款账号", "资金借出方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"],
        s6_1: ["被担保人", "担保方式", "币种", "担保余额", "担保到期日", "担保合同编号", "备注"],
        s6_2: ["被担保人", "担保方式", "币种", "担保金额", "担保到期日", "担保合同编号", "备注"],
        s7: ["银行承兑汇票号码", "结算账户账号", "币种", "票面金额", "出票日", "到期日", "抵（质）押品"],
        s8: ["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日", "贴现日", "贴现率", "贴现净额"],
        s9: ["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日"],
        s10: ["信用证号码", "受益人", "币种", "信用证金额", "到期日", "未使用金额"],
        s11: ["类别", "合约号码", "贵行卖出币种", "贵行买入币种", "未履行的合约买卖金额", "汇率", "交收日期"],
        s12: ["证券或其他产权文件名称", "证券代码或产权文件编号", "数量", "币种", "金额"],
        s13: ["产品名称", "产品类型(封闭式/开放式)", "币种", "持有份额", "产品净值", "购买日", "到期日", "是否被用于担保或存在其他使用限制"],
        s14: ["内容"],
        s15: ["资金提供机构名称(即拨入资金的具体机构)", "资金提供机构账号", "资金使用机构名称(即向该具体机构拨出资金)", "资金使用机构账号", "币种", "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)", "备注"]
      };
      return mapping[sectionId] ? mapping[sectionId].slice() : null;
    }

    function getCoordinateConstraintBOC(sectionId, start, end) {
      const expectedColumns = getExpectedCoordinateColumnsBOC(sectionId);
      if (!expectedColumns) return null;
      return {
        type: "coordinate-template",
        startIndex: start,
        endIndex: end,
        expectedColumns,
        leftRatio: 0.055,
        rightRatio: 0.945,
        headerRows: sectionId === "s14" ? 0 : 1,
        continuationHeaderRows: 0,
        rowStartAnchorColumns: [0],
        rowGroupGap: sectionId === "s1" || sectionId === "s6_2" ? 20 : 18,
        firstPageTopOffset: 0,
        bottomMargin: 34,
        acceptLine(line) {
          return !!line?.norm && !isNoiseNorm(line.norm) && !isDashLineNorm(line.norm);
        }
      };
    }

    function hasBocCoordinateRowStartToken(cell) {
      const value = String(cell || "").replace(/\s+/g, "");
      if (!value) return false;
      if (/^\d{1,3}$/.test(value)) {
        const seq = Number(value);
        if (Number.isFinite(seq) && seq >= 1 && seq <= 999) return true;
      }
      if (/^\d{6,40}$/.test(value)) return true;
      return /^[A-Za-z0-9\-]{6,}$/.test(value) && /\d/.test(value);
    }

    function isBocCoordinateCurrencyToken(cell) {
      const value = String(cell || "").trim().toUpperCase();
      return /^[A-Z]{3}$/.test(value) || value === "RMB";
    }

    function hasBocCoordinateDateToken(cell) {
      return /\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2}/.test(String(cell || "").trim());
    }

    function hasBocCoordinateAmountToken(cell) {
      const value = String(cell || "").trim();
      return /[\d,]+\.\d+/.test(value) || (/[\d,]{4,}/.test(value) && /\d/.test(value));
    }

    function isBocCoordinateKvRecordStart(line, cells) {
      const raw = String(line?.text || "").trim();
      if (!raw) return false;
      const hasColon = raw.includes("：") || raw.includes(":");
      const nonEmpty = countNonEmpty(cells || []);
      if (nonEmpty < 2) return false;

      const firstCell = String(cells?.[0] || "").trim();
      if (hasBocCoordinateRowStartToken(firstCell)) return true;

      const anyDate = (cells || []).some(hasBocCoordinateDateToken);
      const anyAmount = (cells || []).some(hasBocCoordinateAmountToken);

      if (!hasColon) {
        if (isBocCoordinateCurrencyToken(firstCell) && (anyDate || anyAmount || nonEmpty >= 3)) return true;
        if ((anyDate && anyAmount) || (anyAmount && nonEmpty >= 3) || (anyDate && nonEmpty >= 3)) return true;
        return false;
      }

      return isBocCoordinateCurrencyToken(firstCell) && anyAmount;
    }

    function getCoordinateKvConstraintBOC(sectionId, start, end) {
      const common = {
        type: "coordinate-kv-template",
        startIndex: start,
        endIndex: end,
        normalizeFieldKey: normalizeKeyForColumn,
        fallbackFieldName: "备注",
        acceptLine(line) {
          return !!line?.norm && !isNoiseNorm(line.norm);
        }
      };

      if (sectionId === "s1") {
        return {
          ...common,
          headerLineMatcher(line) {
            const n = line?.norm || "";
            return n.includes("银行账号") && n.includes("账户余额");
          },
          deriveHeaderModel(line) {
            return buildS1ColModelFromHeaderTokensBOC(line?.tokens || []);
          },
          isRecordStart(line, cells) {
            const accDigits = String(cells?.[0] || "").replace(/\s+/g, "").replace(/\D/g, "");
            if (!/^\d{8,30}$/.test(accDigits)) return false;
            const rawNorm = normalizeText(line?.text || "");
            return isLikelyAccountContent(rawNorm) || looksLikeAccountRow(cells?.[0], cells?.[1], cells?.[2], cells?.[3]);
          }
        };
      }

      if (sectionId === "s6_2") {
        return {
          ...common,
          headerLineMatcher(line) {
            const n = line?.norm || "";
            return n.includes("币种") && (n.includes("担保金额") || n.includes("担保余额"));
          },
          isRecordStart(line, cells) {
            const raw = String(line?.text || "").trim();
            if (!raw || raw.includes("：") || raw.includes(":")) return false;
            const n = normalizeText(raw);
            if (n.includes("担保金额") || n.includes("担保余额")) return false;
            const first = String(cells?.[0] || "").trim();
            return !!first && countNonEmpty(cells || []) >= 2;
          }
        };
      }

      if (BOC_COORDINATE_KV_SECTIONS.has(sectionId)) {
        return {
          ...common,
          headerLineMatcher(line) {
            if (isHeaderCandidateLine(line)) return true;
            const n = line?.norm || "";
            return n.includes("银行账号") ||
              n.includes("币种") ||
              n.includes("担保余额") ||
              n.includes("担保金额") ||
              n.includes("担保到期日");
          },
          isRecordStart(line, cells) {
            return isBocCoordinateKvRecordStart(line, cells);
          }
        };
      }

      return null;
    }

    function parseCoordinateKvBOC(sectionId, start, end) {
      const constraint = getCoordinateKvConstraintBOC(sectionId, start, end);
      if (!constraint) return null;
      return parseTableByHardConstraints(sectionId, constraint);
    }

    function parseS62() {
      const s = sections.get("s6_2");
      if (!s || !s.found || s.hidden) return { table: null, debug: "NOT_FOUND_OR_HIDDEN", error: "NOT_FOUND_OR_HIDDEN" };

      const start = Math.max(0, s.startIndex ?? 0);
      const end = Math.min(s.endIndex ?? flatLines.length, flatLines.length);
      const debug = [];

      debug.push(`S62_range=[${start},${end}) P${flatLines[start]?.page ?? "?"}`);

      // 1) 在本段内部重新定位表头行：必须同时包含“币种”和“担保金额”
      let headerIdx = -1;
      for (let i = start; i < end; i++) {
        const ln = flatLines[i];
        if (!ln || !ln.norm) continue;
        if (isNoiseNorm(ln.norm) || isDashLineNorm(ln.norm)) continue;
        const n = ln.norm;
        if (n.includes("币种") && (n.includes("担保金额") || n.includes("担保余额"))) {
          headerIdx = i;
          break;
        }
      }

      if (headerIdx < 0) {
        debug.push("S62_NO_HEADER_LINE");
        return { table: null, debug: debug.join("\n"), error: "NO_HEADER_MODEL" };
      }

      const headerLine = flatLines[headerIdx];
      debug.push(`S62_headerIdx=${headerIdx} headerText=${headerLine.text}`);

      const segs = mergeHeaderSegments(headerLine.tokens || []);
      if (segs.length < 2) {
        debug.push("S62_HEADER_COLS_LT_2");
        return { table: null, debug: debug.join("\n"), error: "NO_HEADER_MODEL" };
      }

      const colStarts = segs.map(s => s.x);
      let columns = segs.map(s => (s.text || "").trim()).filter(Boolean);

      // 2) 从表头下一行开始寻找币种主行
      let firstRow = -1;
      let dataStart = headerIdx + 1;
      for (let i = dataStart; i < end; i++) {
        const ln = flatLines[i];
        if (!ln || !ln.norm) continue;
        if (isNoiseNorm(ln.norm) || isDashLineNorm(ln.norm)) continue;
        if (ln.norm === "无") break;
        const raw = (ln.text || "").trim();
        const cells = assignTokensToCols(ln.tokens || [], colStarts);
        if (isMainRowLine(cells, raw)) {
          firstRow = i;
          break;
        }
      }

      if (firstRow < 0) {
        debug.push("S62_NO_MAIN_ROW_FOUND");
        return { table: null, debug: debug.join("\n"), error: "NO_RECORDS" };
      }

      debug.push(`S62_firstRow=${firstRow} P${flatLines[firstRow].page}`);

      const records = [];
      let cur = null;
      let lastField = null;
      const fieldOrder = [];

      function ensureField(k) {
        if (!k) return;
        if (columns.includes(k)) return;
        if (!fieldOrder.includes(k)) fieldOrder.push(k);
      }

      function flush() {
        if (!cur) return;
        records.push(cur);
        cur = null;
        lastField = null;
      }

      for (let i = firstRow; i < end; i++) {
        const ln = flatLines[i];
        if (!ln || !ln.norm) continue;
        if (isNoiseNorm(ln.norm)) continue;

        if (isDashLineNorm(ln.norm)) {
          flush();
          continue;
        }
        if (ln.norm === "无") {
          flush();
          continue;
        }

        const raw = (ln.text || "").trim();
        const hasColon = raw.includes("：") || raw.includes(":");
        const cells = assignTokensToCols(ln.tokens || [], colStarts);
        const nonEmpty = countNonEmpty(cells);

        // 新的币种主行
        if (isMainRowLine(cells, raw)) {
          flush();
          const base = {};
          for (let c = 0; c < columns.length; c++) {
            base[columns[c]] = (cells[c] ?? "").toString().trim();
          }
          const fields = {};
          cur = { base, fields };
          lastField = null;
          continue;
        }

        if (!cur) continue;

        if (!hasColon && nonEmpty >= 2) {
          appendBaseContinuation(cur.base, columns, cells);
          continue;
        }

        const sp = splitByFirstColon(raw);
        if (!sp) continue;
        if (sp.hasColon) {
          const k = normalizeKeyForColumn(sp.key);
          const v = (sp.value || "").trim();
          if (k) {
            cur.fields[k] = (cur.fields[k] ? (cur.fields[k] + v) : v);
            lastField = k;
            ensureField(k);
          } else if (lastField) {
            cur.fields[lastField] = (cur.fields[lastField] || "") + raw;
          }
        } else {
          if (lastField) {
            cur.fields[lastField] = (cur.fields[lastField] || "") + sp.value;
          } else {
            const k = "备注";
            cur.fields[k] = (cur.fields[k] || "") + sp.value;
            lastField = k;
            ensureField(k);
          }
        }
      }

      flush();

      if (records.length === 0) {
        debug.push("S62_RECORDS_EMPTY");
        return { table: null, debug: debug.join("\n"), error: "NO_RECORDS" };
      }

      const finalCols = columns.concat(fieldOrder.filter(k => !columns.includes(k)));
      const rows = records.map(rec => finalCols.map(col => {
        if (columns.includes(col)) return (rec.base[col] ?? "").toString().trim();
        return (rec.fields[col] ?? "").toString().trim();
      }));

      return { table: { columns: finalCols, rows }, debug: debug.join("\n"), error: null };
    }

    /*
     * TEMP_COMPAT: true
     * reason: BOC s2/s3/s4/s5/s6_1/s7/s8/s9/s10/s11 已由 coordinate-kv-template 覆盖；s12/s13 暂无非空覆盖。
     * remove_condition: BOC s12/s13 取得非空样本，并完成输出等价校准与正式回归后删除 Strategy A。
     */
    // ========= Strategy A: 标题后第一行表头 + 虚线分隔 + 主行判定 =========

    function parseSection_StrategyA_FirstHeader(sectionId) {
      const s = sections.get(sectionId);
      if (!s || !s.found || s.hidden) return { table: null, debug: "NOT_FOUND_OR_HIDDEN", error: "NOT_FOUND_OR_HIDDEN" };

      const start0 = Math.max(0, s.startIndex ?? s.matchEndIndex ?? 0);
      const end0 = Math.min(s.endIndex ?? flatLines.length, flatLines.length);

      let i = start0;
      // 跳过虚线/噪声/空
      while (i < end0 && (!flatLines[i]?.norm || isNoiseNorm(flatLines[i].norm) || isDashLineNorm(flatLines[i].norm))) i++;

      if (i >= end0) return { table: null, debug: "EMPTY_RANGE", error: "EMPTY_RANGE" };
      if (flatLines[i].norm === "无") return { table: null, debug: "ONLY_WU", error: "ONLY_WU" };

      const debug = [];
      debug.push(`range=[${start0},${end0}) firstMeaningful=${i} P${flatLines[i].page}`);

      let headerIdx = i;
      let headerLine = flatLines[headerIdx];

      if (!isHeaderCandidateLine(headerLine)) {
        let alt = -1;
        for (let k = headerIdx + 1; k < Math.min(end0, headerIdx + 8); k++) {
          const ln = flatLines[k];
          if (!ln || !ln.norm) continue;
          if (isNoiseNorm(ln.norm) || isDashLineNorm(ln.norm)) continue;
          if (ln.norm === "无") break;
          if (isHeaderCandidateLine(ln)) {
            alt = k;
            break;
          }
          const norm = ln.norm;
          if (
            norm.includes("银行账号") ||
            norm.includes("币种") ||
            norm.includes("担保余额") ||
            norm.includes("担保金额") ||
            norm.includes("担保到期日")
          ) {
            alt = k;
            break;
          }
        }
        if (alt >= 0) {
          debug.push(`FIRST_LINE_NOT_HEADER_TRY_ALT=${alt}`);
          headerIdx = alt;
          headerLine = flatLines[headerIdx];
        } else {
          debug.push("FIRST_LINE_NOT_HEADER");
          debug.push(`firstLineText=${headerLine.text}`);
          return { table: null, debug: debug.join("\n"), error: "NO_HEADER_MODEL" };
        }
      }

      const segs = mergeHeaderSegments(headerLine.tokens || []);
      const colStarts = segs.map(s => s.x);
      let columns = segs.map(s => (s.text || "").trim()).filter(Boolean);

      if (columns.length < 2) {
        debug.push("HEADER_COLS_LT_2");
        return { table: null, debug: debug.join("\n"), error: "NO_HEADER_MODEL" };
      }

      debug.push(`headerIdx=${headerIdx} headerCols=${columns.join("|")}`);

      // 找第一条主行（跳过虚线/噪声/空）
      let dataStart = headerIdx + 1;
      while (dataStart < end0 && (!flatLines[dataStart]?.norm || isNoiseNorm(flatLines[dataStart].norm) || isDashLineNorm(flatLines[dataStart].norm))) dataStart++;

      if (dataStart >= end0) {
        debug.push("NO_DATA_AFTER_HEADER");
        return { table: null, debug: debug.join("\n"), error: "NO_RECORDS" };
      }
      if (flatLines[dataStart].norm === "无") {
        debug.push("DATA_IS_WU");
        return { table: null, debug: debug.join("\n"), error: "ONLY_WU" };
      }

      // 允许多行表头：直到遇到第一条主行之前的行（无冒号/非虚线）都合并进 columns
      // 规则：如果这几行按列分配后能对多个列提供“字段补充”，就拼到列名后面
      let firstRow = -1;
      for (let r = dataStart; r < Math.min(end0, dataStart + 200); r++) {
        const ln = flatLines[r];
        if (!ln || !ln.norm) continue;
        if (isNoiseNorm(ln.norm) || isDashLineNorm(ln.norm)) continue;
        if (ln.norm === "无") break;

        const raw = (ln.text || "").trim();
        const cells = assignTokensToCols(ln.tokens || [], colStarts);
        if (isMainRowLine(cells, raw)) { firstRow = r; break; }

        // 非主行且无冒号：可能是续表头
        if (!raw.includes("：") && !raw.includes(":") && countNonEmpty(cells) >= 2) {
          for (let c = 0; c < Math.min(columns.length, cells.length); c++) {
            const t = (cells[c] || "").trim();
            if (!t) continue;
            // 避免把纯数值拼进列名
            if (/^[\d\.,\/]+$/.test(t)) continue;
            columns[c] = (columns[c] || "") + t;
          }
        }
      }

      if (firstRow < 0) {
        debug.push("NO_MAIN_ROW_FOUND");
        return { table: null, debug: debug.join("\n"), error: "NO_RECORDS" };
      }

      debug.push(`firstRow=${firstRow} P${flatLines[firstRow].page}`);

      const records = [];
      let cur = null;
      let lastField = null;
      const fieldOrder = [];

      function ensureField(k) {
        if (!k) return;
        if (columns.includes(k)) return;
        if (!fieldOrder.includes(k)) fieldOrder.push(k);
      }
      function flush() {
        if (!cur) return;
        records.push(cur);
        cur = null;
        lastField = null;
      }

      function extractInlineFieldsKV(s) {
        const out = {};
        const re = /([A-Za-z\u4e00-\u9fa5A-Za-z]+)[：:]\s*([^\n]+?)(?=\s+[A-Za-z\u4e00-\u9fa5A-Za-z]+[：:]|$)/g;
        let m;
        while ((m = re.exec(s)) !== null) {
          const k = normalizeKeyForColumn(m[1]);
          const v = (m[2] || "").trim();
          if (k) out[k] = (out[k] ? (out[k] + v) : v);
        }
        return out;
      }

      for (let p = firstRow; p < end0; p++) {
        const ln = flatLines[p];
        if (!ln || !ln.norm) continue;
        if (isNoiseNorm(ln.norm)) continue;

        // 虚线：强分隔，结束当前记录（如果有）
        if (isDashLineNorm(ln.norm)) {
          flush();
          continue;
        }

        // “无”直接终止（该段其实为空）
        if (ln.norm === "无") {
          flush();
          // 不 break：有些 PDF 可能后面还有页码残留，继续过滤即可
          continue;
        }

        const raw = (ln.text || "").trim();
        const hasColon = raw.includes("：") || raw.includes(":");
        const cells = assignTokensToCols(ln.tokens || [], colStarts);
        const nonEmpty = countNonEmpty(cells);

        // 主行：新记录开始
        if (isMainRowLine(cells, raw)) {
          flush();
          const base = {};
          for (let c = 0; c < columns.length; c++) base[columns[c]] = (cells[c] ?? "").toString().trim();
          const fields = {};
          if (raw.includes("：") || raw.includes(":")) {
            const kv = extractInlineFieldsKV(raw);
            for (const k of Object.keys(kv)) {
              fields[k] = kv[k];
              ensureField(k);
            }
          }
          cur = { base, fields };
          lastField = null;
          continue;
        }

        // 当前没有记录：忽略（有时会出现段落说明）
        if (!cur) continue;

        // 多列且无冒号：视为“列续行”（补到 base）
        if (!hasColon && nonEmpty >= 2) {
          appendBaseContinuation(cur.base, columns, cells);
          continue;
        }

        // 字段行：冒号键值对 / 续行
        const sp = splitByFirstColon(raw);
        if (!sp) continue;

        if (sp.hasColon) {
          const k = normalizeKeyForColumn(sp.key);
          const v = (sp.value || "").trim();
          if (k) {
            cur.fields[k] = (cur.fields[k] ? (cur.fields[k] + v) : v);
            lastField = k;
            ensureField(k);
          } else {
            if (lastField) cur.fields[lastField] = (cur.fields[lastField] || "") + raw;
          }
        } else {
          if (lastField) {
            cur.fields[lastField] = (cur.fields[lastField] || "") + sp.value;
          } else {
            const k = "备注";
            cur.fields[k] = (cur.fields[k] || "") + sp.value;
            lastField = k;
            ensureField(k);
          }
        }
      }
      flush();

      if (records.length === 0) {
        debug.push("RECORDS_EMPTY");
        return { table: null, debug: debug.join("\n"), error: "NO_RECORDS" };
      }

      // 合并列：表头列 + 字段列（按出现顺序）
      const finalCols = columns.concat(fieldOrder.filter(k => !columns.includes(k)));
      const rows = records.map(rec => finalCols.map(col => {
        if (columns.includes(col)) return (rec.base[col] ?? "").toString().trim();
        return (rec.fields[col] ?? "").toString().trim();
      }));

      return { table: { columns: finalCols, rows }, debug: debug.join("\n"), error: null };
    }

    function findS1HeaderLineIndex(start, end) {
      for (let i = start; i < end; i++) {
        const n = flatLines[i]?.norm || "";
        if (n.includes("银行账号") && n.includes("账户余额")) return i;
      }
      return -1;
    }

    function buildS1ColModelFromHeaderTokensBOC(tokens) {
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

      const want = ["银行账号","币种","利率","账户余额","起止日期"];
      const mapped = [];

      for (const w of want) {
        const hit = segs.find(s => normalizeText(s.text).includes(normalizeText(w)));
        if (hit) mapped.push({ label: w, x: hit.x });
      }

      if (mapped.length < 3) {
        const fallback = segs.slice(0, 5).map((s, idx) => ({ label: want[idx] || `列${idx+1}`, x: s.x }));
        return { columns: want, colStarts: fallback.map(x=>x.x) };
      }

      const have = new Set(mapped.map(m=>m.label));
      const missing = want.filter(w => !have.has(w));
      const usedX = new Set(mapped.map(m=>m.x));

      for (const w of missing) {
        const cand = segs.find(s => !usedX.has(s.x));
        if (cand) {
          mapped.push({ label: w, x: cand.x });
          usedX.add(cand.x);
        }
      }

      mapped.sort((a,b)=>a.x-b.x);
      const colStarts = mapped.slice(0,5).map(m=>m.x);
      return { columns: want, colStarts };
    }

    function buildS1ColModelFromHeaderLine(headerIndex) {
      const line = flatLines[headerIndex];
      return buildS1ColModelFromHeaderTokensBOC(line?.tokens || []);
    }

    function looksLikeAccountRow(col0, col1, col2, col3) {
      const a = (col0 || "").replace(/\s+/g, "").replace(/\D/g, "");
      if (!/^\d{8,30}$/.test(a)) return false;
      const rate = col2 || "";
      const bal = col3 || "";
      const nonEmptyTail =
        (rate && rate.trim().length > 0) ||
        (bal && bal.trim().length > 0) ||
        ((col1 || "").trim().length > 0);
      return nonEmptyTail;
    }

    function parseS1(start, end) {
      const debug = [];
      const headerIdx = findS1HeaderLineIndex(start, end);
      if (headerIdx < 0) {
        return { table: null, debug: "S1 未找到标题行（银行账号/币种/利率/账户余额/起止日期）。", error: "NO_HEADER" };
      }

      const colModel = buildS1ColModelFromHeaderLine(headerIdx);
      const colStarts = colModel.colStarts;
      debug.push(`headerIdx=${headerIdx}`);
      debug.push(`headerText=${flatLines[headerIdx].text}`);
      debug.push(`colStarts=${colStarts.map(x=>x.toFixed(1)).join(", ")}`);

      let i = headerIdx + 1;
      while (i < end && (!flatLines[i]?.norm || isNoiseNorm(flatLines[i].norm) || isDashLineNorm(flatLines[i].norm))) i++;

      const records = [];
      let cur = null;
      let lastField = null;

      const extraColsOrdered = [];
      function ensureExtraCol(colName) {
        if (!colName) return;
        const fixed = new Set([
          "账户类型","是否存在冻结、担保或其他使用限制","是否属于资金归集账户","账户名称","备注"
        ]);
        if (fixed.has(colName)) return;
        if (!extraColsOrdered.includes(colName)) extraColsOrdered.push(colName);
      }

      function flush() {
        if (!cur) return;
        records.push(cur);
        cur = null;
        lastField = null;
      }

      let accountLineCandidates = 0;

      for (; i < end; i++) {
        const line = flatLines[i];
        if (!line || !line.norm) continue;
        if (isNoiseNorm(line.norm)) continue;
        if (isDashLineNorm(line.norm)) { flush(); continue; }

        const cols = assignTokensToCols(line.tokens, colStarts);
        const [acc, ccy, rate, bal, date] = cols;

        const accDigits = (acc || "").replace(/\s+/g, "").replace(/\D/g, "");
        if (/^\d{8,30}$/.test(accDigits)) accountLineCandidates++;

        const normLine = normalizeText(line.text || "");
        const isAccountLike = /^\d{8,30}$/.test(accDigits);
        const hasAccountContent = isLikelyAccountContent(normLine);

        if (isAccountLike && (hasAccountContent || looksLikeAccountRow(acc, ccy, rate, bal))) {
          flush();
          cur = {
            "银行账号": acc,
            "币种": ccy,
            "利率": rate,
            "账户余额": bal,
            "起止日期": date
          };
          lastField = null;
          continue;
        }

        if (!cur) continue;

        const rawText = (line.text || "").trim();
        if (!rawText) continue;

        const sp = splitByFirstColon(rawText);
        if (!sp) continue;

        if (sp.hasColon) {
          const colKey = normalizeKeyForColumn(sp.key);
          const val = sp.value || "";
          if (colKey) {
            cur[colKey] = (cur[colKey] ? (cur[colKey] + val) : val);
            lastField = colKey;
            ensureExtraCol(colKey);
          } else {
            if (lastField) cur[lastField] = (cur[lastField] || "") + rawText;
          }
        } else {
          if (lastField) {
            cur[lastField] = (cur[lastField] || "") + sp.value;
          } else {
            const k = "备注";
            cur[k] = (cur[k] || "") + sp.value;
            lastField = k;
          }
        }
      }
      flush();

      if (records.length === 0) {
        return { table: null, debug: debug.join("\n") + "\n未抽取到任何账号记录。", error: "NO_RECORDS" };
      }

      debug.push(`accountLineCandidates=${accountLineCandidates}`);
      debug.push(`recordCount=${records.length}`);

      const baseCols = ["银行账号","币种","利率","账户余额","起止日期"];
      const commonCols = ["账户类型","是否存在冻结、担保或其他使用限制","是否属于资金归集账户","账户名称","备注"];
      const dynCols = extraColsOrdered.filter(c => !commonCols.includes(c) && !baseCols.includes(c));
      const finalCols = baseCols.concat(commonCols).concat(dynCols);

      const rows = records.map(r => finalCols.map(c => (r[c] ?? "").toString().trim()));
      return { table: { columns: finalCols, rows }, debug: debug.join("\n"), error: null };
    }

    function buildRowObjectFromTable(columns, row) {
      const obj = {};
      for (let i = 0; i < columns.length; i++) {
        const key = columns[i];
        if (!key) continue;
        obj[key] = row[i] ?? "";
      }
      return obj;
    }

    function pickFirstNonEmptyByKeys(obj, keys) {
      for (const k of keys) {
        if (!k) continue;
        const v = obj[k];
        if (v != null && String(v).trim() !== "") return String(v);
      }
      return "";
    }

    function splitDateRange(val) {
      if (!val) return { start: "", end: "" };
      const t = String(val).trim().replace(/\s+/g, "");
      if (t === "/" || t === "／") return { start: "/", end: "/" };
      const m = t.match(/^(\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})[^\d]+(\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})$/);
      if (!m) return { start: t, end: "" };
      return { start: m[1], end: m[2] };
    }

    function adjustS1Table(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      const outCols = [
        "账户名称",
        "银行账号",
        "币种",
        "利率",
        "账户类型",
        "账户余额",
        "是否属于资金归集（资金池或其他资金管理）账户",
        "起始日期",
        "终止日期",
        "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）",
        "备注"
      ];
      const rows = [];
      for (const row of srcRows) {
        const obj = buildRowObjectFromTable(srcCols, row);
        let startDate = pickFirstNonEmptyByKeys(obj, ["起始日期"]);
        let endDate = pickFirstNonEmptyByKeys(obj, ["终止日期"]);
        if (!startDate || !endDate) {
          const range = pickFirstNonEmptyByKeys(obj, ["起止日期"]);
          if (range) {
            const sp = splitDateRange(range);
            if (!startDate) startDate = sp.start;
            if (!endDate) endDate = sp.end;
          }
        }
        const freezeVal = pickFirstNonEmptyByKeys(obj, [
          "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）",
          "是否存在冻结、担保或其他使用限制"
        ]);
        const poolVal = pickFirstNonEmptyByKeys(obj, [
          "是否属于资金归集（资金池或其他资金管理）账户",
          "是否属于资金归集账户"
        ]);
        const outRow = [
          pickFirstNonEmptyByKeys(obj, ["账户名称"]),
          pickFirstNonEmptyByKeys(obj, ["银行账号"]),
          pickFirstNonEmptyByKeys(obj, ["币种"]),
          pickFirstNonEmptyByKeys(obj, ["利率"]),
          pickFirstNonEmptyByKeys(obj, ["账户类型"]),
          pickFirstNonEmptyByKeys(obj, ["账户余额"]),
          poolVal,
          startDate,
          endDate,
          freezeVal,
          pickFirstNonEmptyByKeys(obj, ["备注"])
        ];
        rows.push(outRow);
      }
      table.columns = outCols;
      table.rows = rows;
    }

    function adjustS2Table(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      const outCols = [
        "借款人名称",
        "借款账号",
        "币种",
        "余额",
        "借款日期",
        "到期日期",
        "利率",
        "抵（质）押品/担保人",
        "备注"
      ];
      const rows = [];
      for (const row of srcRows) {
        const obj = buildRowObjectFromTable(srcCols, row);
        const outRow = [
          pickFirstNonEmptyByKeys(obj, ["借款人名称", "借款人"]),
          pickFirstNonEmptyByKeys(obj, ["借款账号", "账号"]),
          pickFirstNonEmptyByKeys(obj, ["币种"]),
          pickFirstNonEmptyByKeys(obj, ["余额", "借款余额"]),
          pickFirstNonEmptyByKeys(obj, ["借款日期"]),
          pickFirstNonEmptyByKeys(obj, ["到期日期"]),
          pickFirstNonEmptyByKeys(obj, ["利率"]),
          pickFirstNonEmptyByKeys(obj, ["抵（质）押品/担保人", "抵(质)押品/担保人", "抵押品/担保人"]),
          pickFirstNonEmptyByKeys(obj, ["备注"])
        ];
        rows.push(outRow);
      }
      table.columns = outCols;
      table.rows = rows;
    }

    function adjustS3Table(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      const outCols = [
        "账户名称",
        "银行账号",
        "币种",
        "注销账户日"
      ];
      const rows = [];
      for (const row of srcRows) {
        const obj = buildRowObjectFromTable(srcCols, row);
        const outRow = [
          pickFirstNonEmptyByKeys(obj, ["账户名称"]),
          pickFirstNonEmptyByKeys(obj, ["银行账号"]),
          pickFirstNonEmptyByKeys(obj, ["币种"]),
          pickFirstNonEmptyByKeys(obj, ["注销账户日", "注销日期"])
        ];
        rows.push(outRow);
      }
      table.columns = outCols;
      table.rows = rows;
    }

    function extractLoanStartEnd(obj) {
      let startDate = pickFirstNonEmptyByKeys(obj, ["贷款开始日期"]);
      let endDate = pickFirstNonEmptyByKeys(obj, ["贷款截止日期"]);
      if (!startDate || !endDate) {
        const range = pickFirstNonEmptyByKeys(obj, ["贷款起止日期"]);
        if (range) {
          const sp = splitDateRange(range);
          if (!startDate) startDate = sp.start;
          if (!endDate) endDate = sp.end;
        }
      }
      return { startDate, endDate };
    }

    function adjustS4Table(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      const outCols = [
        "账户名称",
        "银行结算账号/借据编号/贷款账号",
        "资金借入方",
        "币种",
        "利率",
        "余额",
        "贷款开始日期",
        "贷款截止日期",
        "备注"
      ];
      const rows = [];
      for (const row of srcRows) {
        const obj = buildRowObjectFromTable(srcCols, row);
        const loanDates = extractLoanStartEnd(obj);
        const outRow = [
          pickFirstNonEmptyByKeys(obj, ["账户名称"]),
          pickFirstNonEmptyByKeys(obj, ["银行结算账号", "借据编号", "贷款账号", "账号"]),
          pickFirstNonEmptyByKeys(obj, ["资金借入方", "借入方"]),
          pickFirstNonEmptyByKeys(obj, ["币种"]),
          pickFirstNonEmptyByKeys(obj, ["利率"]),
          pickFirstNonEmptyByKeys(obj, ["余额", "贷款余额"]),
          loanDates.startDate,
          loanDates.endDate,
          pickFirstNonEmptyByKeys(obj, ["备注"])
        ];
        rows.push(outRow);
      }
      table.columns = outCols;
      table.rows = rows;
    }

    function adjustS5Table(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      const outCols = [
        "账户名称",
        "银行结算账号/借据编号/贷款账号",
        "资金借出方",
        "币种",
        "利率",
        "余额",
        "贷款开始日期",
        "贷款截止日期",
        "备注"
      ];
      const rows = [];
      for (const row of srcRows) {
        const obj = buildRowObjectFromTable(srcCols, row);
        const loanDates = extractLoanStartEnd(obj);
        const outRow = [
          pickFirstNonEmptyByKeys(obj, ["账户名称"]),
          pickFirstNonEmptyByKeys(obj, ["银行结算账号", "借据编号", "贷款账号", "账号"]),
          pickFirstNonEmptyByKeys(obj, ["资金借出方", "借出方"]),
          pickFirstNonEmptyByKeys(obj, ["币种"]),
          pickFirstNonEmptyByKeys(obj, ["利率"]),
          pickFirstNonEmptyByKeys(obj, ["余额", "贷款余额"]),
          loanDates.startDate,
          loanDates.endDate,
          pickFirstNonEmptyByKeys(obj, ["备注"])
        ];
        rows.push(outRow);
      }
      table.columns = outCols;
      table.rows = rows;
    }

    function adjustS61Table(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      const outCols = [
        "被担保人",
        "担保方式",
        "币种",
        "担保余额",
        "担保到期日",
        "担保合同编号",
        "备注"
      ];
      const rows = [];
      for (const row of srcRows) {
        const obj = buildRowObjectFromTable(srcCols, row);
        let ccy = pickFirstNonEmptyByKeys(obj, ["币种"]);
        if (!ccy) {
          const cands = [];
          for (const k of Object.keys(obj)) {
            const n = normalizeText(k);
            if (n.startsWith("币种")) cands.push(k);
          }
          ccy = pickFirstNonEmptyByKeys(obj, cands);
        }
        const outRow = [
          pickFirstNonEmptyByKeys(obj, ["被担保人"]),
          pickFirstNonEmptyByKeys(obj, ["担保方式"]),
          ccy,
          pickFirstNonEmptyByKeys(obj, ["担保余额", "担保金额"]),
          pickFirstNonEmptyByKeys(obj, ["担保到期日"]),
          pickFirstNonEmptyByKeys(obj, ["担保合同编号"]),
          pickFirstNonEmptyByKeys(obj, ["备注"])
        ];
        rows.push(outRow);
      }
      table.columns = outCols;
      table.rows = rows;
    }

    function adjustS7Table(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      const outCols = [
        "银行承兑汇票号码",
        "结算账户账号",
        "币种",
        "票面金额",
        "出票日",
        "到期日",
        "抵（质）押品"
      ];
      const rows = [];
      for (const row of srcRows) {
        const obj = buildRowObjectFromTable(srcCols, row);
        const outRow = [
          pickFirstNonEmptyByKeys(obj, ["银行承兑汇票号码", "承兑汇票号码", "票据号码"]),
          pickFirstNonEmptyByKeys(obj, ["结算账户账号", "结算账号", "银行账号"]),
          pickFirstNonEmptyByKeys(obj, ["币种"]),
          pickFirstNonEmptyByKeys(obj, ["票面金额", "金额"]),
          pickFirstNonEmptyByKeys(obj, ["出票日", "出票日期"]),
          pickFirstNonEmptyByKeys(obj, ["到期日", "到期日期"]),
          pickFirstNonEmptyByKeys(obj, [
            "抵（质）押品",
            "抵(质)押品",
            "抵（质）押品/担保人",
            "抵(质)押品/担保人",
            "该客户在我行的抵（质）押品/担保人"
          ])
        ];
        rows.push(outRow);
      }
      table.columns = outCols;
      table.rows = rows;
    }

    function adjustS8Table(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      const outCols = [
        "商业汇票号码",
        "承兑人名称",
        "币种",
        "票面金额",
        "出票日",
        "到期日",
        "贴现日",
        "贴现率",
        "贴现净额"
      ];
      const rows = [];
      for (const row of srcRows) {
        const obj = buildRowObjectFromTable(srcCols, row);
        const outRow = [
          pickFirstNonEmptyByKeys(obj, ["商业汇票号码", "汇票号码", "票据号码"]),
          pickFirstNonEmptyByKeys(obj, ["承兑人名称", "承兑人"]),
          pickFirstNonEmptyByKeys(obj, ["币种"]),
          pickFirstNonEmptyByKeys(obj, ["票面金额", "金额"]),
          pickFirstNonEmptyByKeys(obj, ["出票日", "出票日期"]),
          pickFirstNonEmptyByKeys(obj, ["到期日", "到期日期"]),
          pickFirstNonEmptyByKeys(obj, ["贴现日", "贴现日期"]),
          pickFirstNonEmptyByKeys(obj, ["贴现率"]),
          pickFirstNonEmptyByKeys(obj, ["贴现净额", "净额"])
        ];
        rows.push(outRow);
      }
      table.columns = outCols;
      table.rows = rows;
    }

    function adjustS9Table(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      const outCols = [
        "商业汇票号码",
        "承兑人名称",
        "币种",
        "票面金额",
        "出票日",
        "到期日"
      ];
      const rows = [];
      for (const row of srcRows) {
        const obj = buildRowObjectFromTable(srcCols, row);
        const outRow = [
          pickFirstNonEmptyByKeys(obj, ["商业汇票号码", "汇票号码", "票据号码"]),
          pickFirstNonEmptyByKeys(obj, ["承兑人名称", "承兑人"]),
          pickFirstNonEmptyByKeys(obj, ["币种"]),
          pickFirstNonEmptyByKeys(obj, ["票面金额", "金额"]),
          pickFirstNonEmptyByKeys(obj, ["出票日", "出票日期"]),
          pickFirstNonEmptyByKeys(obj, ["到期日", "到期日期"])
        ];
        rows.push(outRow);
      }
      table.columns = outCols;
      table.rows = rows;
    }

    function adjustS10Table(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      const outCols = [
        "信用证号码",
        "受益人",
        "币种",
        "信用证金额",
        "到期日",
        "未使用金额"
      ];
      const rows = [];
      for (const row of srcRows) {
        const obj = buildRowObjectFromTable(srcCols, row);
        const outRow = [
          pickFirstNonEmptyByKeys(obj, ["信用证号码", "信用证号"]),
          pickFirstNonEmptyByKeys(obj, ["受益人"]),
          pickFirstNonEmptyByKeys(obj, ["币种"]),
          pickFirstNonEmptyByKeys(obj, ["信用证金额", "金额"]),
          pickFirstNonEmptyByKeys(obj, ["到期日", "到期日期"]),
          pickFirstNonEmptyByKeys(obj, ["未使用金额", "未用金额"])
        ];
        rows.push(outRow);
      }
      table.columns = outCols;
      table.rows = rows;
    }

    function adjustS62Table(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      const outCols = [
        "被担保人",
        "担保方式",
        "币种",
        "担保金额",
        "担保到期日",
        "担保合同编号",
        "备注"
      ];
      const rows = [];
      for (const row of srcRows) {
        const obj = buildRowObjectFromTable(srcCols, row);
        let ccy = pickFirstNonEmptyByKeys(obj, ["币种"]);
        if (!ccy) {
          const cands = [];
          for (const k of Object.keys(obj)) {
            const n = normalizeText(k);
            if (n.startsWith("币种")) cands.push(k);
          }
          ccy = pickFirstNonEmptyByKeys(obj, cands);
        }
        let amt = pickFirstNonEmptyByKeys(obj, ["担保金额"]);
        if (!amt) {
          const cands = [];
          for (const k of Object.keys(obj)) {
            const n = normalizeText(k);
            if (n.includes("担保金额")) cands.push(k);
          }
          amt = pickFirstNonEmptyByKeys(obj, cands);
        }
        const outRow = [
          pickFirstNonEmptyByKeys(obj, ["被担保人"]),
          pickFirstNonEmptyByKeys(obj, ["担保方式"]),
          ccy,
          amt,
          pickFirstNonEmptyByKeys(obj, ["担保到期日"]),
          pickFirstNonEmptyByKeys(obj, ["担保合同编号"]),
          pickFirstNonEmptyByKeys(obj, ["备注"])
        ];
        rows.push(outRow);
      }
      table.columns = outCols;
      table.rows = rows;
    }

    function adjustTableColumnsForSectionLegacyBOC(sectionId, table) {
      if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return;
      if (!table.rows.length) return;

      if (sectionId === "s1") {
        adjustS1Table(table);
        return;
      }
      if (sectionId === "s2") {
        adjustS2Table(table);
        return;
      }
      if (sectionId === "s3") {
        adjustS3Table(table);
        return;
      }
      if (sectionId === "s4") {
        adjustS4Table(table);
        return;
      }
      if (sectionId === "s5") {
        adjustS5Table(table);
        return;
      }
      if (sectionId === "s6_1") {
        adjustS61Table(table);
        return;
      }
      if (sectionId === "s7") {
        adjustS7Table(table);
        return;
      }
      if (sectionId === "s8") {
        adjustS8Table(table);
        return;
      }
      if (sectionId === "s9") {
        adjustS9Table(table);
        return;
      }
      if (sectionId === "s10") {
        adjustS10Table(table);
        return;
      }
      if (sectionId === "s6_2") {
        adjustS62Table(table);
      }
    }

// ===== 开发源码/银行规则/招商银行/规则包.js =====
(function registerCmbBankRule() {
  registerBankRule({
    id: "CMB",
    name: "招商银行",
    detectPriority: 15,
    lineFilterMode: "header-footer",
    lineFilterCoordinate: "viewport-top",
    emptyLabel: "整行无",
    detectorPhrases: [
      "在招商银行“",
      "在招商银行\"",
      "银行询证函（格式二）"
    ],
    sectionOrder: [
      "s1","s2","s3","s4","s5","s6_1","s6_2","s7","s8","s9","s10","s11","s12","s13","s14","s15"
    ],
    sectionDefs: [
      { id: "s1",  label: "1．银行存款", re: /^1\.?银行存款/ },
      { id: "s2",  label: "2．银行借款", re: /^2\.?银行借款/ },
      { id: "s3",  label: "3．自…起至…期间内注销的银行存款账户", re: /^3\.?自\d{4}年\d{1,2}月\d{1,2}日起至\d{4}年\d{1,2}月\d{1,2}日期间内注销的银行存款账户/ },
      { id: "s4",  label: "4．本公司作为委托人的委托贷款", re: /^4\.?本公司作为委托人的委托贷款/ },
      { id: "s5",  label: "5．本公司作为借款人的委托贷款", re: /^5\.?本公司作为借款人的委托贷款/ },
      { id: "s6_1", label: "6．担保（1）本公司为其他单位提供的、以贵行为担保受益人的担保",
        re: /^6\.?担保\(?1\)?.*本公司为其他单位提供的.*[、,].*以贵行为担保受益人的担保/
      },
      { id: "s6_2", label: "6．担保（2）贵行向本公司提供的担保（如保函业务、备用信用证业务等）",
        re: /^(?:6\.?担保.*)?\(?2\)?.*贵行向本公司提供的担保\(如保函业务,备用信用证业务等\)/
      },
      { id: "s7",  label: "7．本公司为出票人且由贵行承兑而尚未支付的银行承兑汇票", re: /^7\.?本公司为出票人且由贵行承兑而尚未支付的银行承兑汇票/ },
      { id: "s8",  label: "8．本公司向贵行已贴现而尚未到期的商业汇票", re: /^8\.?本公司向贵行已贴现而尚未到期的商业汇票/ },
      { id: "s9",  label: "9．本公司为持票人且由贵行托收\(或由本公司提示付款\)的商业汇票", re: /^9\.?本公司为持票人且由贵行托收\(或由本公司提示付款\)的商业汇票/ },
      { id: "s10", label: "10．本公司为申请人，由贵行开具的、未履行完毕的不可撤销信用证", re: /^10\.?本公司为申请人,由贵行开具的,未履行完毕的不可撤销信用证/ },
      { id: "s11", label: "11．本公司与贵行之间未履行完毕的外汇买卖合约", re: /^11\.?本公司与贵行之间未履行完毕的外汇买卖合约/ },
      { id: "s12", label: "12．本公司存放于贵行托管的证券或其他产权文件", re: /^12\.?本公司存放于贵行托管的证券或其他产权文件/ },
      { id: "s13", label: "13. 本公司购买的由贵行发行的未到期银行理财产品", re: /^13\.?本公司购买的由贵行发行的未到期银行理财产品/ },
      { id: "s14", label: "14．其他", re: /^14\.?其他/ },
      { id: "s15", label: "附表 资金归集（资金池或其他资金管理）账户具体信息", re: /^附表资金归集\(资金池或其他资金管理\)账户具体信息/ }
    ],
    matchesFirstPage(raw, rawNorm) {
      return this.detectorPhrases.some((phrase) =>
        raw.includes(phrase) || rawNorm.includes(normalizeText(phrase))
      );
    },
    findSectionStarts() {
      const starts = [];

      for (const def of this.sectionDefs) {
        if (def.id === "s6_2") continue;
        const maxJoin = def.id === "s15" ? 48 : 30;
        const hit = findByConcatRegex(flatLines, def.re, maxJoin, 0);
        if (!hit) continue;
        starts.push({ id: def.id, ...hit });
        syncSectionAnchor(def.id, hit);
      }

      const def62 = this.sectionDefs.find((def) => def.id === "s6_2");
      if (def62) {
        const s61 = sections.get("s6_1");
        const from = Math.max(0, s61?.matchEndIndex ?? s61?.startIndex ?? 0);
        const hit62 = findByConcatRegex(flatLines, def62.re, 120, from);
        if (hit62) {
          starts.push({ id: "s6_2", ...hit62 });
          syncSectionAnchor("s6_2", hit62);
        }
      }

      return starts;
    },
    shouldHideSection(section, contentStartIndex) {
      return detectNoItemSectionCMB(section, contentStartIndex);
    },
    parseSectionToTable(sectionId) {
      return parseSectionToTableCMB(sectionId);
    },
    adjustTableColumns(sectionId, table) {
      adjustTableColumnsForSectionLegacyCMB(sectionId, table);
    },
    templateColumnAliases: {
      s1: {
        "是否属于资金归集（资金池或其他资金管理）账户": ["是否属于资金归集账户"],
        "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）": ["是否存在冻结、担保或其他使用限制"]
      },
      s7: {
        "结算账户账号": ["结算账号", "银行账号"],
        "抵（质）押品": ["抵（质）押品/担保人", "抵(质)押品/担保人"]
      },
      s12: {
        "证券或其他产权文件名称": ["有价证券或其他产权文件名称"]
      },
      s13: {
        "产品类型(封闭式/开放式)": ["产品类型（封闭式/开放式）", "产品类型"]
      },
      s15: {
        "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)": [
          "截止询证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)",
          "截至函证基准日拨入或拨出资金余额",
          "截止询证基准日拨入或拨出资金余额"
        ]
      }
    },
    buildFilterSummary(stats) {
      return `页眉过滤${stats.header}，页脚过滤${stats.footer}，保留${stats.kept}/${stats.total}`;
    }
  });
})();

// ========= CMB 专用实现 =========

    const CMB_END_START = normalizeText("银行确认");
    const CMB_END_FULL = normalizeText("本行确认在上述第1-14项及附表（如适用）的表格中填列的金额和信息是正确、完整的。");

    function findEndMarkerIndexCMB(start, end) {
      const safeEnd = Math.min(end ?? flatLines.length, flatLines.length);
      for (let i = Math.max(0, start ?? 0); i < safeEnd; i++) {
        const ln = flatLines[i];
        if (!ln?.norm || !ln.norm.includes(CMB_END_START)) continue;
        let acc = "";
        for (let j = i; j < Math.min(safeEnd, i + 20); j++) {
          acc += flatLines[j]?.norm || "";
          if (acc.includes(CMB_END_FULL)) return i;
        }
        return i;
      }
      return null;
    }

    function resolveSectionEndIndexCMB(section) {
      const rawEnd = Math.min(section?.endIndex ?? flatLines.length, flatLines.length);
      if (!section?.found) return rawEnd;
      const contentStart = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
      const markerIndex = findEndMarkerIndexCMB(contentStart, rawEnd);
      return markerIndex != null ? markerIndex : rawEnd;
    }

    function collectMeaningfulSectionLinesCMB(section, contentStartIdx) {
      const start = Math.max(0, contentStartIdx ?? section?.matchEndIndex ?? section?.startIndex ?? 0);
      const end = resolveSectionEndIndexCMB(section);
      const lines = [];
      for (let i = start; i < end; i++) {
        const ln = flatLines[i];
        if (!ln?.norm) continue;
        if (isNoiseLineCMB(ln) || isDashLineNorm(ln.norm)) continue;
        lines.push(ln);
      }
      return lines;
    }

    function isOnlyWuDataLineCMB(norm) {
      const cleaned = normalizeText(norm || "")
        .replace(/[()]/g, "")
        .replace(/[\/\\|]/g, "")
        .replace(/[,\.\-]/g, "")
        .replace(/\d+/g, "");
      return cleaned.length > 0 && /^无+$/.test(cleaned);
    }

    function isOnlySlashOrBlankCMB(norm) {
      const cleaned = normalizeText(norm || "")
        .replace(/[\/\\|]/g, "")
        .replace(/[,\.\-]/g, "")
        .replace(/无/g, "");
      return cleaned === "";
    }

    function hasHeaderSignalsCMB(norm) {
      const n = normalizeText(norm || "");
      const keys = [
        "账户名称","银行账号","借款账号","借款日期","到期日期","利率","账户余额",
        "币种","担保余额","担保金额","担保到期日","担保合同编号","票面金额","出票日",
        "贴现日","贴现率","信用证金额","未使用金额","证券代码","产品名称","产品类型",
        "持有份额","产品净值","序号","资金提供机构","资金使用机构","备注"
      ];
      return keys.some((key) => n.includes(normalizeText(key)));
    }

    function isNoiseLineCMB(line) {
      const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
      if (!norm) return true;
      if (isNoiseNorm(norm)) return true;
      if (/^(?=.*[A-Z])[A-Z0-9]{8}$/.test(norm)) return true;
      if (/^(业务标识码|函证基准日|客户名称):/.test(norm)) return true;
      return false;
    }

    function isSectionTitleLineCMB(line) {
      const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
      if (!norm) return false;
      return getStrategy().sectionDefs.some((def) => def?.re && def.re.test(norm));
    }

    function detectNoItemSectionCMB(section, contentStartIdx) {
      if (!section) return false;
      const start = Math.max(0, contentStartIdx ?? section.matchEndIndex ?? section.startIndex ?? 0);
      const end = resolveSectionEndIndexCMB(section);
      const lines = collectMeaningfulSectionLinesCMB(section, contentStartIdx);
      if (!lines.length) return true;

      if (section.id === "s14") {
        const content = lines
          .map((ln) => (ln.text || "").trim())
          .filter(Boolean)
          .join("");
        return isOnlySlashOrBlankCMB(content);
      }

      const headerModel = buildHeaderModelCMB(start, end);
      if (!headerModel || headerModel.firstRow == null || headerModel.firstRow < 0) return false;
      if (headerModel.firstRow >= end) return false;
      if (isOnlyWuDataLineCMB(flatLines[headerModel.firstRow]?.norm || "")) return true;

      let sawRealData = false;
      for (let i = headerModel.firstRow; i < end; i++) {
        const ln = flatLines[i];
        if (!ln?.norm) continue;
        if (isOnlyWuDataLineCMB(ln.norm)) continue;
        if (isHeaderCandidateLineCMB(ln) || hasHeaderSignalsCMB(ln.norm)) continue;
        if (isNoiseLineCMB(ln) || isDashLineNorm(ln.norm)) continue;
        sawRealData = true;
        break;
      }
      return !sawRealData;
    }

    function getExpectedGridColumnsCMB(sectionId) {
      const mapping = {
        s1: ["账户名称", "银行账号", "币种", "利率", "账户类型", "账户余额", "是否属于资金归集（资金池或其他资金管理）账户", "起始日期", "终止日期", "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）", "备注"],
        s2: ["借款人名称", "借款账号", "币种", "余额", "借款日期", "到期日期", "利率", "抵（质）押品/担保人", "备注"],
        s3: ["账户名称", "银行账号", "币种", "注销账户日"],
        s4: ["账户名称", "银行结算账号/借据编号/贷款账号", "资金借入方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"],
        s5: ["账户名称", "银行结算账号/借据编号/贷款账号", "资金借出方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"],
        s6_1: ["被担保人", "担保方式", "币种", "担保余额", "担保到期日", "担保合同编号", "备注"],
        s6_2: ["被担保人", "担保方式", "币种", "担保金额", "担保到期日", "担保合同编号", "备注"],
        s7: ["银行承兑汇票号码", "结算账户账号", "币种", "票面金额", "出票日", "到期日", "抵（质）押品"],
        s8: ["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日", "贴现日", "贴现率", "贴现净额"],
        s9: ["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日"],
        s10: ["信用证号码", "受益人", "币种", "信用证金额", "到期日", "未使用金额"],
        s11: ["类别", "合约号码", "贵行卖出币种", "贵行买入币种", "未履行的合约买卖金额", "汇率", "交收日期"],
        s12: ["证券或其他产权文件名称", "证券代码或产权文件编号", "数量", "币种", "金额"],
        s13: ["产品名称", "产品类型（封闭式/开放式）", "币种", "持有份额", "产品净值", "购买日", "到期日", "是否被用于担保或存在其他使用限制"],
        s15: ["资金提供机构名称(即拨入资金的具体机构)", "资金提供机构账号", "资金使用机构名称(即向该具体机构拨出资金)", "资金使用机构账号", "币种", "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)", "备注"]
      };
      return mapping[sectionId] ? mapping[sectionId].slice() : null;
    }

    function getGridStructureColumnsCMB(sectionId) {
      const columns = getExpectedGridColumnsCMB(sectionId);
      if (!columns) return null;
      if (sectionId === "s15") {
        return ["序号", ...columns];
      }
      return columns;
    }

    function getPageBreakAnchorColumnsCMB(sectionId) {
      const columns = getGridStructureColumnsCMB(sectionId) || [];
      return columns.map((_, index) => index).filter((index) => index < columns.length - 1);
    }

    function getPageBreakNewRowSignalColumnsCMB(sectionId) {
      return getNewRowSignalColumnsCMB(sectionId);
    }

    function getRowKeyColumnsCMB(sectionId) {
      const mapping = {
        s1: [1],
        s2: [1],
        s3: [1],
        s4: [1],
        s5: [1],
        s6_1: [0],
        s6_2: [0],
        s7: [1],
        s8: [0],
        s9: [0],
        s10: [0],
        s11: [2],
        s12: [1],
        s13: [0],
        s15: [1]
      };
      return mapping[sectionId] ? mapping[sectionId].slice() : null;
    }

    function getNewRowSignalColumnsCMB(sectionId) {
      const mapping = {
        s1: [5, 9, 10],
        s2: [3, 4, 5, 6],
        s3: [3],
        s4: [5, 6, 7, 8],
        s5: [5, 6, 7, 8],
        s6_1: [3, 4, 5, 6],
        s6_2: [3, 4, 5, 6],
        s7: [3, 4, 5, 6],
        s8: [3, 4, 5, 6, 7, 8],
        s9: [3, 4, 5],
        s10: [3, 4, 5],
        s11: [4, 5, 6],
        s12: [2, 3, 4],
        s13: [3, 4, 5, 6, 7],
        s15: [4, 5, 6]
      };
      return mapping[sectionId] ? mapping[sectionId].slice() : null;
    }

    function getRequiredNewRowSignalCountCMB(sectionId) {
      const mapping = {
        s1: 2,
        s2: 2,
        s3: 1,
        s4: 2,
        s5: 2,
        s6_1: 2,
        s6_2: 2,
        s7: 2,
        s8: 2,
        s9: 2,
        s10: 2,
        s11: 2,
        s12: 2,
        s13: 2,
        s15: 2
      };
      return mapping[sectionId] ?? 1;
    }

    function hasRequiredNewRowSignalsCMB(sectionId, row) {
      const signalColumns = getNewRowSignalColumnsCMB(sectionId);
      if (!Array.isArray(signalColumns) || !signalColumns.length) return false;
      const required = Math.max(1, getRequiredNewRowSignalCountCMB(sectionId));
      const hits = signalColumns.filter((index) => String(row[index] || "").trim() !== "").length;
      return hits >= required;
    }

    function parseSectionToTableCMB(sectionId) {
      const s = sections.get(sectionId);
      if (!s || !s.found || s.hidden) {
        return { table: null, debug: "NOT_FOUND_OR_HIDDEN", error: "NOT_FOUND_OR_HIDDEN" };
      }

      const start = Math.max(0, s.matchEndIndex ?? s.startIndex ?? 0);
      const end = resolveSectionEndIndexCMB(s);
      if (end <= start) {
        return { table: null, debug: "EMPTY_RANGE", error: "EMPTY_RANGE" };
      }

      if (sectionId === "s14") {
        const table = buildS14ContentTableCMB(s);
        if (table) return { table, debug: null, error: null };
        s.hidden = true;
        return { table: null, debug: "NO_CONTENT", error: "NO_CONTENT" };
      }

      if (detectNoItemSectionCMB(s, start)) {
        s.hidden = true;
        return { table: null, debug: "ONLY_WU", error: "ONLY_WU" };
      }

      return parseTableByHardConstraints(sectionId, {
        type: "grid-lines",
        startIndex: start,
        endIndex: end,
        tableSelectionMode: "page-tables",
        acceptLine(line) {
          return !!line?.norm && !isNoiseLineCMB(line) && !isDashLineNorm(line.norm) && !isSectionTitleLineCMB(line);
        },
        useTableFrame: true,
        enableLegacyLineFallback: false,
        expectedColumns: getGridStructureColumnsCMB(sectionId),
        mergePageBreakFragments: true,
        pageBreakAnchorColumns: getPageBreakAnchorColumnsCMB(sectionId),
        pageBreakNewRowSignalColumns: getPageBreakNewRowSignalColumnsCMB(sectionId),
        pageBreakRequiredNewRowSignalCount: getRequiredNewRowSignalCountCMB(sectionId),
        headerRows: 1,
        continuationHeaderRows: 0,
        bandPadding: 32,
        minHorizontalSpan: 24,
        minVerticalSpan: 14,
        minRowHeight: 10,
        mergeTolerance: 5,
        minBoundaryGap: 8
      });
    }

    function mergeHeaderSegmentsCMB(tokens) {
      const toks = (tokens || []).slice().sort((a, b) => a.x - b.x);
      const segs = [];
      let cur = null;

      for (const t of toks) {
        const txt = (t.text ?? "").trim();
        if (!txt) continue;

        if (!cur) {
          cur = { x: t.x, lastX: t.x, text: txt };
          continue;
        }

        const gap = t.x - cur.lastX;
        const singleChar = txt.length === 1;
        const canMergeSeq = cur.text === "序" && txt === "号";
        if (gap <= HEADER_TOKEN_MERGE_GAP || (singleChar && gap <= HEADER_SINGLE_CHAR_GAP) || (canMergeSeq && gap <= HEADER_SINGLE_CHAR_GAP)) {
          cur.text += txt;
          cur.lastX = t.x;
        } else {
          segs.push(cur);
          cur = { x: t.x, lastX: t.x, text: txt };
        }
      }
      if (cur) segs.push(cur);

      return segs
        .map((s) => ({ x: s.x, text: (s.text || "").trim() }))
        .filter((s) => s.text && s.text !== "/" && s.text !== "\\" && !isDashLineNorm(normalizeText(s.text)));
    }

    function appendHeaderTextCMB(current, extra) {
      const cur = (current || "").trim();
      const add = (extra || "").trim();
      if (!add) return cur;
      if (!cur) return add;
      if (cur.includes(add)) return cur;
      return cur + add;
    }

    function buildHeaderModelCMB(start0, end0) {
      const headerLines = [];
      let firstMeaningful = -1;
      let firstRow = -1;

      for (let i = start0; i < Math.min(end0, start0 + 40); i++) {
        const ln = flatLines[i];
        if (!ln?.norm) continue;
        if (isNoiseLineCMB(ln) || isDashLineNorm(ln.norm)) continue;
        if (firstMeaningful < 0) firstMeaningful = i;

        if (isOnlyWuDataLineCMB(ln.norm)) {
          firstRow = i;
          break;
        }
        if (headerLines.length > 0 && isLikelyDataLineCMB(ln)) {
          firstRow = i;
          break;
        }
        if (isHeaderCandidateLineCMB(ln) || hasHeaderSignalsCMB(ln.norm) || headerLines.length > 0) {
          headerLines.push(i);
        }
      }

      if (!headerLines.length) return null;

      const clusters = [];
      for (const idx of headerLines) {
        const segs = mergeHeaderSegmentsCMB(flatLines[idx]?.tokens || []);
        for (const seg of segs) {
          const text = (seg.text || "").trim();
          if (!text || /^[\/\\]+$/.test(text)) continue;

          let best = null;
          let bestDelta = Infinity;
          for (const cluster of clusters) {
            const delta = Math.abs(cluster.x - seg.x);
            if (delta <= 30 && delta < bestDelta) {
              best = cluster;
              bestDelta = delta;
            }
          }

          if (!best) {
            best = { x: seg.x, text: "" };
            clusters.push(best);
          }
          best.text = appendHeaderTextCMB(best.text, text);
        }
      }

      clusters.sort((a, b) => a.x - b.x);
      const filtered = clusters.filter((cluster) => {
        const text = (cluster.text || "").trim();
        return text && !/^[\/\\]+$/.test(text);
      });
      if (!filtered.length) return null;

      let colStarts = filtered.map((cluster) => cluster.x);
      if (firstRow != null && firstRow >= 0 && firstRow < end0) {
        const rowSegs = mergeHeaderSegmentsCMB(flatLines[firstRow]?.tokens || []);
        if (rowSegs.length === filtered.length) {
          colStarts = rowSegs.map((seg) => seg.x);
        }
      }

      return {
        firstMeaningful,
        headerLines,
        firstRow,
        columns: filtered.map((cluster) => cluster.text),
        colStarts
      };
    }

    function assignTokensToColsCMB(tokens, colStarts) {
      const cols = Array.from({ length: colStarts.length }, () => []);
      const sorted = (tokens || []).slice().sort((a, b) => a.x - b.x);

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
      return cols.map((parts) => parts.join("").trim());
    }

    function looksLikeRowStartCell0CMB(cell0) {
      const s = (cell0 || "").replace(/\s+/g, "");
      if (!s) return false;
      if (/^\d{1,3}$/.test(s)) return true;
      if (/^\d{6,40}$/.test(s)) return true;
      if (/^[A-Za-z0-9\-]{6,}$/.test(s) && /\d/.test(s)) return true;
      return false;
    }

    function isCurrencyLikeCMB(s) {
      const t = (s || "").trim().toUpperCase();
      if (!t) return false;
      if (/^[A-Z]{3}$/.test(t)) return true;
      if (t === "RMB") return true;
      if (t.includes("人民币") || t.includes("美元") || t.includes("欧元") || t.includes("港币")) return true;
      return false;
    }

    function hasDateLikeCMB(s) {
      const t = (s || "").trim();
      if (!t) return false;
      return /\d{4}[\/\-\.年]\d{1,2}[\/\-\.月]\d{1,2}/.test(t);
    }

    function hasAmountLikeCMB(s) {
      const t = (s || "").trim();
      if (!t) return false;
      if (/[\d,]+\.\d+/.test(t)) return true;
      if (/[\d,]{4,}/.test(t) && /\d/.test(t)) return true;
      return false;
    }

    function splitByFirstColonCMB(text) {
      if (text == null) return null;
      const s = String(text).trim();
      if (!s) return null;
      const idx1 = s.indexOf("：");
      const idx2 = s.indexOf(":");
      let idx = -1;

      if (idx1 >= 0 && idx2 >= 0) idx = Math.min(idx1, idx2);
      else if (idx1 >= 0) idx = idx1;
      else if (idx2 >= 0) idx = idx2;

      if (idx <= 0) return { key: null, value: s, hasColon: false };
      const key = s.slice(0, idx).trim();
      const val = s.slice(idx + 1).trim();
      return { key, value: val, hasColon: true };
    }

    function normalizeKeyForColumnCMB(key) {
      const k = normalizeText(key || "");
      if (!k) return "";
      if (k.includes("账户类型")) return "账户类型";
      if (k.includes("账户名称")) return "账户名称";
      if (k.includes("备注")) return "备注";
      if (k.includes("资金归集账户")) return "是否属于资金归集账户";
      if (k.includes("是否存在冻结") || k.includes("使用限制")) return "是否存在冻结、担保或其他使用限制";
      if (k.includes("担保合同编号")) return "担保合同编号";
      if (k.includes("担保到期日")) return "担保到期日";
      if (k.includes("担保方式")) return "担保方式";
      if (k.includes("被担保人")) return "被担保人";
      if (k.includes("抵(质)押品") || k.includes("抵（质）押品")) return "抵（质）押品/担保人";
      if (k.includes("受益人")) return "受益人";
      if (k.includes("产品类型")) return "产品类型（封闭式/开放式）";
      if (k.includes("持有份额")) return "持有份额";
      if (k.includes("产品净值")) return "产品净值";
      return (key || "").trim();
    }

    function isHeaderCandidateLineCMB(line) {
      if (!line || !line.norm) return false;
      if (isNoiseLineCMB(line)) return false;
      if (line.norm === "无") return false;
      if (isDashLineNorm(line.norm)) return false;
      if (line.text && (line.text.includes("：") || line.text.includes(":"))) return false;
      if (hasDateLikeCMB(line.text || "")) return false;
      if (/\d{6,}/.test(line.norm)) return false;

      const segs = mergeHeaderSegmentsCMB(line.tokens || []);
      if (segs.length < 2) return false;

      const joined = segs.map((s) => s.text).join("");
      if (!/[A-Za-z\u4e00-\u9fa5]/.test(joined)) return false;

      let good = 0;
      for (const s of segs) {
        const t = (s.text || "").trim();
        if (!t) continue;
        if (/^[\/\\]+$/.test(t)) continue;
        if (/^[\d\.,]+$/.test(t)) continue;
        good++;
      }
      return good >= 2;
    }

    function countNonEmptyCMB(arr) {
      let c = 0;
      for (const x of arr) {
        if ((x || "").trim()) c++;
      }
      return c;
    }

    function isMainRowLineCMB(cells, rawText) {
      const txt = (rawText || "").trim();
      if (!txt) return false;
      const hasColon = txt.includes("：") || txt.includes(":");
      const nonEmpty = countNonEmptyCMB(cells);
      if (nonEmpty < 2) return false;

      const c0 = (cells[0] || "").trim();
      const anyDate = cells.some(hasDateLikeCMB);
      const anyAmt = cells.some(hasAmountLikeCMB);
      if (looksLikeRowStartCell0CMB(c0)) {
        const c1 = (cells[1] || "").trim();
        if (c1) return true;
        if (nonEmpty >= 4 && anyAmt) return true;
        return false;
      }

      if (!hasColon) {
        if (isCurrencyLikeCMB(c0) && (anyDate || anyAmt || nonEmpty >= 3)) return true;
        if ((anyDate && anyAmt) || (anyAmt && nonEmpty >= 3) || (anyDate && nonEmpty >= 3)) return true;
        return false;
      }

      if (isCurrencyLikeCMB(c0) && anyAmt) return true;
      return false;
    }

    function isLikelyDataLineCMB(line) {
      if (!line?.norm) return false;
      if (isOnlyWuDataLineCMB(line.norm)) return true;
      if (isHeaderCandidateLineCMB(line)) return false;
      if (hasHeaderSignalsCMB(line.norm) && !/\d{4}/.test(line.norm) && !/\d{8,30}/.test(line.norm)) return false;
      const raw = (line.text || "").trim();
      if (hasDateLikeCMB(raw)) return true;
      if (/\d{8,30}/.test(line.norm)) return true;
      if (hasAmountLikeCMB(raw) && /[A-Za-z\u4e00-\u9fa5]/.test(raw)) return true;
      return false;
    }

    function appendBaseContinuationCMB(baseObj, columns, cells) {
      for (let i = 0; i < columns.length && i < cells.length; i++) {
        const v = (cells[i] || "").trim();
        if (!v) continue;
        baseObj[columns[i]] = baseObj[columns[i]] ? (baseObj[columns[i]] + v) : v;
      }
    }

    function isS1RowStartLineCMB(line) {
      if (!line?.tokens?.length || isNoiseLineCMB(line) || isDashLineNorm(line.norm)) return false;
      const toks = (line.tokens || []).map((t) => ({ ...t, text: String(t.text || "").trim() })).filter((t) => t.text);
      if (toks.length < 5) return false;
      const accountToken = toks[1]?.text || "";
      if (!/^\d{8,30}$/.test(accountToken)) return false;
      return true;
    }

    function buildS1ColumnsCMB() {
      return [
        "账户名称",
        "银行账号",
        "币种",
        "利率",
        "账户类型",
        "账户余额",
        "是否属于资金归集账户",
        "起始日期",
        "终止日期",
        "是否存在冻结、担保或其他使用限制",
        "备注"
      ];
    }

    function parseS1CMB(start, end) {
      const debug = [];
      let firstRow = -1;
      for (let i = start; i < end; i++) {
        if (isS1RowStartLineCMB(flatLines[i])) {
          firstRow = i;
          break;
        }
      }
      if (firstRow < 0) {
        return { table: null, debug: "S1_NO_RECORDS", error: "NO_RECORDS" };
      }

      const firstTokens = (flatLines[firstRow]?.tokens || [])
        .map((token) => ({ x: token.x, text: String(token.text || "").trim() }))
        .filter((token) => token.text)
        .sort((a, b) => a.x - b.x);
      const colStarts = firstTokens.map((token) => token.x);
      const columns = buildS1ColumnsCMB();
      debug.push(`firstRow=${firstRow}`);
      debug.push(`colStarts=${colStarts.map((x) => Math.round(x)).join(",")}`);

      const rows = [];
      let cur = null;

      function flush() {
        if (!cur) return;
        rows.push(cur.slice());
        cur = null;
      }

      for (let i = firstRow; i < end; i++) {
        const ln = flatLines[i];
        if (!ln?.norm) continue;
        if (isNoiseLineCMB(ln)) continue;
        if (isDashLineNorm(ln.norm)) {
          flush();
          continue;
        }
        if (isOnlyWuDataLineCMB(ln.norm)) {
          flush();
          continue;
        }

        if (isS1RowStartLineCMB(ln)) {
          flush();
          cur = Array.from({ length: columns.length }, () => "");
        }

        if (!cur) continue;

        const cells = assignTokensToColsCMB(ln.tokens || [], colStarts);
        for (let c = 0; c < Math.min(columns.length, cells.length); c++) {
          const part = (cells[c] || "").trim();
          if (!part) continue;
          cur[c] = cur[c] ? (cur[c] + part) : part;
        }
      }
      flush();

      if (!rows.length) {
        return { table: null, debug: debug.join("\n") + "\nS1_ROWS_EMPTY", error: "NO_RECORDS" };
      }

      return { table: { columns, rows }, debug: debug.join("\n"), error: null };
    }

    function parseSection_StrategyA_FirstHeaderCMB(sectionId, start0, end0) {
      const debug = [];
      const model = buildHeaderModelCMB(start0, end0);
      if (!model) return { table: null, debug: "NO_HEADER_MODEL", error: "NO_HEADER_MODEL" };

      const headerIdx = model.headerLines[0];
      const colStarts = model.colStarts.slice();
      const columns = model.columns.slice();
      const firstRow = model.firstRow;

      debug.push(`range=[${start0},${end0}) firstMeaningful=${model.firstMeaningful} P${flatLines[model.firstMeaningful]?.page ?? "?"}`);
      debug.push(`headerIdx=${headerIdx} headerCols=${columns.join("|")}`);

      if (columns.length < 2) {
        debug.push("HEADER_COLS_LT_2");
        return { table: null, debug: debug.join("\n"), error: "NO_HEADER_MODEL" };
      }
      if (firstRow == null || firstRow < 0) {
        debug.push("NO_MAIN_ROW_FOUND");
        return { table: null, debug: debug.join("\n"), error: "NO_RECORDS" };
      }
      if (isOnlyWuDataLineCMB(flatLines[firstRow]?.norm || "")) {
        debug.push("DATA_IS_WU");
        return { table: null, debug: debug.join("\n"), error: "ONLY_WU" };
      }

      debug.push(`firstRow=${firstRow} P${flatLines[firstRow].page}`);

      const records = [];
      let cur = null;
      let lastField = null;
      const fieldOrder = [];

      function ensureField(k) {
        if (!k) return;
        if (columns.includes(k)) return;
        if (!fieldOrder.includes(k)) fieldOrder.push(k);
      }

      function flush() {
        if (!cur) return;
        records.push(cur);
        cur = null;
        lastField = null;
      }

      function extractInlineFieldsKVCMB(text) {
        const out = {};
        const re = /([A-Za-z\u4e00-\u9fa5A-Za-z]+)[：:]\s*([^\n]+?)(?=\s+[A-Za-z\u4e00-\u9fa5A-Za-z]+[：:]|$)/g;
        let m;
        while ((m = re.exec(text)) !== null) {
          const k = normalizeKeyForColumnCMB(m[1]);
          const v = (m[2] || "").trim();
          if (k) out[k] = out[k] ? (out[k] + v) : v;
        }
        return out;
      }

      for (let p = firstRow; p < end0; p++) {
        const ln = flatLines[p];
        if (!ln?.norm) continue;
        if (isNoiseLineCMB(ln)) continue;
        if (isDashLineNorm(ln.norm)) {
          flush();
          continue;
        }
        if (isOnlyWuDataLineCMB(ln.norm)) {
          flush();
          continue;
        }

        const raw = (ln.text || "").trim();
        const hasColon = raw.includes("：") || raw.includes(":");
        const cells = assignTokensToColsCMB(ln.tokens || [], colStarts);
        const nonEmpty = countNonEmptyCMB(cells);

        if (isMainRowLineCMB(cells, raw)) {
          flush();
          const base = {};
          for (let c = 0; c < columns.length; c++) {
            base[columns[c]] = (cells[c] ?? "").toString().trim();
          }
          const fields = {};
          if (hasColon) {
            const kv = extractInlineFieldsKVCMB(raw);
            for (const k of Object.keys(kv)) {
              fields[k] = kv[k];
              ensureField(k);
            }
          }
          cur = { base, fields };
          lastField = null;
          continue;
        }

        if (!cur) continue;

        if (!hasColon && nonEmpty >= 2) {
          appendBaseContinuationCMB(cur.base, columns, cells);
          continue;
        }

        const sp = splitByFirstColonCMB(raw);
        if (!sp) continue;

        if (sp.hasColon) {
          const k = normalizeKeyForColumnCMB(sp.key);
          const v = (sp.value || "").trim();
          if (k) {
            cur.fields[k] = cur.fields[k] ? (cur.fields[k] + v) : v;
            lastField = k;
            ensureField(k);
          } else if (lastField) {
            cur.fields[lastField] = (cur.fields[lastField] || "") + raw;
          }
        } else {
          if (lastField) {
            cur.fields[lastField] = (cur.fields[lastField] || "") + sp.value;
          } else {
            const k = "备注";
            cur.fields[k] = (cur.fields[k] || "") + sp.value;
            lastField = k;
            ensureField(k);
          }
        }
      }
      flush();

      if (!records.length) {
        debug.push("RECORDS_EMPTY");
        return { table: null, debug: debug.join("\n"), error: "NO_RECORDS" };
      }

      const finalCols = columns.concat(fieldOrder.filter((k) => !columns.includes(k)));
      const rows = records.map((rec) => finalCols.map((col) => {
        if (columns.includes(col)) return (rec.base[col] ?? "").toString().trim();
        return (rec.fields[col] ?? "").toString().trim();
      }));

      return { table: { columns: finalCols, rows }, debug: debug.join("\n"), error: null };
    }

    function buildS14ContentTableCMB(section) {
      const lines = collectMeaningfulSectionLinesCMB(section, section?.matchEndIndex ?? section?.startIndex ?? 0);
      const parts = [];
      for (const ln of lines) {
        const txt = (ln.text || "").trim();
        if (!txt) continue;
        if (isOnlySlashOrBlankCMB(txt)) continue;
        parts.push(txt);
      }
      const content = parts.join("");
      if (!content) return null;
      return { columns: ["内容"], rows: [[content]] };
    }

    function buildRowObjectFromTableCMB(columns, row) {
      const obj = {};
      for (let i = 0; i < columns.length; i++) {
        const key = columns[i];
        if (!key) continue;
        obj[key] = stripEmbeddedColumnLabelCMB(row[i], key);
      }
      return obj;
    }

    function stripEmbeddedColumnLabelCMB(value, key) {
      const text = String(value ?? "").trim();
      if (!text || !key) return text;
      const candidates = [String(key).trim()];
      if (key === "利率") candidates.push("利率(%)", "利率％");
      if (key === "是否属于资金归集（资金池或其他资金管理）账户") candidates.push("是否属于资金归集账户");
      if (key === "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）") candidates.push("是否存在冻结、担保或其他使用限制");
      if (key === "抵（质）押品/担保人") candidates.push("抵(质)押品/担保人");
      if (key === "产品类型（封闭式/开放式）") candidates.push("产品类型");

      for (const candidate of candidates.sort((a, b) => b.length - a.length)) {
        if (candidate && text.startsWith(candidate)) {
          return text.slice(candidate.length).trim();
        }
      }
      return text;
    }

    function normalizeColumnKeyCMB(key) {
      return normalizeText(key || "")
        .replace(/[()]/g, "")
        .replace(/[%％]/g, "")
        .replace(/,+/g, ",");
    }

    function pickFirstNonEmptyByKeysCMB(obj, keys) {
      for (const key of keys) {
        if (!key) continue;
        const direct = obj[key];
        if (direct != null && String(direct).trim() !== "") return String(direct);
      }

      const entries = Object.entries(obj);
      for (const wanted of keys) {
        const wn = normalizeColumnKeyCMB(wanted);
        if (!wn) continue;
        for (const [key, value] of entries) {
          if (value == null || String(value).trim() === "") continue;
          const kn = normalizeColumnKeyCMB(key);
          if (kn === wn || kn.includes(wn) || wn.includes(kn)) {
            return String(value);
          }
        }
      }
      return "";
    }

    function isHeaderFragmentRowCMB(columns, row) {
      if (!Array.isArray(columns) || !Array.isArray(row)) return false;
      let nonEmpty = 0;
      for (let i = 0; i < row.length; i++) {
        const cellNorm = normalizeColumnKeyCMB(row[i]);
        if (!cellNorm) continue;
        nonEmpty += 1;
        const currentHeader = normalizeColumnKeyCMB(columns[i] || "");
        const matchesCurrent = currentHeader && currentHeader.includes(cellNorm);
        const matchesAny = columns.some((column) => {
          const headerNorm = normalizeColumnKeyCMB(column || "");
          return headerNorm && headerNorm.includes(cellNorm);
        });
        if (!matchesCurrent && !matchesAny) return false;
      }
      return nonEmpty > 0;
    }

    function cleanupFinalRowsCMB(table) {
      if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return;
      table.rows = table.rows
        .map((row) => row.map((cell, index) => stripEmbeddedColumnLabelCMB(cell, table.columns[index])))
        .filter((row) => {
          const nonEmpty = row.filter((cell) => String(cell || "").trim() !== "").length;
          if (!nonEmpty) return false;
          if (isHeaderFragmentRowCMB(table.columns, row)) return false;
          if (looksLikeGridDataRow(row)) return true;
          return row.some((cell) => /\d{4,}|是|否|无|人民币|美元|欧元|港币|日期|到期|账户/.test(String(cell || "")));
        });
    }

    function hasLongDigitsCMB(value, minLen = 8) {
      return new RegExp(`\\d{${minLen},}`).test(String(value || ""));
    }

    function isStableYesNoCellCMB(value) {
      const text = String(value || "").trim();
      return text === "是" || text === "否";
    }

    function hasAnyTextInColumnsCMB(row, columns) {
      if (!Array.isArray(row) || !Array.isArray(columns)) return false;
      return columns.some((index) => String(row[index] || "").trim() !== "");
    }

    function hasStructuredAnchorCMB(sectionId, row, identityColumns) {
      return hasAnyTextInColumnsCMB(row, identityColumns) && hasRequiredNewRowSignalsCMB(sectionId, row);
    }

    function appendContinuationRowCellsCMB(targetRow, sourceRow) {
      for (let i = 0; i < Math.max(targetRow.length, sourceRow.length); i++) {
        const extra = String(sourceRow[i] || "").trim();
        if (!extra) continue;
        const current = String(targetRow[i] || "").trim();
        if (!current) {
          targetRow[i] = extra;
        } else if (current === extra || current.endsWith(extra)) {
          continue;
        } else if (extra.startsWith(current)) {
          targetRow[i] = extra;
        } else {
          targetRow[i] = `${current}${extra}`;
        }
      }
      return targetRow;
    }

    function isAnchorRowForSectionCMB(sectionId, row) {
      if (!Array.isArray(row)) return false;
      if (sectionId === "s1") {
        if (!hasLongDigitsCMB(row[1], 6)) return false;
        return isStableYesNoCellCMB(row[6]);
      }
      if (sectionId === "s2") return hasStructuredAnchorCMB(sectionId, row, [0, 1]);
      if (sectionId === "s3") return hasStructuredAnchorCMB(sectionId, row, [0, 1]);
      if (sectionId === "s4" || sectionId === "s5") return hasStructuredAnchorCMB(sectionId, row, [0, 1, 2]);
      if (sectionId === "s6_1" || sectionId === "s6_2") return hasStructuredAnchorCMB(sectionId, row, [0, 5]);
      if (sectionId === "s7" || sectionId === "s8" || sectionId === "s9" || sectionId === "s10") return hasStructuredAnchorCMB(sectionId, row, [0]);
      if (sectionId === "s11") return hasStructuredAnchorCMB(sectionId, row, [0, 1]);
      if (sectionId === "s12") return hasStructuredAnchorCMB(sectionId, row, [0, 1]);
      if (sectionId === "s13") return hasStructuredAnchorCMB(sectionId, row, [0]);
      if (sectionId === "s15") return hasStructuredAnchorCMB(sectionId, row, [0, 1, 2, 3]);
      return true;
    }

    function shouldAttachPendingPrefixCMB(sectionId, row) {
      const allowedMap = {
        s1: [9, 10],
        s2: [7, 8],
        s10: [5]
      };
      const allowed = allowedMap[sectionId];
      if (!allowed) return false;
      const nonEmpty = [];
      for (let i = 0; i < row.length; i++) {
        if (String(row[i] || "").trim() !== "") nonEmpty.push(i);
      }
      if (!nonEmpty.length) return false;
      return nonEmpty.every((index) => allowed.includes(index));
    }

    function mergeContinuationRowsCMB(sectionId, rows) {
      if (!Array.isArray(rows) || !rows.length) return rows || [];
      const merged = [];
      let pendingPrefix = null;

      for (const row of rows) {
        if (isAnchorRowForSectionCMB(sectionId, row)) {
          const nextRow = row.slice();
          if (pendingPrefix && shouldAttachPendingPrefixCMB(sectionId, pendingPrefix)) {
            appendContinuationRowCellsCMB(nextRow, pendingPrefix);
          }
          pendingPrefix = null;
          merged.push(nextRow);
          continue;
        }

        if (merged.length) {
          appendContinuationRowCellsCMB(merged[merged.length - 1], row);
          continue;
        }

        if (!pendingPrefix) pendingPrefix = row.slice();
        else appendContinuationRowCellsCMB(pendingPrefix, row);
      }

      return merged;
    }

    function splitDateRangeCMB(val) {
      if (!val) return { start: "", end: "" };
      const t = String(val).trim().replace(/\s+/g, "");
      if (t === "/" || t === "／") return { start: "/", end: "/" };
      const m = t.match(/^(\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})[^\d]+(\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})$/);
      if (!m) return { start: t, end: "" };
      return { start: m[1], end: m[2] };
    }

    function matchAllCMB(text, regex) {
      if (!text) return [];
      const matches = String(text).match(regex);
      return Array.isArray(matches) ? matches.filter(Boolean) : [];
    }

    function extractCompanyNamesCMB(text) {
      return matchAllCMB(text, /[\u4e00-\u9fa5A-Za-z（）()·]+?(?:股份有限公司|有限责任公司|有限公司|公司)/g);
    }

    function normalizeDateTokenCMB(value) {
      const text = String(value || "").trim().replace(/无/g, "");
      if (/^\d{8}$/.test(text)) {
        return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)}`;
      }
      return text;
    }

    function splitCombinedRowsS3CMB(rows) {
      const out = [];
      for (const row of rows || []) {
        let accounts = matchAllCMB(row[1], /\d{10,}/g);
        const dates = matchAllCMB(`${row[2] || ""} ${row[3] || ""}`, /\d{4}[-/]\d{2}[-/]\d{2}|\d{8}/g).map(normalizeDateTokenCMB);
        const currencies = matchAllCMB(row[2], /人民币|美元|欧元|港币|日元|英镑|澳元|加元|瑞士法郎|新加坡元|新西兰元/g);
        const names = extractCompanyNamesCMB(row[0]);
        const count = Math.max(accounts.length, dates.length, currencies.length, names.length);
        const digitsOnly = String(row[1] || "").replace(/\D+/g, "");
        if (accounts.length === 1 && count > 1 && digitsOnly.length % count === 0) {
          const chunkLen = digitsOnly.length / count;
          if (chunkLen >= 10 && chunkLen <= 24) {
            accounts = [];
            for (let i = 0; i < count; i++) {
              accounts.push(digitsOnly.slice(i * chunkLen, (i + 1) * chunkLen));
            }
          }
        }
        if (count <= 1) {
          out.push(row.map((cell) => String(cell || "").trim()));
          continue;
        }

        for (let i = 0; i < count; i++) {
          out.push([
            names[i] || names[0] || String(row[0] || "").trim(),
            accounts[i] || "",
            currencies[i] || currencies[0] || String(row[2] || "").trim(),
            dates[i] || ""
          ]);
        }
      }
      return out;
    }

    function cleanAmountCellCMB(value) {
      return String(value || "").trim().replace(/^(人民币|美元|欧元|港币|日元|英镑|澳元|加元|瑞士法郎|新加坡元|新西兰元)+/, "");
    }

    function cleanS11RateAndDateCMB(rate, date) {
      let rateText = String(rate || "").trim();
      let dateText = normalizeDateTokenCMB(date);
      if ((!rateText || !dateText || !/\d{4}[-/]\d{2}[-/]\d{2}/.test(dateText)) && /^\d+\.\d+\d{8}$/.test(String(date || "").trim())) {
        const raw = String(date).trim();
        rateText = raw.slice(0, raw.length - 8);
        dateText = normalizeDateTokenCMB(raw.slice(-8));
      }
      if ((!dateText || !/\d{4}[-/]\d{2}[-/]\d{2}/.test(dateText)) && /\d{8}$/.test(rateText)) {
        dateText = normalizeDateTokenCMB(rateText.slice(-8));
        rateText = rateText.slice(0, -8);
      }
      return {
        rate: formatRateCMB(rateText),
        date: dateText
      };
    }

    function formatRateCMB(val) {
      const raw = (val ?? "").toString().trim();
      if (!raw) return "";
      if (/%|％/.test(raw)) return raw;
      if (/^-?[\d.]+$/.test(raw)) return `${raw}%`;
      return raw;
    }

    function adjustS1TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      const outCols = [
        "账户名称",
        "银行账号",
        "币种",
        "利率",
        "账户类型",
        "账户余额",
        "是否属于资金归集（资金池或其他资金管理）账户",
        "起始日期",
        "终止日期",
        "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）",
        "备注"
      ];
      const rows = [];
      for (const row of srcRows) {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        let rateText = pickFirstNonEmptyByKeysCMB(obj, ["利率", "利率(%)"]);
        let accountType = pickFirstNonEmptyByKeysCMB(obj, ["账户类型"]);
        let balance = pickFirstNonEmptyByKeysCMB(obj, ["账户余额"]);

        if ((!balance || /^\s*$/.test(balance)) && /^-?[\d,]+(?:\.\d+)?$/.test(accountType || "")) {
          balance = accountType;
          accountType = "";
        }

        const rateMatch = String(rateText || "").trim().match(/^(协议利率|基准利率|LPR利率|固定利率|浮动利率|[\d.]+%?)(.*)$/);
        if (rateMatch) {
          rateText = (rateMatch[1] || "").trim();
          const extraType = (rateMatch[2] || "").trim();
          if (extraType) {
            accountType = `${extraType}${accountType || ""}`.trim();
          }
        }

        let startDate = pickFirstNonEmptyByKeysCMB(obj, ["起始日期", "账户起始日期"]);
        let endDate = pickFirstNonEmptyByKeysCMB(obj, ["终止日期"]);
        if (!startDate || !endDate) {
          const range = pickFirstNonEmptyByKeysCMB(obj, ["起止日期"]);
          if (range) {
            const sp = splitDateRangeCMB(range);
            if (!startDate) startDate = sp.start;
            if (!endDate) endDate = sp.end;
          }
        }
        rows.push([
          pickFirstNonEmptyByKeysCMB(obj, ["账户名称"]),
          pickFirstNonEmptyByKeysCMB(obj, ["银行账号"]),
          pickFirstNonEmptyByKeysCMB(obj, ["币种"]),
          formatRateCMB(rateText),
          accountType,
          balance,
          pickFirstNonEmptyByKeysCMB(obj, ["是否属于资金归集（资金池或其他资金管理）账户", "是否属于资金归集账户"]),
          startDate,
          endDate,
          pickFirstNonEmptyByKeysCMB(obj, ["是否存在冻结、担保或其他使用限制（如是，请注明相关情形）", "是否存在冻结、担保或其他使用限制"]),
          pickFirstNonEmptyByKeysCMB(obj, ["备注"])
        ]);
      }
      table.columns = outCols;
      table.rows = rows;
    }

    function adjustS2TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      table.columns = [
        "借款人名称",
        "借款账号",
        "币种",
        "余额",
        "借款日期",
        "到期日期",
        "利率",
        "抵（质）押品/担保人",
        "备注"
      ];
      table.rows = srcRows.map((row) => {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        return [
          pickFirstNonEmptyByKeysCMB(obj, ["借款人名称"]),
          pickFirstNonEmptyByKeysCMB(obj, ["借款账号"]),
          pickFirstNonEmptyByKeysCMB(obj, ["币种"]),
          pickFirstNonEmptyByKeysCMB(obj, ["余额"]),
          pickFirstNonEmptyByKeysCMB(obj, ["借款日期"]),
          pickFirstNonEmptyByKeysCMB(obj, ["到期日期"]),
          formatRateCMB(pickFirstNonEmptyByKeysCMB(obj, ["利率", "利率(%)"])),
          pickFirstNonEmptyByKeysCMB(obj, ["抵（质）押品/担保人", "抵(质)押品/担保人"]),
          pickFirstNonEmptyByKeysCMB(obj, ["备注"])
        ];
      });
    }

    function adjustS3TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      table.columns = ["账户名称", "银行账号", "币种", "注销账户日"];
      table.rows = splitCombinedRowsS3CMB(srcRows.map((row) => {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        return [
          pickFirstNonEmptyByKeysCMB(obj, ["账户名称"]),
          pickFirstNonEmptyByKeysCMB(obj, ["银行账号"]),
          pickFirstNonEmptyByKeysCMB(obj, ["币种"]),
          normalizeDateTokenCMB(pickFirstNonEmptyByKeysCMB(obj, ["注销账户日"]))
        ];
      }));
    }

    function extractLoanDatesCMB(obj) {
      let startDate = pickFirstNonEmptyByKeysCMB(obj, ["贷款开始日期"]);
      let endDate = pickFirstNonEmptyByKeysCMB(obj, ["贷款截止日期"]);
      if (!startDate || !endDate) {
        const range = pickFirstNonEmptyByKeysCMB(obj, ["贷款起止日期"]);
        if (range) {
          const sp = splitDateRangeCMB(range);
          if (!startDate) startDate = sp.start;
          if (!endDate) endDate = sp.end;
        }
      }
      return { startDate, endDate };
    }

    function adjustS4TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      table.columns = [
        "账户名称",
        "银行结算账号/借据编号/贷款账号",
        "资金借入方",
        "币种",
        "利率",
        "余额",
        "贷款开始日期",
        "贷款截止日期",
        "备注"
      ];
      table.rows = srcRows.map((row) => {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        const loanDates = extractLoanDatesCMB(obj);
        return [
          pickFirstNonEmptyByKeysCMB(obj, ["账户名称"]),
          pickFirstNonEmptyByKeysCMB(obj, ["银行结算账号/借据编号/贷款账号", "银行结算账号", "借据编号", "贷款账号"]),
          pickFirstNonEmptyByKeysCMB(obj, ["资金借入方"]),
          pickFirstNonEmptyByKeysCMB(obj, ["币种"]),
          formatRateCMB(pickFirstNonEmptyByKeysCMB(obj, ["利率", "利率(%)"])),
          pickFirstNonEmptyByKeysCMB(obj, ["余额"]),
          loanDates.startDate,
          loanDates.endDate,
          pickFirstNonEmptyByKeysCMB(obj, ["备注"])
        ];
      });
    }

    function adjustS5TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      table.columns = [
        "账户名称",
        "银行结算账号/借据编号/贷款账号",
        "资金借出方",
        "币种",
        "利率",
        "余额",
        "贷款开始日期",
        "贷款截止日期",
        "备注"
      ];
      table.rows = srcRows.map((row) => {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        const loanDates = extractLoanDatesCMB(obj);
        return [
          pickFirstNonEmptyByKeysCMB(obj, ["账户名称"]),
          pickFirstNonEmptyByKeysCMB(obj, ["银行结算账号/借据编号/贷款账号", "银行结算账号", "借据编号", "贷款账号"]),
          pickFirstNonEmptyByKeysCMB(obj, ["资金借出方"]),
          pickFirstNonEmptyByKeysCMB(obj, ["币种"]),
          formatRateCMB(pickFirstNonEmptyByKeysCMB(obj, ["利率", "利率(%)"])),
          pickFirstNonEmptyByKeysCMB(obj, ["余额"]),
          loanDates.startDate,
          loanDates.endDate,
          pickFirstNonEmptyByKeysCMB(obj, ["备注"])
        ];
      });
    }

    function adjustS61TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      table.columns = ["被担保人", "担保方式", "币种", "担保余额", "担保到期日", "担保合同编号", "备注"];
      table.rows = srcRows.map((row) => {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        return [
          pickFirstNonEmptyByKeysCMB(obj, ["被担保人"]),
          pickFirstNonEmptyByKeysCMB(obj, ["担保方式"]),
          pickFirstNonEmptyByKeysCMB(obj, ["币种"]),
          pickFirstNonEmptyByKeysCMB(obj, ["担保余额"]),
          pickFirstNonEmptyByKeysCMB(obj, ["担保到期日"]),
          pickFirstNonEmptyByKeysCMB(obj, ["担保合同编号"]),
          pickFirstNonEmptyByKeysCMB(obj, ["备注"])
        ];
      });
    }

    function adjustS62TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      table.columns = ["被担保人", "担保方式", "币种", "担保金额", "担保到期日", "担保合同编号", "备注"];
      table.rows = srcRows.map((row) => {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        return [
          pickFirstNonEmptyByKeysCMB(obj, ["被担保人"]),
          pickFirstNonEmptyByKeysCMB(obj, ["担保方式"]),
          pickFirstNonEmptyByKeysCMB(obj, ["币种"]),
          pickFirstNonEmptyByKeysCMB(obj, ["担保金额"]),
          pickFirstNonEmptyByKeysCMB(obj, ["担保到期日"]),
          pickFirstNonEmptyByKeysCMB(obj, ["担保合同编号"]),
          pickFirstNonEmptyByKeysCMB(obj, ["备注"])
        ];
      });
    }

    function adjustS7TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      table.columns = ["银行承兑汇票号码", "结算账户账号", "币种", "票面金额", "出票日", "到期日", "抵（质）押品"];
      table.rows = srcRows.map((row) => {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        return [
          pickFirstNonEmptyByKeysCMB(obj, ["银行承兑汇票号码"]),
          pickFirstNonEmptyByKeysCMB(obj, ["结算账户账号"]),
          pickFirstNonEmptyByKeysCMB(obj, ["币种"]),
          cleanAmountCellCMB(pickFirstNonEmptyByKeysCMB(obj, ["票面金额"])),
          normalizeDateTokenCMB(pickFirstNonEmptyByKeysCMB(obj, ["出票日"])),
          normalizeDateTokenCMB(pickFirstNonEmptyByKeysCMB(obj, ["到期日"])),
          pickFirstNonEmptyByKeysCMB(obj, ["抵（质）押品", "抵（质）押品/担保人", "抵(质)押品", "抵(质)押品/担保人"])
        ];
      });
    }

    function adjustS8TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      table.columns = ["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日", "贴现日", "贴现率", "贴现净额"];
      table.rows = srcRows.map((row) => {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        return [
          pickFirstNonEmptyByKeysCMB(obj, ["商业汇票号码"]),
          pickFirstNonEmptyByKeysCMB(obj, ["承兑人名称"]),
          pickFirstNonEmptyByKeysCMB(obj, ["币种"]),
          pickFirstNonEmptyByKeysCMB(obj, ["票面金额"]),
          pickFirstNonEmptyByKeysCMB(obj, ["出票日"]),
          pickFirstNonEmptyByKeysCMB(obj, ["到期日"]),
          pickFirstNonEmptyByKeysCMB(obj, ["贴现日"]),
          formatRateCMB(pickFirstNonEmptyByKeysCMB(obj, ["贴现率"])),
          pickFirstNonEmptyByKeysCMB(obj, ["贴现净额"])
        ];
      });
    }

    function adjustS9TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      table.columns = ["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日"];
      table.rows = srcRows.map((row) => {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        return [
          pickFirstNonEmptyByKeysCMB(obj, ["商业汇票号码"]),
          pickFirstNonEmptyByKeysCMB(obj, ["承兑人名称"]),
          pickFirstNonEmptyByKeysCMB(obj, ["币种"]),
          pickFirstNonEmptyByKeysCMB(obj, ["票面金额"]),
          pickFirstNonEmptyByKeysCMB(obj, ["出票日"]),
          pickFirstNonEmptyByKeysCMB(obj, ["到期日"])
        ];
      });
    }

    function adjustS10TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      table.columns = ["信用证号码", "受益人", "币种", "信用证金额", "到期日", "未使用金额"];
      table.rows = srcRows.map((row) => {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        return [
          pickFirstNonEmptyByKeysCMB(obj, ["信用证号码"]),
          pickFirstNonEmptyByKeysCMB(obj, ["受益人"]),
          pickFirstNonEmptyByKeysCMB(obj, ["币种"]),
          cleanAmountCellCMB(pickFirstNonEmptyByKeysCMB(obj, ["信用证金额"])),
          normalizeDateTokenCMB(pickFirstNonEmptyByKeysCMB(obj, ["到期日"])),
          cleanAmountCellCMB(pickFirstNonEmptyByKeysCMB(obj, ["未使用金额"]))
        ];
      });
    }

    function adjustS11TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      table.columns = ["类别", "合约号码", "贵行卖出币种", "贵行买入币种", "未履行的合约买卖金额", "汇率", "交收日期"];
      table.rows = srcRows.map((row) => {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        let contractNo = pickFirstNonEmptyByKeysCMB(obj, ["合约号码"]);
        let sellCurrency = pickFirstNonEmptyByKeysCMB(obj, ["贵行卖出币种"]);
        let buyCurrency = pickFirstNonEmptyByKeysCMB(obj, ["贵行买入币种"]);
        const mergedContractCell = sellCurrency || contractNo;
        const mergedMatch = (mergedContractCell || "").replace(/\s+/g, "").match(/^([A-Za-z0-9\-]+?)([A-Z]{3})([A-Z]{3})$/);
        if (mergedMatch) {
          if (!contractNo) contractNo = mergedMatch[1];
          if (!sellCurrency || sellCurrency === mergedContractCell) sellCurrency = mergedMatch[2];
          if (!buyCurrency) buyCurrency = mergedMatch[3];
        }
        const rateAndDate = cleanS11RateAndDateCMB(
          pickFirstNonEmptyByKeysCMB(obj, ["汇率", "汇率(%)"]),
          pickFirstNonEmptyByKeysCMB(obj, ["交收日期"])
        );
        return [
          pickFirstNonEmptyByKeysCMB(obj, ["类别"]),
          contractNo,
          sellCurrency,
          buyCurrency,
          cleanAmountCellCMB(pickFirstNonEmptyByKeysCMB(obj, ["未履行的合约买卖金额"])),
          rateAndDate.rate,
          rateAndDate.date
        ];
      });
    }

    function adjustS12TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      table.columns = ["证券或其他产权文件名称", "证券代码或产权文件编号", "数量", "币种", "金额"];
      table.rows = srcRows.map((row) => {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        return [
          pickFirstNonEmptyByKeysCMB(obj, ["证券或其他产权文件名称"]),
          pickFirstNonEmptyByKeysCMB(obj, ["证券代码或产权文件编号"]),
          pickFirstNonEmptyByKeysCMB(obj, ["数量"]),
          pickFirstNonEmptyByKeysCMB(obj, ["币种"]),
          pickFirstNonEmptyByKeysCMB(obj, ["金额"])
        ];
      });
    }

    function adjustS13TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      table.columns = ["产品名称", "产品类型（封闭式/开放式）", "币种", "持有份额", "产品净值", "购买日", "到期日", "是否被用于担保或存在其他使用限制"];
      table.rows = srcRows.map((row) => {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        return [
          pickFirstNonEmptyByKeysCMB(obj, ["产品名称"]),
          pickFirstNonEmptyByKeysCMB(obj, ["产品类型（封闭式/开放式）", "产品类型"]),
          pickFirstNonEmptyByKeysCMB(obj, ["币种"]),
          pickFirstNonEmptyByKeysCMB(obj, ["持有份额"]),
          pickFirstNonEmptyByKeysCMB(obj, ["产品净值"]),
          pickFirstNonEmptyByKeysCMB(obj, ["购买日"]),
          pickFirstNonEmptyByKeysCMB(obj, ["到期日"]),
          pickFirstNonEmptyByKeysCMB(obj, ["是否被用于担保或存在其他使用限制"])
        ];
      });
    }

    function adjustS15TableCMB(table) {
      const srcCols = table.columns || [];
      const srcRows = table.rows || [];
      if (!srcRows.length) return;
      table.columns = [
        "资金提供机构名称(即拨入资金的具体机构)",
        "资金提供机构账号",
        "资金使用机构名称(即向该具体机构拨出资金)",
        "资金使用机构账号",
        "币种",
        "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)",
        "备注"
      ];
      table.rows = srcRows.map((row) => {
        const obj = buildRowObjectFromTableCMB(srcCols, row);
        return [
          pickFirstNonEmptyByKeysCMB(obj, ["资金提供机构名称(即拨入资金的具体机构)", "资金提供机构名称"]),
          pickFirstNonEmptyByKeysCMB(obj, ["资金提供机构账号"]),
          pickFirstNonEmptyByKeysCMB(obj, ["资金使用机构名称(即向该具体机构拨出资金)", "资金使用机构名称"]),
          pickFirstNonEmptyByKeysCMB(obj, ["资金使用机构账号"]),
          pickFirstNonEmptyByKeysCMB(obj, ["币种"]),
          pickFirstNonEmptyByKeysCMB(obj, ["截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)", "截止询证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)", "截至函证基准日拨入或拨出资金余额", "截止询证基准日拨入或拨出资金余额"]),
          pickFirstNonEmptyByKeysCMB(obj, ["备注"])
        ];
      });
    }

    function adjustTableColumnsForSectionLegacyCMB(sectionId, table, options = {}) {
      if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return;
      if (!table.rows.length) return;
      let handled = true;
      if (sectionId === "s1") adjustS1TableCMB(table);
      else if (sectionId === "s2") adjustS2TableCMB(table);
      else if (sectionId === "s3") adjustS3TableCMB(table);
      else if (sectionId === "s4") adjustS4TableCMB(table);
      else if (sectionId === "s5") adjustS5TableCMB(table);
      else if (sectionId === "s6_1") adjustS61TableCMB(table);
      else if (sectionId === "s6_2") adjustS62TableCMB(table);
      else if (sectionId === "s7") adjustS7TableCMB(table);
      else if (sectionId === "s8") adjustS8TableCMB(table);
      else if (sectionId === "s9") adjustS9TableCMB(table);
      else if (sectionId === "s10") adjustS10TableCMB(table);
      else if (sectionId === "s11") adjustS11TableCMB(table);
      else if (sectionId === "s12") adjustS12TableCMB(table);
      else if (sectionId === "s13") adjustS13TableCMB(table);
      else if (sectionId === "s15") adjustS15TableCMB(table);
      else handled = false;

      if (handled) {
        if (!options.skipContinuationMerge) {
          table.rows = mergeContinuationRowsCMB(sectionId, table.rows);
        }
        if (!options.skipFinalCleanup) {
          cleanupFinalRowsCMB(table);
        }
      }
    }

// ===== 开发源码/银行规则/中国工商银行/规则包.js =====
(function registerIcbcBankRule() {
  registerBankRule({
    id: "ICBC",
    name: "中国工商银行",
    detectPriority: 18,
    lineFilterMode: "footer-only",
    lineFilterCoordinate: "viewport-top",
    footerCutoffYPt: 60,
    emptyLabel: "整行无",
    detectorPhrases: [
      "工行回函编号：",
      "工行手机银行、",
      "中国工商银行"
    ],
    sectionOrder: [
      "s1","s2","s3","s4","s5","s6_1","s6_2","s7","s8","s9","s10","s11","s12","s13","s14","s15"
    ],
    sectionDefs: [
      { id: "s1", label: "1、银行存款", re: /^1[,.]?银行存款/ },
      { id: "s2", label: "2、银行借款", re: /^2[,.]?银行借款/ },
      { id: "s3", label: "3、自…起至…期间内注销的银行存款账户", re: /^3[,.]?自\d{4}年\d{1,2}月\d{1,2}日起至\d{4}年\d{1,2}月\d{1,2}日期间内注销的银行存款账户/ },
      { id: "s4", label: "4、本公司作为委托人的委托贷款", re: /^4[,.]?本公司作为委托人的委托贷款/ },
      { id: "s5", label: "5、本公司作为借款人的委托贷款", re: /^5[,.]?本公司作为借款人的委托贷款/ },
      {
        id: "s6_1",
        label: "6、担保（1）本公司为其他单位提供的、以贵行为担保受益人的担保",
        re: /^6[,.]?担保\(1\).*本公司为其他单位提供的.*以贵行为担保受益人的担保/
      },
      {
        id: "s6_2",
        label: "6、担保（2）贵行向本公司提供的担保（如保函业务、备用信用证业务等）",
        re: /^(?:6[,.]?担保.*)?\(2\).*贵行向本公司提供的担保\(如保函业务,备用信用证业务等\)/
      },
      { id: "s7", label: "7、本公司为出票人且由贵行承兑而尚未支付的银行承兑汇票", re: /^7[,.]?本公司为出票人且由贵行承兑而尚未支付的银行承兑汇票/ },
      { id: "s8", label: "8、本公司向贵行已贴现而尚未到期的商业汇票", re: /^8[,.]?本公司向贵行已贴现而尚未到期的商业汇票/ },
      { id: "s9", label: "9、本公司为持票人且由贵行托收的商业汇票", re: /^9[,.]?本公司为持票人且由贵行托收的商业汇票/ },
      { id: "s10", label: "10、本公司为申请人，由贵行开具的、未履行完毕的不可撤销信用证", re: /^10[,.]?本公司为申请人,由贵行开具的,未履行完毕的不可撤销信用证/ },
      { id: "s11", label: "11、本公司与贵行之间未履行完毕的外汇买卖合约", re: /^11[,.]?本公司与贵行之间未履行完毕的外汇买卖合约/ },
      { id: "s12", label: "12、本公司存放于贵行托管的证券或其他产权文件", re: /^12[,.]?本公司存放于贵行托管的证券或其他产权文件/ },
      { id: "s13", label: "13、本公司购买的由贵行发行的未到期银行理财产品", re: /^13[,.]?本公司购买的由贵行发行的未到期银行理财产品/ },
      { id: "s14", label: "14、其他", re: /^14[,.]?其他/ },
      { id: "s15", label: "附表：资金归集（资金池或其他资金管理）账户具体信息", re: /^(?:15[,.]?附表|附表:?)资金归集\(资金池或其他资金管理\)账户具体信息/ }
    ],
    matchesFirstPage(raw, rawNorm) {
      return this.detectorPhrases.some((phrase) =>
        raw.includes(phrase) || rawNorm.includes(normalizeText(phrase))
      );
    },
    findSectionStarts() {
      const starts = [];

      for (const def of this.sectionDefs) {
        if (def.id === "s6_2" || def.id === "s15") continue;
        const maxJoin = def.id === "s6_1" ? 40 : 28;
        const hit = findByConcatRegex(flatLines, def.re, maxJoin, 0);
        if (!hit) continue;
        starts.push({ id: def.id, ...hit });
        syncSectionAnchor(def.id, hit);
      }

      const def62 = this.sectionDefs.find((def) => def.id === "s6_2");
      if (def62) {
        const s61 = sections.get("s6_1");
        const from = Math.max(0, s61?.matchEndIndex ?? s61?.startIndex ?? 0);
        const hit62 = findByConcatRegex(flatLines, def62.re, 80, from);
        if (hit62) {
          starts.push({ id: "s6_2", ...hit62 });
          syncSectionAnchor("s6_2", hit62);
        }
      }

      const hit15 = findS15FuzzyICBC(flatLines);
      if (hit15) {
        starts.push({ id: "s15", ...hit15 });
        syncSectionAnchor("s15", hit15);
      }

      return starts;
    },
    shouldHideSection(section, contentStartIndex) {
      return detectNoItemSectionICBC(section, contentStartIndex);
    },
    finalizeVisibility() {
      const s15 = sections.get("s15");
      if (s15 && !s15.found && !s15.hidden) {
        s15.hidden = true;
        return 1;
      }
      return 0;
    },
    parseSectionToTable(sectionId) {
      return parseSectionToTableICBC(sectionId);
    },
    adjustTableColumns(sectionId, table) {
      if (typeof adjustTableColumnsForSectionLegacyCMB === "function") {
        adjustTableColumnsForSectionLegacyCMB(sectionId, table, {
          skipContinuationMerge: true
        });
      }
      if (sectionId === "s8") {
        repairS8VerticalCurrencyICBC(table);
      }
      if (sectionId === "s15") {
        normalizeS15PhysicalColumnsICBC(table);
      }
      cleanupTrailingFlagSuffixICBC(sectionId, table);
    },
    templateColumnAliases: {
      s1: {
        "是否属于资金归集（资金池或其他资金管理）账户": ["是否属于资金归集账户"],
        "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）": ["是否存在冻结、担保或其他使用限制"]
      },
      s7: {
        "结算账户账号": ["结算账号", "银行账号"],
        "抵（质）押品": ["抵（质）押品/担保人", "抵(质)押品/担保人"]
      },
      s12: {
        "证券或其他产权文件名称": ["有价证券或其他产权文件名称"]
      },
      s13: {
        "产品类型(封闭式/开放式)": ["产品类型（封闭式/开放式）", "产品类型"]
      },
      s15: {
        "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)": [
          "截止询证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)",
          "截至函证基准日拨入或拨出资金余额",
          "截止询证基准日拨入或拨出资金余额"
        ]
      }
    },
    buildFilterSummary(stats) {
      return `页眉过滤${stats.header}，页脚过滤${stats.footer}，保留${stats.kept}/${stats.total}`;
    }
  });
})();

// ========= ICBC 专用实现 =========

const ICBC_END_MARKERS = [
  {
    start: normalizeText("注:"),
    required: [
      normalizeText("根据《中华人民共和国电子签名法》"),
      normalizeText("可靠的电子签名与手写签名或者盖章具有同等的法律效力"),
      normalizeText("函证各相关方在数字函证平台中使用符合《电子签名法》相关规定的数据电文和电子签名具有法律效力")
    ],
    lookahead: 80
  }
];

const ICBC_INLINE_NOTE_RE = /^注[:：]/;

function findEndMarkerIndexICBC(start, end) {
  const safeStart = Math.max(0, start ?? 0);
  const safeEnd = Math.min(end ?? flatLines.length, flatLines.length);
  for (let i = safeStart; i < safeEnd; i++) {
    const lnNorm = flatLines[i]?.norm || "";
    if (!lnNorm) continue;
    for (const marker of ICBC_END_MARKERS) {
      if (!lnNorm.includes(marker.start)) continue;
      let acc = "";
      const lookahead = Math.max(1, marker.lookahead || 1);
      for (let j = i; j < Math.min(safeEnd, i + lookahead); j++) {
        acc += flatLines[j]?.norm || "";
        if ((marker.required || []).every((token) => acc.includes(token))) {
          return i;
        }
      }
    }
  }
  return null;
}

function findInlineNoteIndexICBC(start, end) {
  const safeStart = Math.max(0, start ?? 0);
  const safeEnd = Math.min(end ?? flatLines.length, flatLines.length);
  for (let i = safeStart; i < safeEnd; i++) {
    const line = flatLines[i];
    const norm = line?.norm || "";
    if (!norm || !ICBC_INLINE_NOTE_RE.test(norm)) continue;
    return i;
  }
  return null;
}

function resolveSectionEndIndexICBC(section) {
  const rawEnd = Math.min(section?.endIndex ?? flatLines.length, flatLines.length);
  if (!section?.found) return rawEnd;
  const contentStart = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
  const markerIndex = findEndMarkerIndexICBC(contentStart, rawEnd);
  const endByMarker = markerIndex != null ? markerIndex : rawEnd;
  const noteIndex = findInlineNoteIndexICBC(contentStart, endByMarker);
  return noteIndex != null ? noteIndex : endByMarker;
}

function findS15FuzzyICBC(flat) {
  const tokens = ["附表", "资金归集", "账户具体信息"];
  const windowSize = 80;
  for (let i = 0; i < flat.length; i++) {
    const norm = flat[i]?.norm || "";
    if (!(norm.includes("附表") || /^15[,.]?/.test(norm))) continue;
    let acc = "";
    for (let j = i; j < Math.min(flat.length, i + windowSize); j++) {
      acc += flat[j]?.norm || "";
      if (tokens.every((token) => acc.includes(token))) {
        return { index: i, page: flat[i].page, y: flat[i].y, matchEndIndex: j + 1 };
      }
    }
  }
  return null;
}

function collectMeaningfulSectionLinesICBC(section, contentStartIdx) {
  const start = Math.max(0, contentStartIdx ?? section?.matchEndIndex ?? section?.startIndex ?? 0);
  const end = resolveSectionEndIndexICBC(section);
  const lines = [];
  for (let i = start; i < end; i++) {
    const ln = flatLines[i];
    if (!ln?.norm) continue;
    if (isNoiseLineICBC(ln) || isDashLineNorm(ln.norm)) continue;
    lines.push(ln);
  }
  return lines;
}

function isOnlyWuDataLineICBC(norm) {
  const cleaned = normalizeText(norm || "")
    .replace(/[()]/g, "")
    .replace(/[\/\\|]/g, "")
    .replace(/[,\.\-。；;：:]/g, "")
    .replace(/\d+/g, "");
  return cleaned.length > 0 && /^无+$/.test(cleaned);
}

function isOnlySlashOrBlankICBC(norm) {
  const cleaned = normalizeText(norm || "")
    .replace(/[\/\\|]/g, "")
    .replace(/[,\.\-。；;：:]/g, "")
    .replace(/无/g, "");
  return cleaned === "";
}

function isNoItemTextICBC(value) {
  return isOnlyWuDataLineICBC(value) || isOnlySlashOrBlankICBC(value);
}

function normalizeNoItemCellICBC(value) {
  return normalizeText(value || "")
    .replace(/[()]/g, "")
    .replace(/null\/null/g, "无")
    .replace(/该段时间内未找到销户记录/g, "无")
    .trim();
}

function isNoItemCellICBC(value) {
  const norm = normalizeNoItemCellICBC(value);
  return !norm || /^无+$/.test(norm) || /^无[A-Z0-9]{8,}$/i.test(norm) || /^无\d{8,}$/.test(norm) || norm === "--" || norm === "不适用";
}

function isIdentifierLikeICBC(value) {
  const text = String(value ?? "").trim();
  return /^[A-Z0-9\-]{8,}$/i.test(text) || /^\d{8,}$/.test(text);
}

function hasHeaderSignalsICBC(norm) {
  const n = normalizeText(norm || "");
  const keys = [
    "账户名称","银行账号","借款账号","借款日期","到期日期","利率","账户余额",
    "币种","担保余额","担保金额","担保到期日","担保合同编号","票面金额","出票日",
    "贴现日","贴现率","信用证金额","未使用金额","证券代码","产品名称","产品类型",
    "持有份额","产品净值","序号","资金提供机构","资金使用机构","备注","注销账户日"
  ];
  return keys.some((key) => n.includes(normalizeText(key)));
}

function isNoiseLineICBC(line) {
  const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
  if (!norm) return true;
  if (isNoiseNorm(norm)) return true;
  if (/^(工行回函编号|工行手机银行|融e联\"扫一扫\"|融e联“扫一扫”|可验证询证函内容|文档唯一号):?/.test(norm)) return true;
  if (/^文档唯一号.*第\d+页,共\d+页$/.test(norm)) return true;
  if (/^\d\.本询证函所列示的1-14项及附表/.test(norm)) return true;
  if (/^[A-Z0-9]{8}$/.test(norm)) return true;
  return false;
}

function isSectionTitleLineICBC(line) {
  const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
  if (!norm) return false;
  return getStrategy().sectionDefs.some((def) => def?.re && def.re.test(norm));
}

function detectNoItemSectionICBC(section, contentStartIdx) {
  if (!section) return false;
  const start = Math.max(0, contentStartIdx ?? section?.matchEndIndex ?? section?.startIndex ?? 0);
  const lines = collectMeaningfulSectionLinesICBC(section, start);
  if (!lines.length) return true;

  if (section.id === "s14") {
    const content = lines
      .map((ln) => (ln.text || "").trim())
      .filter(Boolean)
      .join("");
    return !content || isNoItemTextICBC(content);
  }

  const dataLikeTexts = [];
  for (const line of lines) {
    const norm = line?.norm || "";
    if (!norm) continue;
    if (hasHeaderSignalsICBC(norm)) continue;
    if (isSectionTitleLineICBC(norm)) continue;
    dataLikeTexts.push(norm);
  }
  if (!dataLikeTexts.length) {
    const hasOnlyHeaderLikeLines = lines.every((line) => {
      const norm = line?.norm || "";
      return !!norm && (hasHeaderSignalsICBC(norm) || isSectionTitleLineICBC(norm));
    });
    if (hasOnlyHeaderLikeLines) return true;
    if (!shouldRunVisibilityGridCheckICBC(section, start)) {
      return false;
    }
    const prefetched = preparseVisibilityTableICBC(section, start);
    if (!prefetched?.table) {
      return prefetched?.error === "ONLY_WU";
    }
    return shouldHideParsedTableICBC(section.id, prefetched.table);
  }
  if (dataLikeTexts.every((norm) => isNoItemTextICBC(norm))) {
    return true;
  }
  if (!shouldRunVisibilityGridCheckICBC(section, start)) {
    return false;
  }
  const prefetched = preparseVisibilityTableICBC(section, start);
  if (!prefetched?.table) {
    return prefetched?.error === "ONLY_WU";
  }
  return shouldHideParsedTableICBC(section.id, prefetched.table);
}

function cloneTableICBC(table) {
  return {
    columns: Array.isArray(table?.columns) ? table.columns.slice() : [],
    rows: Array.isArray(table?.rows)
      ? table.rows.map((row) => Array.isArray(row) ? row.slice() : [])
      : []
  };
}

function cleanupTrailingFlagSuffixICBC(sectionId, table) {
  if (!table || !Array.isArray(table.rows) || !table.rows.length) return;
  const valueColumns = getNoItemValueColumnsICBC(sectionId);
  if (!valueColumns.length) return;
  for (const row of table.rows) {
    if (!Array.isArray(row)) continue;
    const yesNoCells = row
      .map((cell) => String(cell ?? "").trim())
      .filter((cell) => cell === "是" || cell === "否");
    if (!yesNoCells.length) continue;
    for (const colIndex of valueColumns) {
      const text = String(row[colIndex] ?? "").trim();
      if (!text) continue;
      const match = text.match(/^(.*?)(是|否)$/);
      if (!match) continue;
      if (!/[\d,.\-]$/.test(match[1])) continue;
      if (!yesNoCells.includes(match[2])) continue;
      row[colIndex] = match[1];
    }
  }
}

function getNoItemValueColumnsICBC(sectionId) {
  const columns = getExpectedGridColumnsICBC(sectionId) || [];
  const indices = [];
  for (let i = 0; i < columns.length; i++) {
    const norm = normalizeText(columns[i] || "");
    if (!norm) continue;
    if (/余额|金额|净额/.test(norm)) indices.push(i);
  }
  return indices;
}

function isPlaceholderCellICBC(value) {
  const text = String(value ?? "").trim();
  return !text || isNoItemCellICBC(text);
}

function matchesMeaninglessSectionRowICBC(sectionId, row) {
  if (!Array.isArray(row) || !row.length) return false;
  if (!isPlaceholderCellICBC(row[0])) return false;
  const valueColumns = getNoItemValueColumnsICBC(sectionId);
  if (!valueColumns.length) return false;
  return valueColumns.every((index) => isPlaceholderCellICBC(row[index]));
}

function isNoItemRowICBC(sectionId, row) {
  if (!Array.isArray(row)) return false;
  if (matchesMeaninglessSectionRowICBC(sectionId, row)) return true;
  const nonEmpty = row.map((cell) => String(cell ?? "").trim()).filter(Boolean);
  if (!nonEmpty.length) return false;

  let meaningfulCount = 0;
  let identifierCount = 0;
  for (const value of nonEmpty) {
    if (isNoItemCellICBC(value)) continue;
    if (isIdentifierLikeICBC(value)) {
      identifierCount += 1;
      continue;
    }
    meaningfulCount += 1;
  }
  return meaningfulCount === 0 && identifierCount <= 1;
}

function filterMeaninglessRowsICBC(sectionId, table) {
  if (!table || !Array.isArray(table.rows) || !table.rows.length) return;
  const keptRows = table.rows.filter((row) => !isNoItemRowICBC(sectionId, row));
  if (keptRows.length > 0) {
    table.rows = keptRows;
  }
}

function shouldHideParsedTableICBC(sectionId, table) {
  if (!table || !Array.isArray(table.rows) || !table.rows.length) return false;
  if (sectionId === "s14") return false;
  const expectedColumns = getExpectedGridColumnsICBC(sectionId) || [];
  return table.rows.every((row) =>
    isNoItemRowICBC(sectionId, row) ||
    (expectedColumns.length > 0 && looksLikeExpectedGridHeader(row, expectedColumns))
  );
}

function normalizeParsedTableICBC(sectionId, result) {
  if (!result?.table) return result ? { ...result } : result;
  const table = cloneTableICBC(result.table);
  filterMeaninglessRowsICBC(sectionId, table);
  return { ...result, table };
}

function shouldRunVisibilityGridCheckICBC(section, contentStartIdx) {
  if (!section?.id || section.id === "s14" || section.id === "s6_1") return false;
  const end = resolveSectionEndIndexICBC(section);
  const start = Math.max(0, contentStartIdx ?? section?.matchEndIndex ?? section?.startIndex ?? 0);
  const lineSpan = Math.max(0, end - start);
  return lineSpan > 0 && lineSpan <= 120;
}

function buildGridParseResultICBC(sectionId, start, end) {
  const primaryResult = parseTableByHardConstraints(sectionId, {
    type: "grid-lines",
    startIndex: start,
    endIndex: end,
    tableSelectionMode: "page-tables",
    acceptLine(line) {
      return !!line?.norm && !isNoiseLineICBC(line) && !isDashLineNorm(line.norm) && !isSectionTitleLineICBC(line);
    },
    useTableFrame: true,
    enableLegacyLineFallback: false,
    expectedColumns: getGridStructureColumnsICBC(sectionId),
    mergePageBreakFragments: true,
    pageBreakAnchorColumns: getPageBreakAnchorColumnsICBC(sectionId),
    headerRows: 1,
    continuationHeaderRows: 0,
    bandPadding: 32,
    minHorizontalSpan: 16,
    minVerticalSpan: 10,
    minTableHeight: 18,
    minRowHeight: 10,
    colCapturePad: 0,
    mergeTolerance: 5,
    minBoundaryGap: 8
  });

  const fallbackResult = parseTableByHardConstraints(sectionId, {
    type: "grid-lines",
    startIndex: start,
    endIndex: end,
    acceptLine(line) {
      return !!line?.norm && !isNoiseLineICBC(line) && !isDashLineNorm(line.norm) && !isSectionTitleLineICBC(line);
    },
    useTableFrame: true,
    enableLegacyLineFallback: false,
    expectedColumns: getGridStructureColumnsICBC(sectionId),
    mergePageBreakFragments: true,
    pageBreakAnchorColumns: getPageBreakAnchorColumnsICBC(sectionId),
    headerRows: 1,
    continuationHeaderRows: 0,
    bandPadding: 32,
    minHorizontalSpan: 16,
    minVerticalSpan: 10,
    minTableHeight: 18,
    minRowHeight: 10,
    colCapturePad: 0,
    mergeTolerance: 5,
    minBoundaryGap: 8
  });

  return chooseBestParsedResultICBC(sectionId, [
    { ...primaryResult, label: "page-tables" },
    { ...fallbackResult, label: "grid-bands" }
  ]) || primaryResult;
}

function preparseVisibilityTableICBC(section, contentStartIdx) {
  if (!section) return null;
  if (section.__icbcVisibilityParse !== undefined) return section.__icbcVisibilityParse;
  const start = Math.max(0, contentStartIdx ?? section?.matchEndIndex ?? section?.startIndex ?? 0);
  const end = resolveSectionEndIndexICBC(section);
  if (end <= start) {
    section.__icbcVisibilityParse = { table: null, debug: "EMPTY_RANGE", error: "EMPTY_RANGE" };
    return section.__icbcVisibilityParse;
  }
  section.__icbcVisibilityParse = buildGridParseResultICBC(section.id, start, end);
  return section.__icbcVisibilityParse;
}

function chooseBestParsedResultICBC(sectionId, candidates) {
  const normalizedCandidates = [];
  const comparisons = [];
  for (const candidate of candidates || []) {
    if (!candidate) continue;
    const normalized = normalizeParsedTableICBC(sectionId, candidate);
    const label = candidate.label || "unknown";
    const rowCount = Array.isArray(normalized?.table?.rows) ? normalized.table.rows.length : 0;
    comparisons.push(`${label}:${rowCount || "NO_TABLE"}`);
    normalizedCandidates.push({ ...normalized, label, rowCount });
  }
  if (!normalizedCandidates.length) return null;
  const first = normalizedCandidates.find((item) => item.rowCount > 0) || normalizedCandidates[0];
  const debugParts = [];
  if (first.debug) debugParts.push(first.debug);
  if (comparisons.length > 1) debugParts.push(`ICBC_SELECT_GEOMETRY ${comparisons.join(" | ")} => ${first.label}`);
  return {
    table: first.table || null,
    debug: debugParts.join("\n"),
    error: first.error ?? null
  };
}

function getExpectedGridColumnsICBC(sectionId) {
  const mapping = {
    s1: ["账户名称", "银行账号", "币种", "利率", "账户类型", "账户余额", "是否属于资金归集（资金池或其他资金管理）账户", "起始日期", "终止日期", "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）", "备注"],
    s2: ["借款人名称", "借款账号", "币种", "余额", "借款日期", "到期日期", "利率", "抵（质）押品/担保人", "备注"],
    s3: ["账户名称", "银行账号", "币种", "注销账户日"],
    s4: ["账户名称", "银行结算账号/借据编号/贷款账号", "资金借入方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"],
    s5: ["账户名称", "银行结算账号/借据编号/贷款账号", "资金借出方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"],
    s6_1: ["被担保人", "担保方式", "币种", "担保余额", "担保到期日", "担保合同编号", "备注"],
    s6_2: ["被担保人", "担保方式", "币种", "担保金额", "担保到期日", "担保合同编号", "备注"],
    s7: ["银行承兑汇票号码", "结算账户账号", "币种", "票面金额", "出票日", "到期日", "抵（质）押品"],
    s8: ["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日", "贴现日", "贴现率", "贴现净额"],
    s9: ["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日"],
    s10: ["信用证号码", "受益人", "币种", "信用证金额", "到期日", "未使用金额"],
    s11: ["类别", "合约号码", "贵行卖出币种", "贵行买入币种", "未履行的合约买卖金额", "汇率", "交收日期"],
    s12: ["证券或其他产权文件名称", "证券代码或产权文件编号", "数量", "币种", "金额"],
    s13: ["产品名称", "产品类型(封闭式/开放式)", "币种", "持有份额", "产品净值", "购买日", "到期日", "是否被用于担保或存在其他使用限制"],
    s15: ["资金提供机构名称(即拨入资金的具体机构)", "资金提供机构账号", "资金使用机构名称(即向该具体机构拨出资金)", "资金使用机构账号", "币种", "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)", "备注"]
  };
  return mapping[sectionId] ? mapping[sectionId].slice() : null;
}

function getGridStructureColumnsICBC(sectionId) {
  const columns = getExpectedGridColumnsICBC(sectionId);
  if (!columns) return null;
  if (sectionId === "s15") {
    return ["序号", ...columns];
  }
  return columns;
}

function getPageBreakAnchorColumnsICBC(sectionId) {
  const columns = getGridStructureColumnsICBC(sectionId) || [];
  return columns.map((_, index) => index).filter((index) => index < columns.length - 1);
}

const ICBC_CURRENCY_VALUES = [
  "人民币", "美元", "欧元", "日元", "港币", "英镑", "澳元",
  "加元", "瑞士法郎", "新加坡元", "新西兰元"
];

const ICBC_CURRENCY_VALUES_BY_LENGTH = ICBC_CURRENCY_VALUES
  .slice()
  .sort((a, b) => b.length - a.length);

function joinUniqueS15PartsICBC(parts) {
  const out = [];
  for (const part of parts || []) {
    const text = String(part ?? "").trim();
    if (!text) continue;
    if (out.includes(text)) continue;
    out.push(text);
  }
  return out.join(" ").trim();
}

function extractS15UseAccountFieldsICBC(cells) {
  const text = joinUniqueS15PartsICBC(cells);
  if (!text) return null;

  const accountMatch = text.match(/[A-Z0-9-]{8,}/i);
  const account = accountMatch ? accountMatch[0] : "";
  const currency = ICBC_CURRENCY_VALUES_BY_LENGTH.find((item) => text.includes(item)) || "";
  let amount = "";

  if (currency) {
    const afterCurrency = text.slice(text.indexOf(currency) + currency.length);
    const amountMatch = afterCurrency.match(/[-+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/);
    amount = amountMatch ? amountMatch[0] : "";
  }

  return { account, currency, amount };
}

function normalizeS15PhysicalColumnsICBC(table) {
  if (!table || !Array.isArray(table.rows)) return;
  table.rows = table.rows.map((row) => {
    const out = Array.isArray(row) ? row.slice() : [];
    while (out.length < 7) out.push("");
    const fields = extractS15UseAccountFieldsICBC([out[3], out[4], out[5]]);
    if (!fields) return out;
    if (fields.account) out[3] = fields.account;
    if (fields.currency) out[4] = fields.currency;
    if (fields.amount) out[5] = fields.amount;
    return out;
  });
}

function findS8CurrencyColumnXICBC(section, start, end) {
  for (let i = start; i < end; i++) {
    const line = flatLines[i];
    if (!line?.tokens?.length) continue;
    const norm = line.norm || "";
    if (!norm.includes("商业汇票号码") || !norm.includes("币种") || !norm.includes("票面金额")) continue;
    const token = line.tokens.find((item) => normalizeText(item.text || "") === "币种");
    if (!token) continue;
    return Number.isFinite(token.xMid) ? token.xMid : token.x;
  }
  return null;
}

function findS8RowAnchorLineICBC(start, end, billNo) {
  const needle = String(billNo || "").trim();
  if (!needle) return null;
  for (let i = start; i < end; i++) {
    const line = flatLines[i];
    if (!line?.text) continue;
    if (String(line.text).includes(needle)) return line;
  }
  return null;
}

function extractVerticalCurrencyNearS8AnchorICBC(start, end, anchorLine, currencyX) {
  if (!anchorLine || !Number.isFinite(currencyX)) return "";
  const parts = [];
  const yTolerance = 14;
  const xTolerance = 12;
  for (let i = start; i < end; i++) {
    const line = flatLines[i];
    if (!line?.tokens?.length || line.page !== anchorLine.page) continue;
    if (Math.abs((line.y ?? 0) - (anchorLine.y ?? 0)) > yTolerance) continue;
    for (const token of line.tokens) {
      const text = String(token.text || "").trim();
      if (!text) continue;
      const x = Number.isFinite(token.xMid) ? token.xMid : token.x;
      if (!Number.isFinite(x) || Math.abs(x - currencyX) > xTolerance) continue;
      parts.push({ y: line.y ?? 0, x, text });
    }
  }
  const joined = normalizeText(parts
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((part) => part.text)
    .join(""));
  return ICBC_CURRENCY_VALUES_BY_LENGTH.find((item) => joined.includes(normalizeText(item))) || "";
}

function repairS8VerticalCurrencyICBC(table) {
  if (!table || !Array.isArray(table.rows) || !table.rows.length) return;
  const section = sections.get("s8");
  if (!section?.found) return;
  const start = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
  const end = resolveSectionEndIndexICBC(section);
  const currencyX = findS8CurrencyColumnXICBC(section, start, end);
  if (!Number.isFinite(currencyX)) return;

  for (const row of table.rows) {
    if (!Array.isArray(row) || String(row[2] || "").trim()) continue;
    const anchorLine = findS8RowAnchorLineICBC(start, end, row[0]);
    const currency = extractVerticalCurrencyNearS8AnchorICBC(start, end, anchorLine, currencyX);
    if (currency) row[2] = currency;
  }
}

function buildS14ContentTableICBC(section) {
  const lines = collectMeaningfulSectionLinesICBC(section, section?.matchEndIndex ?? section?.startIndex ?? 0);
  const parts = [];
  for (const ln of lines) {
    const txt = (ln.text || "").trim();
    if (!txt) continue;
    if (isNoItemTextICBC(txt)) continue;
    parts.push(txt);
  }
  const content = parts.join("");
  if (!content) return null;
  return { columns: ["内容"], rows: [[content]] };
}

function parseSectionToTableICBC(sectionId) {
  const s = sections.get(sectionId);
  if (!s || !s.found || s.hidden) {
    return { table: null, debug: "NOT_FOUND_OR_HIDDEN", error: "NOT_FOUND_OR_HIDDEN" };
  }

  const start = Math.max(0, s.matchEndIndex ?? s.startIndex ?? 0);
  const end = resolveSectionEndIndexICBC(s);
  if (end <= start) {
    return { table: null, debug: "EMPTY_RANGE", error: "EMPTY_RANGE" };
  }

  if (sectionId === "s14") {
    const table = buildS14ContentTableICBC(s);
    if (table) return { table, debug: null, error: null };
    s.hidden = true;
    return { table: null, debug: "NO_CONTENT", error: "NO_CONTENT" };
  }

  if (detectNoItemSectionICBC(s, start)) {
    s.hidden = true;
    return { table: null, debug: "ONLY_WU", error: "ONLY_WU" };
  }

  const result = s.__icbcVisibilityParse || buildGridParseResultICBC(sectionId, start, end);

  if (result?.table) {
    if (shouldHideParsedTableICBC(sectionId, result.table)) {
      s.hidden = true;
      return {
        table: null,
        debug: [result.debug, "ONLY_WU_TABLE"].filter(Boolean).join("\n"),
        error: "ONLY_WU"
      };
    }
  }

  return result;
}

// ===== 开发源码/银行规则/中国农业银行/规则包.js =====
(function registerAbcBankRule() {
  registerBankRule({
    id: "ABC",
    name: "中国农业银行",
    detectPriority: 17,
    lineFilterMode: "footer-only",
    lineFilterCoordinate: "viewport-top",
    footerCutoffYPt: 95,
    emptyLabel: "整行无",
    sectionOrder: [
      "s1","s2","s3","s4","s5","s6_1","s6_2","s7","s8","s9","s10","s11","s12","s13","s14","s15"
    ],
    sectionDefs: [
      { id: "s1", label: "1.银行存款", re: /^1\.?银行存款/ },
      { id: "s2", label: "2.银行借款", re: /^2\.?银行借款/ },
      { id: "s3", label: "3.自…起至…期间内注销的银行存款账户", re: /^3\.?自\d{4}年\d{1,2}月\d{1,2}日起至\d{4}年\d{1,2}月\d{1,2}日期间内注销的银行存款账户/ },
      { id: "s4", label: "4.贵公司作为委托人的委托贷款", re: /^4\.?贵公司作为委托人的委托贷款/ },
      { id: "s5", label: "5.贵公司作为借款人的委托贷款", re: /^5\.?贵公司作为借款人的委托贷款/ },
      {
        id: "s6_1",
        label: "6.担保（1）贵公司为其他单位提供的、以本行为担保受益人的担保",
        re: /^6\.?担保.*\(?1\)?.*贵公司为其他单位提供的.*以本行为担保受益人的担保/
      },
      {
        id: "s6_2",
        label: "6.担保（2）本行向贵公司提供的担保",
        re: /^(?:6\.?担保.*)?\(?2\)?.*本行向贵公司提供的担保/
      },
      { id: "s7", label: "7.贵公司为出票人且由本行承兑而尚未支付的银行承兑汇票", re: /^7\.?贵公司为出票人且由本行承兑而尚未支付的银行承兑汇票/ },
      { id: "s8", label: "8.贵公司向本行已贴现而尚未到期的商业汇票", re: /^8\.?贵公司向本行已贴现而尚未到期的商业汇票/ },
      { id: "s9", label: "9.贵公司为持票人且由本行托收（或由被审计单位提示付款）的商业汇票", re: /^9\.?贵公司为持票人且由本行托收\(?或由被审计单位提示付款\)?的商业汇票/ },
      { id: "s10", label: "10.贵公司为申请人、由本行开具的、未履行完毕的不可撤销信用证", re: /^10\.?贵公司为申请人.*本行开具.*未履行完毕的不可撤销信用证/ },
      { id: "s11", label: "11.贵公司与本行之间未履行完毕的外汇买卖合约", re: /^11\.?贵公司与本行之间未履行完毕的外汇买卖合约/ },
      { id: "s12", label: "12.贵公司存放于本行托管的证券或其他产权文件", re: /^12\.?贵公司存放于本行托管的证券或其他产权文件/ },
      { id: "s13", label: "13.贵公司购买的由本行（含农银理财）发行的未到期银行理财产品", re: /^13\.?贵公司购买的由本行\(含农银理财\)发行的未到期银行理财产品/ },
      { id: "s14", label: "14.其他", re: /^14\.?其他/ },
      { id: "s15", label: "附表资金归集（资金池或其他资金管理）账户具体信息", re: /^附表资金归集\(资金池或其他资金管理\)账户具体信息/ }
    ],
    matchesFirstPage(raw, rawNorm) {
      return raw.includes("银行询证函回函") && rawNorm.includes("证明编号:90210002");
    },
    findSectionStarts() {
      const starts = [];

      for (const def of this.sectionDefs) {
        if (def.id === "s6_2" || def.id === "s15") continue;
        const maxJoin = def.id === "s6_1" ? 56 : 34;
        const hit = findByConcatRegex(flatLines, def.re, maxJoin, 0);
        if (!hit) continue;
        starts.push({ id: def.id, ...hit });
        syncSectionAnchor(def.id, hit);
      }

      const def62 = this.sectionDefs.find((def) => def.id === "s6_2");
      if (def62) {
        const s61 = sections.get("s6_1");
        const from = Math.max(0, s61?.matchEndIndex ?? s61?.startIndex ?? 0);
        const hit62 = findByConcatRegex(flatLines, def62.re, 120, from);
        if (hit62) {
          starts.push({ id: "s6_2", ...hit62 });
          syncSectionAnchor("s6_2", hit62);
        }
      }

      const def15 = this.sectionDefs.find((def) => def.id === "s15");
      if (def15) {
        const s14 = sections.get("s14");
        const from = s14?.found
          ? Math.max(0, s14.matchEndIndex ?? s14.startIndex ?? 0)
          : 0;
        const hit15 = findByConcatRegex(flatLines, def15.re, 80, from);
        if (hit15) {
          starts.push({ id: "s15", ...hit15 });
          syncSectionAnchor("s15", hit15);
        }
      }

      return starts;
    },
    shouldHideSection(section, contentStartIndex) {
      return detectNoItemSectionABC(section, contentStartIndex);
    },
    finalizeVisibility() {
      const s15 = sections.get("s15");
      if (s15 && !s15.found && !s15.hidden) {
        s15.hidden = true;
        return 1;
      }
      return 0;
    },
    parseSectionToTable(sectionId) {
      return parseSectionToTableABC(sectionId);
    },
    adjustTableColumns(sectionId, table) {
      normalizeParsedTableColumnsABC(sectionId, table);
    },
    templateColumnAliases: {
      s1: {
        "是否属于资金归集（资金池或其他资金管理）账户": ["是否属于资金归集账户"],
        "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）": ["是否存在冻结、担保或其他使用限制"]
      },
      s7: {
        "结算账户账号": ["结算账号", "银行账号"],
        "抵（质）押品": ["抵(质)押品", "抵（质）押品/担保人", "抵(质)押品/担保人"]
      },
      s13: {
        "产品类型(封闭式/开放式)": ["产品类型（封闭式/开放式）", "产品类型"]
      },
      s15: {
        "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)": [
          "截至函证基准日拨入或拨出资金余额",
          "截止询证基准日拨入或拨出资金余额"
        ]
      }
    },
    buildFilterSummary(stats) {
      return `页眉过滤${stats.header}，页脚过滤${stats.footer}，保留${stats.kept}/${stats.total}`;
    }
  });
})();

// ========= ABC 专用实现 =========

const ABC_EXPECTED_COLUMNS = Object.freeze({
  s1: Object.freeze(["账户名称", "银行账号", "币种", "利率", "账户类型", "账户余额", "是否属于资金归集（资金池或其他资金管理）账户", "起始日期", "终止日期", "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）", "备注"]),
  s2: Object.freeze(["借款人名称", "借款账号", "币种", "余额", "借款日期", "到期日期", "利率", "抵（质）押品/担保人", "备注"]),
  s3: Object.freeze(["账户名称", "银行账号", "币种", "注销账户日"]),
  s4: Object.freeze(["账户名称", "银行结算账号/借据编号/贷款账号", "资金借入方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"]),
  s5: Object.freeze(["账户名称", "银行结算账号/借据编号/贷款账号", "资金借出方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"]),
  s6_1: Object.freeze(["被担保人", "担保方式", "币种", "担保余额", "担保到期日", "担保合同编号", "备注"]),
  s6_2: Object.freeze(["被担保人", "担保方式", "币种", "担保金额", "担保到期日", "担保合同编号", "备注"]),
  s7: Object.freeze(["银行承兑汇票号码", "结算账户账号", "币种", "票面金额", "出票日", "到期日", "抵（质）押品"]),
  s8: Object.freeze(["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日", "贴现日", "贴现率", "贴现净额"]),
  s9: Object.freeze(["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日"]),
  s10: Object.freeze(["信用证号码", "受益人", "币种", "信用证金额", "到期日", "未使用金额"]),
  s11: Object.freeze(["类别", "合约号码", "贵行卖出币种", "贵行买入币种", "未履行的合约买卖金额", "汇率", "交收日期"]),
  s12: Object.freeze(["证券或其他产权文件名称", "证券代码或产权文件编号", "数量", "币种", "金额"]),
  s13: Object.freeze(["产品名称", "产品类型(封闭式/开放式)", "币种", "持有份额", "产品净值", "购买日", "到期日", "是否被用于担保或存在其他使用限制"]),
  s15: Object.freeze(["资金提供机构名称(即拨入资金的具体机构)", "资金提供机构账号", "资金使用机构名称(即向该具体机构拨出资金)", "资金使用机构账号", "币种", "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)", "备注"])
});

const ABC_PHYSICAL_GRID_COLUMNS = Object.freeze({
  s15: Object.freeze(["序号", "资金提供机构名称(即拨入资金的具体机构)", "资金提供机构账号", "资金使用机构名称(即向该具体机构拨出资金)", "资金使用机构账号", "币种", "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)", "备注"])
});

function getExpectedGridColumnsABC(sectionId) {
  const columns = ABC_EXPECTED_COLUMNS[sectionId];
  return Array.isArray(columns) ? columns.slice() : null;
}

function getPhysicalGridColumnsABC(sectionId) {
  const columns = ABC_PHYSICAL_GRID_COLUMNS[sectionId] || ABC_EXPECTED_COLUMNS[sectionId];
  return Array.isArray(columns) ? columns.slice() : null;
}

function normalizeAbcCellText(value) {
  return normalizeText(value || "")
    .replace(/[()]/g, "")
    .replace(/[\/\\|]/g, "")
    .replace(/[,\.\-。；;：:，、]/g, "")
    .trim();
}

function isNoItemCellABC(value) {
  const text = normalizeAbcCellText(value);
  return !text || /^无+$/.test(text) || text === "不适用" || text === "null";
}

function isNoItemGridRowABC(row) {
  if (!Array.isArray(row) || !row.length) return false;
  return row.every((cell) => isNoItemCellABC(cell));
}

function isNoiseLineABC(line) {
  const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
  if (!norm) return true;
  if (/^银行询证函回函$/.test(norm)) return true;
  if (/^出具日期:.*证明编号:90210002/.test(norm)) return true;
  if (/^总\d+页,第\d+页$/.test(norm)) return true;
  if (/^说明:$/.test(norm)) return true;
  if (/^\d+\.此证明/.test(norm)) return true;
  if (/^此证明/.test(norm)) return true;
  if (typeof isNoiseNorm === "function" && isNoiseNorm(norm)) return true;
  return false;
}

function findReplyTailIndexABC(start, end) {
  const safeStart = Math.max(0, start ?? 0);
  const safeEnd = Math.min(end ?? flatLines.length, flatLines.length);
  for (let i = safeStart; i < safeEnd; i++) {
    const norm = flatLines[i]?.norm || "";
    if (!norm) continue;
    if (/^(补充数据|无补充数据|特此回复|银行经办人)/.test(norm)) return i;
  }
  return null;
}

function resolveReplyTailCutIndexABC(contentStart, tailIndex) {
  const tailLine = flatLines[tailIndex];
  const tailPage = tailLine?.page;
  if (!Number.isFinite(tailPage)) return tailIndex;

  let firstOnTailPage = tailIndex;
  for (let i = tailIndex; i >= contentStart; i--) {
    if (flatLines[i]?.page !== tailPage) {
      firstOnTailPage = i + 1;
      break;
    }
  }

  const hasContentBeforeTail = flatLines
    .slice(firstOnTailPage, tailIndex)
    .some((line) => {
      const norm = line?.norm || "";
      return !!norm && !isNoiseLineABC(line) && !isDashLineNorm(norm);
    });

  return hasContentBeforeTail ? tailIndex : firstOnTailPage;
}

function resolveSectionEndIndexABC(section) {
  const rawEnd = Math.min(section?.endIndex ?? flatLines.length, flatLines.length);
  if (!section?.found) return rawEnd;
  if (section.id !== "s15") return rawEnd;
  const contentStart = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
  const tailIndex = findReplyTailIndexABC(contentStart, rawEnd);
  return tailIndex != null ? resolveReplyTailCutIndexABC(contentStart, tailIndex) : rawEnd;
}

function isSectionTitleLineABC(line) {
  const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
  if (!norm) return false;
  return getStrategy().sectionDefs.some((def) => def?.re && def.re.test(norm));
}

function collectMeaningfulSectionLinesABC(section, contentStartIndex) {
  const start = Math.max(0, contentStartIndex ?? section?.matchEndIndex ?? section?.startIndex ?? 0);
  const end = resolveSectionEndIndexABC(section);
  const out = [];
  for (let i = start; i < end; i++) {
    const line = flatLines[i];
    if (!line?.norm) continue;
    if (isNoiseLineABC(line) || isDashLineNorm(line.norm)) continue;
    out.push(line);
  }
  return out;
}

function shouldRunVisibilityGridCheckABC(section, contentStartIndex) {
  if (!section?.id || section.id === "s14") return false;
  const start = Math.max(0, contentStartIndex ?? section?.matchEndIndex ?? section?.startIndex ?? 0);
  const end = resolveSectionEndIndexABC(section);
  return end > start && (end - start) <= 180;
}

function cloneTableABC(table) {
  return {
    columns: Array.isArray(table?.columns) ? table.columns.slice() : [],
    rows: Array.isArray(table?.rows) ? table.rows.map((row) => Array.isArray(row) ? row.slice() : []) : []
  };
}

function normalizeParsedGridResultABC(sectionId, result) {
  if (!result?.table) return result ? { ...result } : result;
  const table = cloneTableABC(result.table);
  const expectedColumns = getPhysicalGridColumnsABC(sectionId) || [];
  table.rows = table.rows.filter((row) => {
    if (isNoItemGridRowABC(row)) return false;
    if (expectedColumns.length && looksLikeExpectedGridHeader(row, expectedColumns)) return false;
    return true;
  });
  postprocessParsedTableABC(sectionId, table);
  return { ...result, table };
}

function findColumnIndexABC(columns, keyword) {
  const needle = normalizeText(keyword);
  return (columns || []).findIndex((column) => normalizeText(column).includes(needle));
}

function stripCurrencySuffixFromAccountABC(table) {
  const accountIndex = findColumnIndexABC(table.columns, "银行账号");
  const currencyIndex = findColumnIndexABC(table.columns, "币种");
  if (accountIndex < 0 || currencyIndex < 0) return;

  for (const row of table.rows || []) {
    const account = String(row[accountIndex] || "").trim();
    const currency = String(row[currencyIndex] || "").trim();
    if (!account || !currency) continue;
    if (account.length <= currency.length + 4) continue;
    if (account.endsWith(currency)) {
      row[accountIndex] = account.slice(0, -currency.length).trim();
    }
  }
}

function isPercentValueColumnABC(columnName) {
  const norm = normalizeText(columnName);
  if (!norm) return false;
  if (norm.includes("汇率")) return false;
  return norm.includes("利率") || norm.includes("贴现率");
}

function appendPercentToValueABC(value) {
  const text = String(value || "").trim();
  if (!text || !/\d/.test(text) || /[%％]/.test(text)) return text;
  return text.replace(/(\d+(?:,\d{3})*(?:\.\d+)?)/g, "$1%");
}

function appendPercentToPercentColumnsABC(table) {
  const percentColumnIndexes = (table.columns || [])
    .map((column, index) => isPercentValueColumnABC(column) ? index : -1)
    .filter((index) => index >= 0);
  if (!percentColumnIndexes.length) return;

  for (const row of table.rows || []) {
    for (const index of percentColumnIndexes) {
      row[index] = appendPercentToValueABC(row[index]);
    }
  }
}

function projectPhysicalColumnsToTemplateABC(sectionId, table) {
  const expectedColumns = getExpectedGridColumnsABC(sectionId);
  if (!expectedColumns?.length) return;

  const hasExtraLeadingPhysicalColumn = (table.columns || []).length === expectedColumns.length + 1 ||
    (table.rows || []).some((row) => Array.isArray(row) && row.length === expectedColumns.length + 1);
  if (sectionId === "s15" && hasExtraLeadingPhysicalColumn) {
    const firstColumn = normalizeText(table.columns[0] || "");
    if (firstColumn.includes("序号") || (table.columns || []).length === expectedColumns.length) {
      table.rows = (table.rows || []).map((row) => row.slice(1));
      table.columns = expectedColumns.slice();
    }
  }
}

function postprocessParsedTableABC(sectionId, table) {
  if (!table) return;
  projectPhysicalColumnsToTemplateABC(sectionId, table);
  if (sectionId === "s1") {
    stripCurrencySuffixFromAccountABC(table);
  }
  appendPercentToPercentColumnsABC(table);
}

function shouldHideParsedGridTableABC(sectionId, table) {
  if (!table || !Array.isArray(table.rows) || !table.rows.length) return true;
  const expectedColumns = getExpectedGridColumnsABC(sectionId) || [];
  return table.rows.every((row) =>
    isNoItemGridRowABC(row) ||
    (expectedColumns.length > 0 && looksLikeExpectedGridHeader(row, expectedColumns))
  );
}

function buildGridParseResultABC(sectionId, start, end) {
  const result = parseTableByHardConstraints(sectionId, {
    type: "grid-lines",
    startIndex: start,
    endIndex: end,
    acceptLine(line) {
      return !!line?.norm && !isNoiseLineABC(line) && !isDashLineNorm(line.norm) && !isSectionTitleLineABC(line);
    },
    useTableFrame: true,
    enableLegacyLineFallback: false,
    expectedColumns: getPhysicalGridColumnsABC(sectionId),
    splitTextItemsByColumnBounds: true,
    mergePageBreakFragments: true,
    pageBreakAnchorColumns: [0],
    headerRows: 1,
    continuationHeaderRows: 0,
    titleGap: 8,
    bandPadding: 28,
    rowCapturePad: 3,
    colCapturePad: 0,
    minHorizontalSpan: 14,
    minVerticalSpan: 8,
    minTableHeight: 16,
    minRowHeight: 8,
    mergeTolerance: 4,
    minBoundaryGap: 6,
    pageBreakColumnTolerance: 7,
    pageBreakContinuationTopRatio: 0.25,
    pageBreakPreviousBottomRatio: 0.25
  });
  return normalizeParsedGridResultABC(sectionId, result);
}

function preparseVisibilityTableABC(section, contentStartIndex) {
  if (!section) return null;
  if (section.__abcVisibilityParse !== undefined) return section.__abcVisibilityParse;
  const start = Math.max(0, contentStartIndex ?? section?.matchEndIndex ?? section?.startIndex ?? 0);
  const end = resolveSectionEndIndexABC(section);
  if (end <= start) {
    section.__abcVisibilityParse = { table: null, debug: "EMPTY_RANGE", error: "EMPTY_RANGE" };
    return section.__abcVisibilityParse;
  }
  section.__abcVisibilityParse = buildGridParseResultABC(section.id, start, end);
  return section.__abcVisibilityParse;
}

function detectNoItemSectionABC(section, contentStartIndex) {
  if (!section) return false;
  const lines = collectMeaningfulSectionLinesABC(section, contentStartIndex);
  if (!lines.length) return true;

  if (section.id === "s14") {
    const parsed = section.__abcS14ContentParse || parseS14SubtablesABC(section);
    section.__abcS14ContentParse = parsed;
    return !parsed?.table;
  }

  if (shouldRunVisibilityGridCheckABC(section, contentStartIndex)) {
    const result = preparseVisibilityTableABC(section, contentStartIndex);
    if (!result?.table) return false;
    return shouldHideParsedGridTableABC(section.id, result.table);
  }

  return false;
}

function isS14SubitemTitleABC(line) {
  const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
  return /^[\(（]\d+[\)）]/.test(norm);
}

function collectS14SubitemRangesABC(section) {
  const start = Math.max(0, section?.matchEndIndex ?? section?.startIndex ?? 0);
  const end = Math.min(section?.endIndex ?? flatLines.length, flatLines.length);
  const titles = [];
  for (let i = start; i < end; i++) {
    const line = flatLines[i];
    if (!line?.norm || isNoiseLineABC(line)) continue;
    if (isS14SubitemTitleABC(line)) {
      titles.push({ index: i, page: line.page, y: line.y, title: String(line.text || line.norm || "").trim() });
    }
  }

  return titles.map((title, index) => {
    const nextTitle = titles[index + 1] || null;
    const boundaryLine = nextTitle || flatLines[end] || null;
    return {
      ...title,
      endIndex: nextTitle?.index ?? end,
      nextTitle,
      nextBoundary: boundaryLine
        ? { page: boundaryLine.page, y: boundaryLine.y, index: boundaryLine.index ?? (nextTitle?.index ?? end) }
        : null
    };
  });
}

function collectS14PagesInRangeABC(startIndex, endIndex) {
  const pages = new Set();
  const start = Math.max(0, startIndex);
  const end = Math.min(endIndex, flatLines.length);
  for (let i = start; i < end; i++) {
    const page = flatLines[i]?.page;
    if (Number.isFinite(page)) pages.add(page);
  }
  return Array.from(pages).sort((a, b) => a - b);
}

function buildS14MatricesForRangeABC(range) {
  const pages = collectS14PagesInRangeABC(range.index + 1, range.endIndex);
  const matrices = [];
  for (const pageNo of pages) {
    const artifact = pageArtifacts.get(pageNo);
    if (!artifact) continue;

    const currentTitleY = range.page === pageNo && Number.isFinite(range.y) ? range.y : null;
    const nextBoundaryY = range.nextBoundary?.page === pageNo && Number.isFinite(range.nextBoundary.y) ? range.nextBoundary.y : null;
    const scanTop = currentTitleY != null ? Math.max(0, currentTitleY - 4) : 0;
    const scanBottom = nextBoundaryY != null
      ? Math.min(artifact.height || Number.MAX_SAFE_INTEGER, nextBoundaryY - 4)
      : (artifact.height || Number.MAX_SAFE_INTEGER);

    const pageTables = detectGridTablesOnPage(pageNo, {
      scanTop,
      scanBottom,
      minHorizontalSpan: 14,
      minVerticalSpan: 8,
      minTableHeight: 16,
      minRowHeight: 8,
      mergeTolerance: 4,
      minBoundaryGap: 6
    });

    for (const pageTable of pageTables) {
      const frame = buildGridFrameFromPageTable(pageTable, null, null);
      const matrix = buildMatrixFromFrame(pageNo, frame, {
        splitTextItemsByColumnBounds: true,
        rowCapturePad: 3,
        colCapturePad: 0,
        minRowHeight: 8
      });
      if (matrix?.rows?.length) {
        matrices.push(matrix);
      }
    }
  }
  return matrices;
}

function normalizeS14TitleABC(title) {
  return String(title || "").trim().replace(/[：:]\s*$/, "");
}

function formatS14DataRowABC(title, header, row) {
  const pairs = [];
  const width = Math.max(header?.length || 0, row?.length || 0);
  for (let i = 0; i < width; i++) {
    const key = String(header?.[i] || "").trim();
    const value = String(row?.[i] || "").trim();
    if (!key || isNoItemCellABC(key) || !value || isNoItemCellABC(value)) continue;
    pairs.push(`${key}：${value}；`);
  }
  if (!pairs.length) return "";
  return `${normalizeS14TitleABC(title)}：${pairs.join("")}`;
}

function formatS14MatrixBlocksABC(title, rows) {
  const parts = [];
  let header = null;
  for (const row of rows || []) {
    if (!Array.isArray(row) || !row.length) continue;
    if (isNoItemGridRowABC(row)) {
      header = null;
      continue;
    }
    if (!header) {
      header = row;
      continue;
    }
    const formatted = formatS14DataRowABC(title, header, row);
    if (formatted) parts.push(formatted);
  }
  return parts;
}

function parseS14SubtablesABC(section) {
  if (!section) return { table: null, debug: "S14_NO_SECTION", error: "NO_SECTION" };
  const rows = [];
  const ranges = collectS14SubitemRangesABC(section);
  for (const range of ranges) {
    const matrices = buildS14MatricesForRangeABC(range);
    for (const matrix of matrices) {
      for (const content of formatS14MatrixBlocksABC(range.title, matrix.rows)) {
        rows.push([content]);
      }
    }
  }

  if (!rows.length) {
    return { table: null, debug: "source=grid-lines-s14-subtables\nS14_ONLY_WU_SUBTABLES", error: "ONLY_WU" };
  }
  return {
    table: { columns: ["内容"], rows },
    debug: "source=grid-lines-s14-subtables",
    error: null
  };
}

function buildS14ContentTableABC(section) {
  const parsed = section.__abcS14ContentParse || parseS14SubtablesABC(section);
  section.__abcS14ContentParse = parsed;
  return parsed?.table || null;
}

function parseSectionToTableABC(sectionId) {
  const section = sections.get(sectionId);
  if (!section || !section.found || section.hidden) {
    return { table: null, debug: "NOT_FOUND_OR_HIDDEN", error: "NOT_FOUND_OR_HIDDEN" };
  }

  const start = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
  const end = resolveSectionEndIndexABC(section);
  if (end <= start) {
    return { table: null, debug: "EMPTY_RANGE", error: "EMPTY_RANGE" };
  }

  if (sectionId === "s14") {
    const parsed = section.__abcS14ContentParse || parseS14SubtablesABC(section);
    section.__abcS14ContentParse = parsed;
    if (parsed?.table) return parsed;
    section.hidden = true;
    return { table: null, debug: parsed?.debug || "ONLY_WU", error: parsed?.error || "ONLY_WU" };
  }

  const result = section.__abcVisibilityParse || buildGridParseResultABC(sectionId, start, end);
  if (result?.table && shouldHideParsedGridTableABC(sectionId, result.table)) {
    section.hidden = true;
    return {
      table: null,
      debug: [result.debug, "ONLY_WU_TABLE"].filter(Boolean).join("\n"),
      error: "ONLY_WU"
    };
  }
  return result || { table: null, debug: "NO_HARD_STRUCTURE", error: "NO_HARD_STRUCTURE" };
}

function normalizeParsedTableColumnsABC(sectionId, table) {
  if (!table || !Array.isArray(table.columns)) return;
  const expectedColumns = sectionId === "s14" ? ["内容"] : getExpectedGridColumnsABC(sectionId);
  if (!expectedColumns?.length) return;
  table.columns = expectedColumns.slice();
  postprocessParsedTableABC(sectionId, table);
}

// ===== 开发源码/银行规则/中信银行/规则包.js =====
(function registerCiticBankRule() {
  const sectionOrder = [
    "s1","s2","s3","s4","s5","s6_1","s6_2","s7","s8","s9","s10","s11","s12","s13","s14","s15"
  ];

  const sectionDefs = [
    { id: "s1", label: "1、银行存款", re: /^1[,]?银行存款/ },
    { id: "s2", label: "2、银行借款", re: /^2[,]?银行借款/ },
    { id: "s3", label: "3、自…起至…期间内注销的银行存款账户", re: /^3[,]?自\d{4}[-年]\d{1,2}[-月]\d{1,2}日?起至\d{4}[-年]\d{1,2}[-月]\d{1,2}日?期间内注销的银行存款账户/ },
    { id: "s4", label: "4、本公司作为委托人的委托贷款", re: /^4[,]?本公司作为委托人的委托贷款/ },
    { id: "s5", label: "5、本公司作为借款人的委托贷款", re: /^5[,]?本公司作为借款人的委托贷款/ },
    { id: "s6_1", label: "6、担保（1）本公司为其他单位提供的、以我行为担保受益人的担保", re: /^6[,]?担保.*\(1\).*本公司为其他单位提供的.*以我行为担保受益人的担保/ },
    { id: "s6_2", label: "6、担保（2）我行向本公司提供的担保", re: /^(?:6[,]?担保.*)?\(2\).*我行向本公司提供的担保/ },
    { id: "s7", label: "7、本公司为出票人且由我行承兑而尚未支付的银行承兑汇票", re: /^7[,]?本公司为出票人且由我行承兑而尚未支付的银行承兑汇票/ },
    { id: "s8", label: "8、本公司向我行已贴现而尚未到期的商业汇票", re: /^8[,]?本公司向我行已贴现而尚未到期的商业汇票/ },
    { id: "s9", label: "9、本公司为持票人且由我行托收（或由本公司提示付款）的商业汇票", re: /^9[,]?本公司为持票人且由我行托收\(或由本公司提示付款\)的商业汇票/ },
    { id: "s10", label: "10、本公司为申请人，由我行开具的、未履行完毕的不可撤销信用证", re: /^10[,]?本公司为申请人,由我行开具的,未履行完毕的不可撤销信用证/ },
    { id: "s11", label: "11、本公司与我行之间未履行完毕的外汇买卖合约", re: /^11[,]?本公司与我行之间未履行完毕的外汇买卖合约/ },
    { id: "s12", label: "12、本公司存放于我行托管的证券或其他产权文件", re: /^12[,]?本公司存放于我行托管的证券或其他产权文件/ },
    { id: "s13", label: "13、本公司购买的由我行发行的未到期银行理财产品", re: /^13[,]?本公司购买的由我行发行的未到期银行理财产品/ },
    { id: "s14", label: "14、其他", re: /^14[,]?其他/ },
    { id: "s15", label: "附表 资金归集（资金池或其他资金管理）账户具体信息", re: /^附表资金归集\(资金池或其他资金管理\)账户具体信息/ }
  ];

  registerBankRule({
    id: "CITIC",
    name: "中信银行",
    detectPriority: 16,
    lineFilterMode: "footer-only",
    lineFilterCoordinate: "viewport-top",
    preserveFilteredSectionTitleLines: true,
    footerCutoffYPt: 24,
    emptyLabel: "整行无",
    detectorPhrases: [
      "中信银行官网",
      "www.citicbank.com"
    ],
    sectionOrder,
    sectionDefs,
    matchesFirstPage(raw, rawNorm) {
      return matchesCiticIdentityText(raw, rawNorm);
    },
    matchesDocument(raw, rawNorm) {
      return matchesCiticIdentityText(raw, rawNorm);
    },
    findSectionStarts() {
      const starts = [];

      for (const def of this.sectionDefs) {
        if (def.id === "s6_2" || def.id === "s15") continue;
        const maxJoin = def.id === "s6_1" ? 72 : 44;
        const hit = findByConcatRegex(flatLines, def.re, maxJoin, 0);
        if (!hit) continue;
        starts.push({ id: def.id, ...hit });
        syncSectionAnchor(def.id, hit);
      }

      const def62 = this.sectionDefs.find((def) => def.id === "s6_2");
      if (def62) {
        const s61 = sections.get("s6_1");
        const from = Math.max(0, s61?.matchEndIndex ?? s61?.startIndex ?? 0);
        const hit62 = findByConcatRegex(flatLines, def62.re, 120, from);
        if (hit62) {
          starts.push({ id: "s6_2", ...hit62 });
          syncSectionAnchor("s6_2", hit62);
        }
      }

      const def15 = this.sectionDefs.find((def) => def.id === "s15");
      if (def15) {
        const s14 = sections.get("s14");
        const from = s14?.found ? Math.max(0, s14.matchEndIndex ?? s14.startIndex ?? 0) : 0;
        const hit15 = findByConcatRegex(flatLines, def15.re, 96, from);
        if (hit15) {
          starts.push({ id: "s15", ...hit15 });
          syncSectionAnchor("s15", hit15);
        }
      }

      return starts;
    },
    resolveSectionEndIndex(section, defaultEndIndex) {
      if (section?.id !== "s15") return defaultEndIndex;
      const start = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
      const tailIndex = findReplyTailIndexCITIC(start, defaultEndIndex);
      return tailIndex != null ? tailIndex : defaultEndIndex;
    },
    shouldHideSection(section, contentStartIndex) {
      return detectNoItemSectionCITIC(section, contentStartIndex);
    },
    parseSectionToTable(sectionId) {
      return parseSectionToTableCITIC(sectionId);
    },
    adjustTableColumns(sectionId, table) {
      normalizeParsedTableColumnsCITIC(sectionId, table);
    },
    templateColumnAliases: {
      s1: {
        "是否属于资金归集（资金池或其他资金管理）账户": ["是否属于资金归集账户"],
        "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）": ["是否存在冻结、担保或其他使用限制"]
      },
      s4: {
        "贷款开始日期": ["贷款起止日期"],
        "贷款截止日期": ["贷款起止日期"]
      },
      s5: {
        "贷款开始日期": ["贷款起止日期"],
        "贷款截止日期": ["贷款起止日期"]
      },
      s7: {
        "抵（质）押品": ["抵(质)押品", "抵(质)押品/担保人", "抵（质）押品/担保人"]
      },
      s11: {
        "贵行卖出币种": ["我行卖出币种"],
        "贵行买入币种": ["我行买入币种"]
      },
      s13: {
        "产品类型(封闭式/开放式)": ["产品类型（封闭式/开放式）", "产品类型"]
      },
      s15: {
        "资金提供机构名称(即拨入资金的具体机构)": ["资金提供机构名称"],
        "资金使用机构名称(即向该具体机构拨出资金)": ["资金使用机构名称"],
        "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)": [
          "截至函证基准日拨入或拨出资金余额",
          "截至函证基准日拨入或拨出资金余额(拨出填列正数,拨入填列负数)"
        ]
      }
    },
    buildFilterSummary(stats) {
      return `页眉过滤${stats.header}，页脚过滤${stats.footer}，保留${stats.kept}/${stats.total}`;
    }
  });
})();

// ========= CITIC 专用实现 =========

const CITIC_PHYSICAL_COLUMNS = Object.freeze({
  s1: Object.freeze(["账户名称", "银行账号", "币种", "利率", "账户类型", "账户余额", "是否属于资金归集（资金池或其他资金管理）账户", "起始日期", "终止日期", "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）", "备注"]),
  s2: Object.freeze(["借款人名称", "借款账号", "币种", "余额", "借款日期", "到期日期", "利率", "抵（质）押品/担保人", "备注"]),
  s3: Object.freeze(["账户名称", "银行账号", "币种", "注销账户日"]),
  s4: Object.freeze(["账户名称", "银行结算账号/借据编号/贷款账号", "资金借入方", "币种", "利率", "余额", "贷款起止日期", "备注"]),
  s5: Object.freeze(["账户名称", "银行结算账号/借据编号/贷款账号", "资金借出方", "币种", "利率", "余额", "贷款起止日期", "备注"]),
  s6_1: Object.freeze(["被担保人", "担保方式", "币种", "担保余额", "担保到期日", "担保合同编号", "备注"]),
  s6_2: Object.freeze(["被担保人", "担保方式", "币种", "担保金额", "担保到期日", "担保合同编号", "备注"]),
  s7: Object.freeze(["银行承兑汇票号码", "结算账户账号", "币种", "票面金额", "出票日", "到期日", "抵(质)押品", "备注"]),
  s8: Object.freeze(["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日", "贴现日", "贴现率", "贴现净额", "备注"]),
  s9: Object.freeze(["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日", "备注"]),
  s10: Object.freeze(["信用证号码", "受益人", "币种", "信用证金额", "到期日", "未使用金额", "备注"]),
  s11: Object.freeze(["类别", "合约号码", "我行卖出币种", "我行买入币种", "未履行的合约买卖金额", "汇率", "交收日期", "备注"]),
  s12: Object.freeze(["证券或其他产权文件名称", "证券代码或产权文件编号", "数量", "币种", "金额", "备注"]),
  s13: Object.freeze(["产品名称", "产品类型(封闭式/开放式)", "币种", "持有份额", "产品净值", "购买日", "到期日", "是否被用于担保或存在其他使用限制", "备注", "产品发行机构"]),
  s15: Object.freeze(["资金提供机构名称", "资金提供机构账号", "资金使用机构名称", "资金使用机构账号", "币种", "截至函证基准日拨入或拨出资金余额", "备注"])
});

function matchesCiticIdentityText(raw, rawNorm) {
  const lowerRaw = String(raw || "").toLowerCase();
  return lowerRaw.includes("www.citicbank.com") ||
    String(raw || "").includes("中信银行官网") ||
    String(rawNorm || "").includes(normalizeText("中信银行官网"));
}

function getPhysicalColumnsCITIC(sectionId) {
  const columns = CITIC_PHYSICAL_COLUMNS[sectionId];
  return Array.isArray(columns) ? columns.slice() : null;
}

function isNoiseLineCITIC(line) {
  const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
  if (!norm) return true;
  if (isDashLineNorm(norm)) return true;
  if (/^函证流水号:.*验证码:.*函证编号/.test(norm)) return true;
  if (/^第\d+页,共\d+页$/.test(norm)) return true;
  if (/^注:/.test(norm)) return true;
  if (/^根据《中华人民共和国电子签名法》/.test(norm)) return true;
  if (/^法》规定的一种数据电文/.test(norm)) return true;
  if (/^证平台中使用符合《电子签名法》/.test(norm)) return true;
  if (/^https:\/\/www\.citicbank\.com/.test(norm)) return true;
  if (/^(经办人|复核人|交易日期)/.test(norm)) return true;
  if (typeof isNoiseNorm === "function" && isNoiseNorm(norm)) return true;
  return false;
}

function isSectionTitleLineCITIC(line) {
  const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
  if (!norm) return false;
  return getStrategy().sectionDefs.some((def) => def?.re && def.re.test(norm));
}

function findReplyTailIndexCITIC(start, end) {
  const safeStart = Math.max(0, start ?? 0);
  const safeEnd = Math.min(end ?? flatLines.length, flatLines.length);
  for (let i = safeStart; i < safeEnd; i++) {
    const norm = flatLines[i]?.norm || "";
    if (!norm) continue;
    if (/^(注:|银行确认)/.test(norm)) return i;
  }
  return null;
}

function normalizeNoItemCellCITIC(value) {
  return normalizeText(value || "")
    .replace(/[()]/g, "")
    .replace(/[\/\\|]/g, "")
    .replace(/[,\.\-。；;：:，、]/g, "")
    .trim();
}

function isNoItemCellCITIC(value) {
  const text = normalizeNoItemCellCITIC(value);
  return !text || /^无+$/.test(text) || text === "不适用" || text === "null";
}

function isNoItemGridRowCITIC(row) {
  if (!Array.isArray(row) || !row.length) return true;
  return row.every((cell) => isNoItemCellCITIC(cell));
}

function cloneTableCITIC(table) {
  return {
    columns: Array.isArray(table?.columns) ? table.columns.slice() : [],
    rows: Array.isArray(table?.rows) ? table.rows.map((row) => Array.isArray(row) ? row.slice() : []) : []
  };
}

function cleanCellTextCITIC(value) {
  return String(value ?? "")
    .replace(/\s+/g, "")
    .replace(/人民币币/g, "人民币")
    .replace(/美元币/g, "美元")
    .replace(/欧元币/g, "欧元")
    .trim();
}

function splitDateRangeCITIC(value) {
  const text = cleanCellTextCITIC(value);
  const match = text.match(/^(\d{4}[-/]\d{1,2}[-/]\d{1,2})(?:至|-|~|－|--)(\d{4}[-/]\d{1,2}[-/]\d{1,2})$/);
  if (!match) return { start: text, end: "" };
  return { start: match[1], end: match[2] };
}

function expandLoanDateRangeCITIC(sectionId, table) {
  if (sectionId !== "s4" && sectionId !== "s5") return;
  const physicalColumns = getPhysicalColumnsCITIC(sectionId) || [];
  const dateIndex = physicalColumns.findIndex((column) => normalizeText(column) === normalizeText("贷款起止日期"));
  if (dateIndex < 0) return;

  const isS4 = sectionId === "s4";
  table.columns = [
    "账户名称",
    "银行结算账号/借据编号/贷款账号",
    isS4 ? "资金借入方" : "资金借出方",
    "币种",
    "利率",
    "余额",
    "贷款开始日期",
    "贷款截止日期",
    "备注"
  ];
  table.rows = (table.rows || []).map((row) => {
    const dateRange = splitDateRangeCITIC(row[dateIndex]);
    return [
      row[0] || "",
      row[1] || "",
      row[2] || "",
      row[3] || "",
      row[4] || "",
      row[5] || "",
      dateRange.start,
      dateRange.end,
      row[7] || ""
    ].map(cleanCellTextCITIC);
  });
}

function normalizeParsedGridResultCITIC(sectionId, result) {
  if (!result?.table) return result ? { ...result } : result;
  const table = cloneTableCITIC(result.table);
  const physicalColumns = getPhysicalColumnsCITIC(sectionId) || [];
  if (physicalColumns.length) {
    table.columns = physicalColumns.slice();
  }
  table.rows = (table.rows || [])
    .filter((row) => {
      if (isNoItemGridRowCITIC(row)) return false;
      if (physicalColumns.length && looksLikeExpectedGridHeader(row, physicalColumns)) return false;
      return true;
    })
    .map((row) => row.map(cleanCellTextCITIC));

  if (!table.rows.length) {
    return {
      table: null,
      debug: [result.debug, "ONLY_WU_TABLE"].filter(Boolean).join("\n"),
      error: "ONLY_WU"
    };
  }

  expandLoanDateRangeCITIC(sectionId, table);
  return { ...result, table };
}

function getPageBreakAnchorColumnsCITIC(sectionId) {
  const columns = getPhysicalColumnsCITIC(sectionId) || [];
  if (!columns.length) return null;
  return columns.map((_, index) => index).filter((index) => index < columns.length - 1);
}

function getNewRowSignalColumnsCITIC(sectionId) {
  const mapping = {
    s1: [1, 2, 5, 6, 9],
    s2: [1, 3, 4, 5, 6],
    s3: [1, 2, 3],
    s4: [1, 3, 4, 5, 6],
    s5: [1, 3, 4, 5, 6],
    s6_1: [2, 3, 4, 5],
    s6_2: [2, 3, 4, 5],
    s7: [1, 3, 4, 5],
    s8: [2, 3, 4, 5, 6, 7, 8],
    s9: [2, 3, 4, 5],
    s10: [2, 3, 4, 5],
    s11: [2, 3, 4, 5, 6],
    s12: [2, 3, 4],
    s13: [2, 3, 4, 5, 6, 7],
    s15: [1, 3, 4, 5]
  };
  return mapping[sectionId] ? mapping[sectionId].slice() : null;
}

function getRequiredNewRowSignalCountCITIC(sectionId) {
  if (sectionId === "s3") return 1;
  return 2;
}

function buildGridParseResultCITIC(sectionId, start, end) {
  const result = parseTableByHardConstraints(sectionId, {
    type: "grid-lines",
    startIndex: start,
    endIndex: end,
    acceptLine(line) {
      return !!line?.norm && !isNoiseLineCITIC(line) && !isDashLineNorm(line.norm) && !isSectionTitleLineCITIC(line);
    },
    useTableFrame: true,
    enableLegacyLineFallback: false,
    expectedColumns: getPhysicalColumnsCITIC(sectionId),
    splitTextItemsByColumnBounds: true,
    mergePageBreakFragments: true,
    pageBreakAnchorColumns: getPageBreakAnchorColumnsCITIC(sectionId),
    pageBreakNewRowSignalColumns: getNewRowSignalColumnsCITIC(sectionId),
    pageBreakRequiredNewRowSignalCount: getRequiredNewRowSignalCountCITIC(sectionId),
    headerRows: 1,
    continuationHeaderRows: 0,
    titleGap: 8,
    bandPadding: 28,
    rowCapturePad: 3,
    colCapturePad: 0,
    minHorizontalSpan: 14,
    minVerticalSpan: 8,
    minTableHeight: 16,
    minRowHeight: 8,
    mergeTolerance: 4,
    minBoundaryGap: 6,
    pageBreakColumnTolerance: 7,
    pageBreakContinuationTopRatio: 0.25,
    pageBreakPreviousBottomRatio: 0.25
  });
  return normalizeParsedGridResultCITIC(sectionId, result);
}

function preparseVisibilityTableCITIC(section, contentStartIndex) {
  if (!section) return null;
  if (section.__citicVisibilityParse !== undefined) return section.__citicVisibilityParse;
  const start = Math.max(0, contentStartIndex ?? section.matchEndIndex ?? section.startIndex ?? 0);
  const end = section.id === "s15"
    ? (findReplyTailIndexCITIC(start, section.endIndex ?? flatLines.length) ?? section.endIndex ?? flatLines.length)
    : Math.min(section.endIndex ?? flatLines.length, flatLines.length);
  if (end <= start) {
    section.__citicVisibilityParse = { table: null, debug: "EMPTY_RANGE", error: "EMPTY_RANGE" };
    return section.__citicVisibilityParse;
  }
  section.__citicVisibilityParse = buildGridParseResultCITIC(section.id, start, end);
  return section.__citicVisibilityParse;
}

function isS14SubitemTitleCITIC(line) {
  const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
  return /^其他-/.test(norm);
}

function collectS14SubitemRangesCITIC(section) {
  const start = Math.max(0, section?.matchEndIndex ?? section?.startIndex ?? 0);
  const end = Math.min(section?.endIndex ?? flatLines.length, flatLines.length);
  const titles = [];
  for (let i = start; i < end; i++) {
    const line = flatLines[i];
    if (!line?.norm || isNoiseLineCITIC(line)) continue;
    if (isS14SubitemTitleCITIC(line)) {
      titles.push({ index: i, page: line.page, y: line.y, title: String(line.text || line.norm || "").trim() });
    }
  }

  return titles.map((title, index) => {
    const nextTitle = titles[index + 1] || null;
    const boundaryLine = nextTitle || flatLines[end] || null;
    return {
      ...title,
      endIndex: nextTitle?.index ?? end,
      nextBoundary: boundaryLine
        ? { page: boundaryLine.page, y: boundaryLine.y, index: boundaryLine.index ?? (nextTitle?.index ?? end) }
        : null
    };
  });
}

function collectS14PagesInRangeCITIC(startIndex, endIndex) {
  const pages = new Set();
  const start = Math.max(0, startIndex);
  const end = Math.min(endIndex, flatLines.length);
  for (let i = start; i < end; i++) {
    const page = flatLines[i]?.page;
    if (Number.isFinite(page)) pages.add(page);
  }
  return Array.from(pages).sort((a, b) => a - b);
}

function buildS14MatricesForRangeCITIC(range) {
  const pages = collectS14PagesInRangeCITIC(range.index + 1, range.endIndex);
  const matrices = [];
  for (const pageNo of pages) {
    const artifact = pageArtifacts.get(pageNo);
    if (!artifact) continue;

    const currentTitleY = range.page === pageNo && Number.isFinite(range.y) ? range.y : null;
    const nextBoundaryY = range.nextBoundary?.page === pageNo && Number.isFinite(range.nextBoundary.y) ? range.nextBoundary.y : null;
    const scanTop = currentTitleY != null ? Math.max(0, currentTitleY - 4) : 0;
    const scanBottom = nextBoundaryY != null
      ? Math.min(artifact.height || Number.MAX_SAFE_INTEGER, nextBoundaryY - 4)
      : (artifact.height || Number.MAX_SAFE_INTEGER);

    const pageTables = detectGridTablesOnPage(pageNo, {
      scanTop,
      scanBottom,
      minHorizontalSpan: 14,
      minVerticalSpan: 8,
      minTableHeight: 16,
      minRowHeight: 8,
      mergeTolerance: 4,
      minBoundaryGap: 6
    });

    for (const pageTable of pageTables) {
      const frame = buildGridFrameFromPageTable(pageTable, null, null);
      const matrix = buildMatrixFromFrame(pageNo, frame, {
        splitTextItemsByColumnBounds: true,
        rowCapturePad: 3,
        colCapturePad: 0,
        minRowHeight: 8
      });
      if (matrix?.rows?.length) matrices.push(matrix);
    }
  }
  return matrices;
}

function formatS14DataRowCITIC(title, header, row) {
  const pairs = [];
  const width = Math.max(header?.length || 0, row?.length || 0);
  for (let i = 0; i < width; i++) {
    const key = cleanCellTextCITIC(header?.[i] || "");
    const value = cleanCellTextCITIC(row?.[i] || "");
    if (!key || isNoItemCellCITIC(key) || !value || isNoItemCellCITIC(value)) continue;
    pairs.push(`${key}：${value}；`);
  }
  if (!pairs.length) return "";
  return `${String(title || "").trim().replace(/[：:]\s*$/, "")}：${pairs.join("")}`;
}

function isS14HeaderRowCITIC(row, currentHeader) {
  if (!Array.isArray(row) || !row.length) return false;
  if (!currentHeader?.length) return false;
  if (typeof looksLikeExpectedGridHeader === "function" && looksLikeExpectedGridHeader(row, currentHeader)) {
    return true;
  }
  const rowNorm = row.map((cell) => normalizeText(cell || ""));
  const headerNorm = currentHeader.map((cell) => normalizeText(cell || ""));
  let matched = 0;
  for (let i = 0; i < Math.min(rowNorm.length, headerNorm.length); i++) {
    if (rowNorm[i] && rowNorm[i] === headerNorm[i]) matched++;
  }
  return matched >= Math.min(2, headerNorm.filter(Boolean).length);
}

function formatS14MatrixBlocksCITIC(title, rows, state = {}) {
  const parts = [];
  let header = Array.isArray(state.header) ? state.header : null;
  for (const row of rows || []) {
    if (!Array.isArray(row) || !row.length) continue;
    if (isNoItemGridRowCITIC(row)) {
      continue;
    }
    if (!header) {
      header = row;
      state.header = header;
      continue;
    }
    if (isS14HeaderRowCITIC(row, header)) {
      header = row;
      state.header = header;
      continue;
    }
    const formatted = formatS14DataRowCITIC(title, header, row);
    if (formatted) parts.push(formatted);
  }
  return parts;
}

function parseS14SubtablesCITIC(section) {
  if (!section) return { table: null, debug: "S14_NO_SECTION", error: "NO_SECTION" };
  const rows = [];
  const ranges = collectS14SubitemRangesCITIC(section);
  for (const range of ranges) {
    const matrices = buildS14MatricesForRangeCITIC(range);
    const state = { header: null };
    for (const matrix of matrices) {
      for (const content of formatS14MatrixBlocksCITIC(range.title, matrix.rows, state)) {
        rows.push([content]);
      }
    }
  }

  if (!rows.length) {
    return { table: null, debug: "source=grid-lines-s14-subtables\nS14_ONLY_WU_SUBTABLES", error: "ONLY_WU" };
  }
  return {
    table: { columns: ["内容"], rows },
    debug: "source=grid-lines-s14-subtables",
    error: null
  };
}

function detectNoItemSectionCITIC(section, contentStartIndex) {
  if (!section) return false;
  if (section.id === "s14") {
    const parsed = section.__citicS14ContentParse || parseS14SubtablesCITIC(section);
    section.__citicS14ContentParse = parsed;
    return !parsed?.table;
  }

  const parsed = preparseVisibilityTableCITIC(section, contentStartIndex);
  return !parsed?.table || !Array.isArray(parsed.table.rows) || parsed.table.rows.length === 0;
}

function parseSectionToTableCITIC(sectionId) {
  const section = sections.get(sectionId);
  if (!section || !section.found || section.hidden) {
    return { table: null, debug: "NOT_FOUND_OR_HIDDEN", error: "NOT_FOUND_OR_HIDDEN" };
  }

  if (sectionId === "s14") {
    const parsed = section.__citicS14ContentParse || parseS14SubtablesCITIC(section);
    section.__citicS14ContentParse = parsed;
    if (parsed?.table) return parsed;
    section.hidden = true;
    return { table: null, debug: parsed?.debug || "ONLY_WU", error: parsed?.error || "ONLY_WU" };
  }

  const start = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
  const end = sectionId === "s15"
    ? (findReplyTailIndexCITIC(start, section.endIndex ?? flatLines.length) ?? section.endIndex ?? flatLines.length)
    : Math.min(section.endIndex ?? flatLines.length, flatLines.length);
  if (end <= start) {
    return { table: null, debug: "EMPTY_RANGE", error: "EMPTY_RANGE" };
  }

  const result = section.__citicVisibilityParse || buildGridParseResultCITIC(sectionId, start, end);
  if (!result?.table || !Array.isArray(result.table.rows) || !result.table.rows.length) {
    section.hidden = true;
    return {
      table: null,
      debug: result?.debug || "ONLY_WU",
      error: result?.error || "ONLY_WU"
    };
  }
  return result;
}

function normalizeParsedTableColumnsCITIC(sectionId, table) {
  if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return;
  if (sectionId === "s14") {
    table.columns = ["内容"];
    return;
  }
  const physicalColumns = getPhysicalColumnsCITIC(sectionId);
  if (!physicalColumns?.length) return;
  if (sectionId !== "s4" && sectionId !== "s5") {
    table.columns = physicalColumns.slice();
    table.rows = table.rows.map((row) => row.map(cleanCellTextCITIC));
  }
}

// ===== 开发源码/银行规则/交通银行/规则包.js =====
(function registerBocomBankRule() {
  const sectionOrder = [
    "s1", "s2", "s3", "s4", "s5", "s6_1", "s6_2", "s7",
    "s8", "s9", "s10", "s11", "s12", "s13", "s14", "s15"
  ];

  const sectionDefs = [
    { id: "s1", label: "1.银行存款", re: /^1\.?银行存款/ },
    { id: "s2", label: "2.银行借款", re: /^2\.?银行借款/ },
    { id: "s3", label: "3.自…起至…期间内注销的银行存款账户", re: /^3\.?自\d{4}年\d{1,2}月\d{1,2}日起至\d{4}年\d{1,2}月\d{1,2}日期间内注销的银行存款账户/ },
    { id: "s4", label: "4.贵公司作为委托人的委托贷款", re: /^4\.?贵公司作为委托人的委托贷款/ },
    { id: "s5", label: "5.贵公司作为借款人的委托贷款", re: /^5\.?贵公司作为借款人的委托贷款/ },
    {
      id: "s6_1",
      label: "6.担保（1）贵公司为其他单位提供的、以本行为担保受益人的担保",
      re: /^6\.?担保.*\(?1\)?.*贵公司为其他单位提供的.*以本行为担保受益人的担保/
    },
    {
      id: "s6_2",
      label: "6.担保（2）本行向贵公司提供的担保",
      re: /^(?:6\.?担保.*)?\(?2\)?.*本行向贵公司提供的担保/
    },
    { id: "s7", label: "7.贵公司为出票人且由本行承兑而尚未支付的银行承兑汇票", re: /^7\.?贵公司为出票人且由本行承兑而尚未支付的银行承兑汇票/ },
    { id: "s8", label: "8.贵公司向本行已贴现而尚未到期的商业汇票", re: /^8\.?贵公司向本行已贴现而尚未到期的商业汇票/ },
    { id: "s9", label: "9.贵公司为持票人且由本行托收（或由贵公司提示付款）的商业汇票", re: /^9\.?贵公司为持票人且由本行托收\(或由贵公司提示付款\)的商业汇票/ },
    { id: "s10", label: "10.贵公司为申请人，由本行开具的、未履行完毕的不可撤销信用证", re: /^10\.?贵公司为申请人,由本行开具的,未履行完毕的不可撤销信用证/ },
    { id: "s11", label: "11.贵公司与本行之间未履行完毕的外汇买卖合约", re: /^11\.?贵公司与本行之间未履行完毕的外汇买卖合约/ },
    { id: "s12", label: "12.贵公司存放于本行托管的证券或其他产权文件", re: /^12\.?贵公司存放于本行托管的证券或其他产权文件/ },
    { id: "s13", label: "13.贵公司购买的由本行发行的未到期银行理财产品", re: /^13\.?贵公司购买的由本行发行的未到期银行理财产品/ },
    { id: "s14", label: "14.其他", re: /^14\.?(?:其他|截至基准日当日|票据池业务明细查询)/ },
    { id: "s15", label: "附表 资金归集（资金池或其他资金管理）账户具体信息", re: /^附表资金归集\(资金池或其他资金管理\)账户具体信息/ }
  ];

  registerBankRule({
    id: "BOCOM",
    name: "交通银行",
    detectPriority: 18,
    lineFilterMode: "footer-only",
    lineFilterCoordinate: "viewport-top",
    preserveFilteredSectionTitleLines: true,
    footerCutoffYPt: 24,
    emptyLabel: "整行无",
    detectorPhrases: [
      "交通银行询证函回函",
      "被函证机构【交通银行】",
      "www.bankcomm.com",
      "交通银行官网"
    ],
    sectionOrder,
    sectionDefs,
    matchesFirstPage(raw, rawNorm) {
      return matchesBocomIdentityText(raw, rawNorm);
    },
    matchesDocument(raw, rawNorm) {
      return matchesBocomIdentityText(raw, rawNorm);
    },
    findSectionStarts() {
      const starts = [];

      for (const def of this.sectionDefs) {
        if (def.id === "s6_2" || def.id === "s15") continue;
        const maxJoin = def.id === "s6_1" ? 76 : 42;
        const hit = findByConcatRegex(flatLines, def.re, maxJoin, 0);
        if (!hit) continue;
        starts.push({ id: def.id, ...hit });
        syncSectionAnchor(def.id, hit);
      }

      const def62 = this.sectionDefs.find((def) => def.id === "s6_2");
      if (def62) {
        const s61 = sections.get("s6_1");
        const from = Math.max(0, s61?.matchEndIndex ?? s61?.startIndex ?? 0);
        const hit62 = findByConcatRegex(flatLines, def62.re, 120, from);
        if (hit62) {
          starts.push({ id: "s6_2", ...hit62 });
          syncSectionAnchor("s6_2", hit62);
        }
      }

      const def15 = this.sectionDefs.find((def) => def.id === "s15");
      if (def15) {
        const s14 = sections.get("s14");
        const from = s14?.found ? Math.max(0, s14.matchEndIndex ?? s14.startIndex ?? 0) : 0;
        const hit15 = findByConcatRegex(flatLines, def15.re, 96, from);
        if (hit15) {
          starts.push({ id: "s15", ...hit15 });
          syncSectionAnchor("s15", hit15);
        }
      }

      return starts;
    },
    resolveSectionEndIndex(section, defaultEndIndex) {
      if (section?.id !== "s15") return defaultEndIndex;
      const start = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
      const tailIndex = findReplyTailIndexBOCOM(start, defaultEndIndex);
      return tailIndex != null ? tailIndex : defaultEndIndex;
    },
    shouldHideSection(section, contentStartIndex) {
      return detectNoItemSectionBOCOM(section, contentStartIndex);
    },
    parseSectionToTable(sectionId) {
      return parseSectionToTableBOCOM(sectionId);
    },
    adjustTableColumns(sectionId, table) {
      normalizeParsedTableColumnsBOCOM(sectionId, table);
    },
    templateColumnAliases: {
      s1: {
        "是否属于资金归集（资金池或其他资金管理）账户": ["是否属于资金归集账户"],
        "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）": ["是否存在冻结、担保或其他使用限制"]
      },
      s7: {
        "结算账户账号": ["结算账号", "银行账号"],
        "抵（质）押品": ["抵(质)押品", "抵（质）押品/担保人", "抵(质)押品/担保人"]
      },
      s11: {
        "贵行卖出币种": ["本行卖出币种"],
        "贵行买入币种": ["本行买入币种"]
      },
      s13: {
        "产品类型(封闭式/开放式)": ["产品类型（封闭式/开放式）", "产品类型"]
      },
      s15: {
        "资金提供机构名称(即拨入资金的具体机构)": ["现金池上级账户名称", "账户名称"],
        "资金提供机构账号": ["现金池上级账户账号", "银行账号"],
        "资金使用机构名称(即向该具体机构拨出资金)": ["现金池下级账户名称", "对方户名（资金调入或调出方）"],
        "资金使用机构账号": ["现金池下级账户账号", "对方账号（资金调入或调出方）"],
        "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)": [
          "现金池归集或请款资金余额（归集填列正数，请款填列负数）",
          "资金调拨余额（调拨资金调出填列正数，调拨资金调入填列负数）",
          "截至函证基准日拨入或拨出资金余额"
        ]
      }
    },
    buildFilterSummary(stats) {
      return `页眉过滤${stats.header}，页脚过滤${stats.footer}，保留${stats.kept}/${stats.total}`;
    }
  });
})();

// ========= BOCOM 专用实现 =========

const BOCOM_TEMPLATE_COLUMNS = Object.freeze({
  s1: Object.freeze(["账户名称", "银行账号", "币种", "利率", "账户类型", "账户余额", "是否属于资金归集（资金池或其他资金管理）账户", "起始日期", "终止日期", "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）", "备注"]),
  s2: Object.freeze(["借款人名称", "借款账号", "币种", "余额", "借款日期", "到期日期", "利率", "抵（质）押品/担保人", "备注"]),
  s3: Object.freeze(["账户名称", "银行账号", "币种", "注销账户日"]),
  s4: Object.freeze(["账户名称", "银行结算账号/借据编号/贷款账号", "资金借入方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"]),
  s5: Object.freeze(["账户名称", "银行结算账号/借据编号/贷款账号", "资金借出方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"]),
  s6_1: Object.freeze(["被担保人", "担保方式", "币种", "担保余额", "担保到期日", "担保合同编号", "备注"]),
  s6_2: Object.freeze(["被担保人", "担保方式", "币种", "担保金额", "担保到期日", "担保合同编号", "备注"]),
  s7: Object.freeze(["银行承兑汇票号码", "结算账户账号", "币种", "票面金额", "出票日", "到期日", "抵（质）押品"]),
  s8: Object.freeze(["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日", "贴现日", "贴现率", "贴现净额"]),
  s9: Object.freeze(["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日"]),
  s10: Object.freeze(["信用证号码", "受益人", "币种", "信用证金额", "到期日", "未使用金额"]),
  s11: Object.freeze(["类别", "合约号码", "贵行卖出币种", "贵行买入币种", "未履行的合约买卖金额", "汇率", "交收日期"]),
  s12: Object.freeze(["证券或其他产权文件名称", "证券代码或产权文件编号", "数量", "币种", "金额"]),
  s13: Object.freeze(["产品名称", "产品类型(封闭式/开放式)", "币种", "持有份额", "产品净值", "购买日", "到期日", "是否被用于担保或存在其他使用限制"]),
  s15: Object.freeze(["资金提供机构名称(即拨入资金的具体机构)", "资金提供机构账号", "资金使用机构名称(即向该具体机构拨出资金)", "资金使用机构账号", "币种", "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)", "备注"])
});

const BOCOM_PHYSICAL_COLUMNS = Object.freeze({
  ...BOCOM_TEMPLATE_COLUMNS,
  s7: Object.freeze(["银行承兑汇票号码", "结算账户账号", "币种", "票面金额", "出票日", "到期日", "抵（质）押品", "承兑机构"]),
  s15: Object.freeze(["序号", "现金池上级账户名称", "现金池上级账户账号", "现金池下级账户名称", "现金池下级账户账号", "币种", "现金池归集或请款资金余额（归集填列正数，请款填列负数）", "备注"])
});

function matchesBocomIdentityText(raw, rawNorm) {
  const text = String(raw || "");
  const norm = String(rawNorm || "");
  const hasReplyTitle = text.includes("交通银行询证函回函") || norm.includes(normalizeText("交通银行询证函回函"));
  const hasInstitution = text.includes("被函证机构【交通银行】") || norm.includes(normalizeText("被函证机构【交通银行】"));
  const hasWebsite = text.toLowerCase().includes("bankcomm.com") || norm.includes(normalizeText("交通银行官网"));
  return hasReplyTitle && (hasInstitution || hasWebsite);
}

function getTemplateColumnsBOCOM(sectionId) {
  const columns = BOCOM_TEMPLATE_COLUMNS[sectionId];
  return Array.isArray(columns) ? columns.slice() : null;
}

function getPhysicalColumnsBOCOM(sectionId) {
  const columns = BOCOM_PHYSICAL_COLUMNS[sectionId] || BOCOM_TEMPLATE_COLUMNS[sectionId];
  return Array.isArray(columns) ? columns.slice() : null;
}

function cleanCellTextBOCOM(value) {
  return String(value || "")
    .replace(/\s+/g, "")
    .replace(/，，/g, "，")
    .replace(/:\./g, ":")
    .trim();
}

function normalizeNoItemCellBOCOM(value) {
  return normalizeText(value || "")
    .replace(/[()]/g, "")
    .replace(/[\/\\|]/g, "")
    .replace(/[,\.\-。；;：:，、]/g, "")
    .trim();
}

function isNoItemCellBOCOM(value) {
  const text = normalizeNoItemCellBOCOM(value);
  return !text || /^无+$/.test(text) || text === "不适用" || text === "null";
}

function isNoItemGridRowBOCOM(row) {
  if (!Array.isArray(row) || !row.length) return false;
  return row.every((cell) => isNoItemCellBOCOM(cell));
}

function isNoiseLineBOCOM(line) {
  const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
  if (!norm) return true;
  if (/^交通银行询证函回函$/.test(norm)) return true;
  if (/^(受理编号|业务受理号|客户名称|函证基准日|来函机构|被函证机构)【/.test(norm)) return true;
  if (/^经本行核对,出具以下查询结果:$/.test(norm)) return true;
  if (/^第\d+页共\d+页$/.test(norm)) return true;
  if (/^(经办柜员号|复核柜员号):/.test(norm)) return true;
  if (/^日期\d{4}年\d{1,2}月\d{1,2}日$/.test(norm)) return true;
  if (/^以上为回函内容$/.test(norm)) return true;
  if (/^交通银行官网\(www\.bankcomm\.com\)/.test(norm)) return true;
  if (/^询证函集中受理机构最新联系信息/.test(norm)) return true;
  if (/^回函为交通银行信息系统自动生成/.test(norm)) return true;
  if (/^交通银行已接入中国银行业协会/.test(norm)) return true;
  if (/^会计师事务所可通过交通银行线上渠道/.test(norm)) return true;
  if (/^\d+、交通银行/.test(norm)) return true;
  if (/^\*本项展示/.test(norm)) return true;
  if (typeof isNoiseNorm === "function" && isNoiseNorm(norm)) return true;
  return false;
}

function findReplyTailIndexBOCOM(start, end) {
  const safeStart = Math.max(0, start ?? 0);
  const safeEnd = Math.min(end ?? flatLines.length, flatLines.length);
  for (let i = safeStart; i < safeEnd; i++) {
    const norm = flatLines[i]?.norm || "";
    if (!norm) continue;
    if (/^(日期\d{4}年\d{1,2}月\d{1,2}日|交通银行已接入中国银行业协会|会计师事务所可通过交通银行线上渠道)/.test(norm)) return i;
  }
  return null;
}

function resolveSectionEndIndexBOCOM(section) {
  const rawEnd = Math.min(section?.endIndex ?? flatLines.length, flatLines.length);
  if (!section?.found) return rawEnd;
  if (section.id !== "s15") return rawEnd;
  const start = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
  const tailIndex = findReplyTailIndexBOCOM(start, rawEnd);
  return tailIndex != null ? tailIndex : rawEnd;
}

function isSectionTitleLineBOCOM(line) {
  const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
  if (!norm) return false;
  return getStrategy().sectionDefs.some((def) => def?.re && def.re.test(norm));
}

function collectMeaningfulSectionLinesBOCOM(section, contentStartIndex) {
  const start = Math.max(0, contentStartIndex ?? section?.matchEndIndex ?? section?.startIndex ?? 0);
  const end = resolveSectionEndIndexBOCOM(section);
  const out = [];
  for (let i = start; i < end; i++) {
    const line = flatLines[i];
    if (!line?.norm) continue;
    if (isNoiseLineBOCOM(line) || isDashLineNorm(line.norm)) continue;
    out.push(line);
  }
  return out;
}

function cloneTableBOCOM(table) {
  return {
    columns: Array.isArray(table?.columns) ? table.columns.slice() : [],
    rows: Array.isArray(table?.rows) ? table.rows.map((row) => Array.isArray(row) ? row.slice() : []) : []
  };
}

function normalizeParsedGridResultBOCOM(sectionId, result) {
  if (!result?.table) return result ? { ...result } : result;
  const table = cloneTableBOCOM(result.table);
  const physicalColumns = getPhysicalColumnsBOCOM(sectionId) || [];
  if (physicalColumns.length) {
    table.columns = physicalColumns.slice();
  }
  table.rows = (table.rows || [])
    .filter((row) => {
      if (isNoItemGridRowBOCOM(row)) return false;
      if (physicalColumns.length && looksLikeExpectedGridHeader(row, physicalColumns)) return false;
      return true;
    })
    .map((row) => row.map(cleanCellTextBOCOM));

  projectPhysicalColumnsToTemplateBOCOM(sectionId, table);

  if (!table.rows.length) {
    return {
      table: null,
      debug: [result.debug, "ONLY_WU_TABLE"].filter(Boolean).join("\n"),
      error: "ONLY_WU"
    };
  }

  return { ...result, table };
}

function projectPhysicalColumnsToTemplateBOCOM(sectionId, table) {
  const templateColumns = getTemplateColumnsBOCOM(sectionId);
  if (!templateColumns?.length || !table) return;

  if (sectionId === "s7" && table.columns.length === templateColumns.length + 1) {
    table.rows = (table.rows || []).map((row) => row.slice(0, templateColumns.length));
    table.columns = templateColumns.slice();
    return;
  }

  if (sectionId === "s15" && table.columns.length === templateColumns.length + 1) {
    table.rows = (table.rows || []).map((row) => row.slice(1));
    table.columns = templateColumns.slice();
    return;
  }

  if (table.columns.length === templateColumns.length) {
    table.columns = templateColumns.slice();
  }
}

function shouldHideParsedGridTableBOCOM(sectionId, table) {
  if (!table || !Array.isArray(table.rows) || !table.rows.length) return true;
  const physicalColumns = getPhysicalColumnsBOCOM(sectionId) || [];
  const templateColumns = getTemplateColumnsBOCOM(sectionId) || [];
  return table.rows.every((row) =>
    isNoItemGridRowBOCOM(row) ||
    (physicalColumns.length > 0 && looksLikeExpectedGridHeader(row, physicalColumns)) ||
    (templateColumns.length > 0 && looksLikeExpectedGridHeader(row, templateColumns))
  );
}

function getPageBreakAnchorColumnsBOCOM(sectionId) {
  const columns = getPhysicalColumnsBOCOM(sectionId) || [];
  if (!columns.length) return null;
  return columns.map((_, index) => index).filter((index) => index < columns.length - 1);
}

function getNewRowSignalColumnsBOCOM(sectionId) {
  const mapping = {
    s1: [1, 2, 5, 6, 9],
    s2: [1, 3, 4, 5, 6],
    s3: [1, 2, 3],
    s4: [1, 3, 4, 5, 6],
    s5: [1, 3, 4, 5, 6],
    s6_1: [2, 3, 4, 5],
    s6_2: [2, 3, 4, 5],
    s7: [1, 3, 4, 5],
    s8: [2, 3, 4, 5, 6, 7, 8],
    s9: [2, 3, 4, 5],
    s10: [2, 3, 4, 5],
    s11: [2, 3, 4, 5, 6],
    s12: [2, 3, 4],
    s13: [2, 3, 4, 5, 6, 7],
    s15: [1, 3, 5, 6]
  };
  return mapping[sectionId] ? mapping[sectionId].slice() : null;
}

function getRequiredNewRowSignalCountBOCOM(sectionId) {
  if (sectionId === "s3") return 1;
  return 2;
}

function buildGridParseResultBOCOM(sectionId, start, end) {
  const result = parseTableByHardConstraints(sectionId, {
    type: "grid-lines",
    startIndex: start,
    endIndex: end,
    acceptLine(line) {
      return !!line?.norm && !isNoiseLineBOCOM(line) && !isDashLineNorm(line.norm) && !isSectionTitleLineBOCOM(line);
    },
    useTableFrame: true,
    enableLegacyLineFallback: false,
    expectedColumns: getPhysicalColumnsBOCOM(sectionId),
    splitTextItemsByColumnBounds: true,
    mergePageBreakFragments: true,
    pageBreakAnchorColumns: getPageBreakAnchorColumnsBOCOM(sectionId),
    pageBreakNewRowSignalColumns: getNewRowSignalColumnsBOCOM(sectionId),
    pageBreakRequiredNewRowSignalCount: getRequiredNewRowSignalCountBOCOM(sectionId),
    headerRows: 1,
    continuationHeaderRows: 0,
    titleGap: 8,
    bandPadding: 28,
    rowCapturePad: 3,
    colCapturePad: 0,
    minHorizontalSpan: 14,
    minVerticalSpan: 8,
    minTableHeight: 16,
    minRowHeight: 8,
    mergeTolerance: 4,
    minBoundaryGap: 6,
    pageBreakColumnTolerance: 7,
    pageBreakContinuationTopRatio: 0.25,
    pageBreakPreviousBottomRatio: 0.25
  });
  return normalizeParsedGridResultBOCOM(sectionId, result);
}

function preparseVisibilityTableBOCOM(section, contentStartIndex) {
  if (!section) return null;
  if (section.__bocomVisibilityParse !== undefined) return section.__bocomVisibilityParse;
  const start = Math.max(0, contentStartIndex ?? section?.matchEndIndex ?? section?.startIndex ?? 0);
  const end = resolveSectionEndIndexBOCOM(section);
  if (end <= start) {
    section.__bocomVisibilityParse = { table: null, debug: "EMPTY_RANGE", error: "EMPTY_RANGE" };
    return section.__bocomVisibilityParse;
  }
  section.__bocomVisibilityParse = buildGridParseResultBOCOM(section.id, start, end);
  return section.__bocomVisibilityParse;
}

function isS14SubitemTitleBOCOM(line) {
  const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
  return /^14\.?(?:其他|截至基准日当日|票据池业务明细查询)/.test(norm);
}

function collectS14SubitemRangesBOCOM(section) {
  const start = Math.max(0, section?.startIndex ?? section?.matchEndIndex ?? 0);
  const end = Math.min(section?.endIndex ?? flatLines.length, flatLines.length);
  const titles = [];
  for (let i = start; i < end; i++) {
    const line = flatLines[i];
    if (!line?.norm || isNoiseLineBOCOM(line)) continue;
    if (isS14SubitemTitleBOCOM(line)) {
      titles.push({ index: i, page: line.page, y: line.y, title: String(line.text || line.norm || "").trim() });
    }
  }

  return titles.map((title, index) => {
    const nextTitle = titles[index + 1] || null;
    const boundaryLine = nextTitle || flatLines[end] || null;
    return {
      ...title,
      endIndex: nextTitle?.index ?? end,
      nextBoundary: boundaryLine
        ? { page: boundaryLine.page, y: boundaryLine.y, index: boundaryLine.index ?? (nextTitle?.index ?? end) }
        : null
    };
  });
}

function collectS14PagesInRangeBOCOM(startIndex, endIndex) {
  const pages = new Set();
  const start = Math.max(0, startIndex);
  const end = Math.min(endIndex, flatLines.length);
  for (let i = start; i < end; i++) {
    const page = flatLines[i]?.page;
    if (Number.isFinite(page)) pages.add(page);
  }
  return Array.from(pages).sort((a, b) => a - b);
}

function buildS14MatricesForRangeBOCOM(range) {
  const pages = collectS14PagesInRangeBOCOM(range.index + 1, range.endIndex);
  const matrices = [];
  for (const pageNo of pages) {
    const artifact = pageArtifacts.get(pageNo);
    if (!artifact) continue;

    const currentTitleY = range.page === pageNo && Number.isFinite(range.y) ? range.y : null;
    const nextBoundaryY = range.nextBoundary?.page === pageNo && Number.isFinite(range.nextBoundary.y) ? range.nextBoundary.y : null;
    const scanTop = currentTitleY != null ? Math.max(0, currentTitleY - 4) : 0;
    const scanBottom = nextBoundaryY != null
      ? Math.min(artifact.height || Number.MAX_SAFE_INTEGER, nextBoundaryY - 4)
      : (artifact.height || Number.MAX_SAFE_INTEGER);

    const pageTables = detectGridTablesOnPage(pageNo, {
      scanTop,
      scanBottom,
      minHorizontalSpan: 14,
      minVerticalSpan: 8,
      minTableHeight: 16,
      minRowHeight: 8,
      mergeTolerance: 4,
      minBoundaryGap: 6
    });

    for (const pageTable of pageTables) {
      const frame = buildGridFrameFromPageTable(pageTable, null, null);
      const matrix = buildMatrixFromFrame(pageNo, frame, {
        splitTextItemsByColumnBounds: true,
        rowCapturePad: 3,
        colCapturePad: 0,
        minRowHeight: 8
      });
      if (matrix?.rows?.length) matrices.push(matrix);
    }
  }
  return matrices;
}

function formatS14DataRowBOCOM(title, header, row) {
  const pairs = [];
  const width = Math.max(header?.length || 0, row?.length || 0);
  for (let i = 0; i < width; i++) {
    const key = cleanCellTextBOCOM(header?.[i] || "");
    const value = cleanCellTextBOCOM(row?.[i] || "");
    if (!key || isNoItemCellBOCOM(key) || !value || isNoItemCellBOCOM(value)) continue;
    pairs.push(`${key}：${value}；`);
  }
  if (!pairs.length) return "";
  return `${String(title || "").trim().replace(/[：:]\s*$/, "")}：${pairs.join("")}`;
}

function isS14HeaderRowBOCOM(row, currentHeader) {
  if (!Array.isArray(row) || !row.length || !currentHeader?.length) return false;
  if (typeof looksLikeExpectedGridHeader === "function" && looksLikeExpectedGridHeader(row, currentHeader)) {
    return true;
  }
  const rowNorm = row.map((cell) => normalizeText(cell || ""));
  const headerNorm = currentHeader.map((cell) => normalizeText(cell || ""));
  let matched = 0;
  for (let i = 0; i < Math.min(rowNorm.length, headerNorm.length); i++) {
    if (rowNorm[i] && rowNorm[i] === headerNorm[i]) matched++;
  }
  return matched >= Math.min(2, headerNorm.filter(Boolean).length);
}

function formatS14MatrixBlocksBOCOM(title, rows, state = {}) {
  const parts = [];
  let header = Array.isArray(state.header) ? state.header : null;
  for (const row of rows || []) {
    if (!Array.isArray(row) || !row.length) continue;
    if (isNoItemGridRowBOCOM(row)) continue;
    if (!header) {
      header = row;
      state.header = header;
      continue;
    }
    if (isS14HeaderRowBOCOM(row, header)) {
      header = row;
      state.header = header;
      continue;
    }
    const formatted = formatS14DataRowBOCOM(title, header, row);
    if (formatted) parts.push(formatted);
  }
  return parts;
}

function parseS14SubtablesBOCOM(section) {
  if (!section) return { table: null, debug: "S14_NO_SECTION", error: "NO_SECTION" };
  const rows = [];
  const ranges = collectS14SubitemRangesBOCOM(section);
  for (const range of ranges) {
    const matrices = buildS14MatricesForRangeBOCOM(range);
    const state = { header: null };
    for (const matrix of matrices) {
      for (const content of formatS14MatrixBlocksBOCOM(range.title, matrix.rows, state)) {
        rows.push([content]);
      }
    }
  }

  if (!rows.length) {
    return { table: null, debug: "source=grid-lines-s14-subtables\nS14_ONLY_WU_SUBTABLES", error: "ONLY_WU" };
  }
  return {
    table: { columns: ["内容"], rows },
    debug: "source=grid-lines-s14-subtables",
    error: null
  };
}

function detectNoItemSectionBOCOM(section, contentStartIndex) {
  if (!section) return false;
  const lines = collectMeaningfulSectionLinesBOCOM(section, contentStartIndex);
  if (!lines.length) return true;

  if (section.id === "s14") {
    const parsed = section.__bocomS14ContentParse || parseS14SubtablesBOCOM(section);
    section.__bocomS14ContentParse = parsed;
    return !parsed?.table;
  }

  const parsed = preparseVisibilityTableBOCOM(section, contentStartIndex);
  return !parsed?.table || shouldHideParsedGridTableBOCOM(section.id, parsed.table);
}

function parseSectionToTableBOCOM(sectionId) {
  const section = sections.get(sectionId);
  if (!section || !section.found || section.hidden) {
    return { table: null, debug: "NOT_FOUND_OR_HIDDEN", error: "NOT_FOUND_OR_HIDDEN" };
  }

  if (sectionId === "s14") {
    const parsed = section.__bocomS14ContentParse || parseS14SubtablesBOCOM(section);
    section.__bocomS14ContentParse = parsed;
    if (parsed?.table) return parsed;
    section.hidden = true;
    return { table: null, debug: parsed?.debug || "ONLY_WU", error: parsed?.error || "ONLY_WU" };
  }

  const start = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
  const end = resolveSectionEndIndexBOCOM(section);
  if (end <= start) {
    return { table: null, debug: "EMPTY_RANGE", error: "EMPTY_RANGE" };
  }

  const result = section.__bocomVisibilityParse || buildGridParseResultBOCOM(sectionId, start, end);
  if (!result?.table || shouldHideParsedGridTableBOCOM(sectionId, result.table)) {
    section.hidden = true;
    return {
      table: null,
      debug: result?.debug || "ONLY_WU",
      error: result?.error || "ONLY_WU"
    };
  }
  return result;
}

function normalizeParsedTableColumnsBOCOM(sectionId, table) {
  if (!table || !Array.isArray(table.columns)) return;
  if (sectionId === "s14") {
    table.columns = ["内容"];
    return;
  }
  const templateColumns = getTemplateColumnsBOCOM(sectionId);
  if (!templateColumns?.length) return;
  projectPhysicalColumnsToTemplateBOCOM(sectionId, table);
  table.columns = templateColumns.slice();
}

// ===== 开发源码/银行规则/兴业银行/规则包.js =====
(function registerCibBankRule() {
  const sectionOrder = [
    "s1", "s2", "s3", "s4", "s5", "s6_1", "s6_2", "s7",
    "s8", "s9", "s10", "s11", "s12", "s13", "s14", "s15"
  ];

  const sectionDefs = [
    { id: "s1", label: "1.银行存款", re: /^1[\.,]?银行存款/ },
    { id: "s2", label: "2.银行借款", re: /^2[\.,]?银行借款/ },
    { id: "s3", label: "3.自…起至…期间内注销的银行存款账户", re: /^3[\.,]?自\d{4}年\d{1,2}月\d{1,2}日起至\d{4}年\d{1,2}月\d{1,2}日期间内注销的银行存款账户/ },
    { id: "s4", label: "4.本公司作为委托人的委托贷款", re: /^4[\.,]?本公司作为委托人的委托贷款/ },
    { id: "s5", label: "5.本公司作为借款人的委托贷款", re: /^5[\.,]?本公司作为借款人的委托(?:贷款|借款)/ },
    {
      id: "s6_1",
      label: "6.1.本公司为其他单位提供的、以贵行为担保受益人的担保",
      re: /^6[\.,]?1[\.,]?本公司为其他单位提供的.*以贵行为担保受益人的担保/
    },
    {
      id: "s6_2",
      label: "6.2.贵行向本公司提供的担保",
      re: /^6[\.,]?2[\.,]?贵行向本公司提供的担保/
    },
    { id: "s7", label: "7.本公司为出票人且由贵行承兑而尚未支付的银行承兑汇票", re: /^7[\.,]?本公司为出票人且由贵行承兑而尚未支付的银行承兑汇票/ },
    { id: "s8", label: "8.本公司向贵行已贴现而尚未到期的商业汇票", re: /^8[\.,]?本公司向贵行已贴现而尚未到期的商业汇票/ },
    { id: "s9", label: "9.本公司为持票人且由贵行托收（或由本公司提示付款）的商业汇票", re: /^9[\.,]?本公司为持票人且由贵行托收\(或由本公司提示付款\)的商业汇票/ },
    { id: "s10", label: "10.本公司为申请人，由贵行开具的、未履行完毕的不可撤销信用证", re: /^10[\.,]?本公司为申请人,由贵行开具的,未履行完毕的不可撤销信用证/ },
    { id: "s11", label: "11.本公司与贵行之间未履行完毕的外汇买卖合约", re: /^11[\.,]?本公司与贵行之间未履行完毕的外汇买卖合约/ },
    { id: "s12", label: "12.本公司存放于贵行托管的证券或其他产权文件", re: /^12[\.,]?本公司存放于贵行托管的证券或其他产权文件/ },
    { id: "s13", label: "13.本公司购买的由贵行发行的未到期银行理财产品", re: /^13[\.,]?本公司购买的由贵行发行的未到期银行理财产品/ },
    { id: "s14", label: "14.其他", re: /^14[\.,]?其他(?:-|$)/ },
    { id: "s15", label: "附表 资金归集明细", re: /^附表,?资金归集明细$/ }
  ];

  registerBankRule({
    id: "CIB",
    name: "兴业银行",
    detectPriority: 17,
    lineFilterMode: "footer-only",
    lineFilterCoordinate: "viewport-top",
    preserveFilteredSectionTitleLines: true,
    footerCutoffYPt: 24,
    emptyLabel: "整行无",
    detectorPhrases: [
      "兴业银行询证函编号",
      "函证范围：兴业银行股份有限公司",
      "以下由被函证银行填列"
    ],
    sectionOrder,
    sectionDefs,
    matchesFirstPage(raw, rawNorm) {
      return matchesCibIdentityText(raw, rawNorm);
    },
    matchesDocument(raw, rawNorm) {
      return matchesCibIdentityText(raw, rawNorm);
    },
    findSectionStarts() {
      const starts = [];

      for (const def of this.sectionDefs) {
        if (def.id === "s6_2" || def.id === "s15") continue;
        const maxJoin = def.id === "s6_1" || def.id === "s6_2" ? 90 : 48;
        const hit = findByConcatRegex(flatLines, def.re, maxJoin, 0);
        if (!hit) continue;
        starts.push({ id: def.id, ...hit });
        syncSectionAnchor(def.id, hit);
      }

      const def62 = this.sectionDefs.find((def) => def.id === "s6_2");
      if (def62) {
        const s61 = sections.get("s6_1");
        const from = Math.max(0, s61?.matchEndIndex ?? s61?.startIndex ?? 0);
        const hit62 = findByConcatRegex(flatLines, def62.re, 120, from);
        if (hit62) {
          starts.push({ id: "s6_2", ...hit62 });
          syncSectionAnchor("s6_2", hit62);
        }
      }

      const def15 = this.sectionDefs.find((def) => def.id === "s15");
      if (def15) {
        const s14 = sections.get("s14");
        const from = s14?.found ? Math.max(0, s14.matchEndIndex ?? s14.startIndex ?? 0) : 0;
        const hit15 = findByConcatRegex(flatLines, def15.re, 96, from);
        if (hit15) {
          starts.push({ id: "s15", ...hit15 });
          syncSectionAnchor("s15", hit15);
        }
      }

      return starts;
    },
    resolveSectionEndIndex(section, defaultEndIndex) {
      if (section?.id !== "s15") return defaultEndIndex;
      const start = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
      const tailIndex = findReplyTailIndexCIB(start, defaultEndIndex);
      return tailIndex != null ? tailIndex : defaultEndIndex;
    },
    shouldHideSection(section, contentStartIndex) {
      return detectNoItemSectionCIB(section, contentStartIndex);
    },
    parseSectionToTable(sectionId) {
      return parseSectionToTableCIB(sectionId);
    },
    adjustTableColumns(sectionId, table) {
      normalizeParsedTableColumnsCIB(sectionId, table);
    },
    templateColumnAliases: {
      s1: {
        "是否属于资金归集（资金池或其他资金管理）账户": ["是否属于资金归集账户"],
        "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）": ["是否存在冻结、担保或其他使用限制"]
      },
      s7: {
        "结算账户账号": ["结算账号", "银行账号"],
        "抵（质）押品": ["抵(质)押品", "抵（质）押品/担保人", "抵(质)押品/担保人"]
      },
      s11: {
        "贵行卖出币种": ["本行卖出币种"],
        "贵行买入币种": ["本行买入币种"]
      },
      s13: {
        "产品类型(封闭式/开放式)": ["产品类型（封闭式/开放式）", "产品类型"]
      },
      s15: {
        "资金提供机构名称(即拨入资金的具体机构)": ["资金提供机构名称"],
        "资金提供机构账号": ["资金提供机构账号"],
        "资金使用机构名称(即向该具体机构拨出资金)": ["资金使用机构名称"],
        "资金使用机构账号": ["资金使用机构账号"],
        "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)": [
          "截至函证基准日拨入或拨出资金余额（拨出填列正数，拨入填列负数）",
          "截至函证基准日拨入或拨出资金余额"
        ]
      }
    },
    buildFilterSummary(stats) {
      return `页眉过滤${stats.header}，页脚过滤${stats.footer}，保留${stats.kept}/${stats.total}`;
    }
  });
})();

// ========= CIB 专用实现 =========

const CIB_TEMPLATE_COLUMNS = Object.freeze({
  s1: Object.freeze(["账户名称", "银行账号", "币种", "利率", "账户类型", "账户余额", "是否属于资金归集（资金池或其他资金管理）账户", "起始日期", "终止日期", "是否存在冻结、担保或其他使用限制（如是，请注明相关情形）", "备注"]),
  s2: Object.freeze(["借款人名称", "借款账号", "币种", "余额", "借款日期", "到期日期", "利率", "抵（质）押品/担保人", "备注"]),
  s3: Object.freeze(["账户名称", "银行账号", "币种", "注销账户日"]),
  s4: Object.freeze(["账户名称", "银行结算账号/借据编号/贷款账号", "资金借入方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"]),
  s5: Object.freeze(["账户名称", "银行结算账号/借据编号/贷款账号", "资金借出方", "币种", "利率", "余额", "贷款开始日期", "贷款截止日期", "备注"]),
  s6_1: Object.freeze(["被担保人", "担保方式", "币种", "担保余额", "担保到期日", "担保合同编号", "备注"]),
  s6_2: Object.freeze(["被担保人", "担保方式", "币种", "担保金额", "担保到期日", "担保合同编号", "备注"]),
  s7: Object.freeze(["银行承兑汇票号码", "结算账户账号", "币种", "票面金额", "出票日", "到期日", "抵（质）押品"]),
  s8: Object.freeze(["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日", "贴现日", "贴现率", "贴现净额"]),
  s9: Object.freeze(["商业汇票号码", "承兑人名称", "币种", "票面金额", "出票日", "到期日"]),
  s10: Object.freeze(["信用证号码", "受益人", "币种", "信用证金额", "到期日", "未使用金额"]),
  s11: Object.freeze(["类别", "合约号码", "贵行卖出币种", "贵行买入币种", "未履行的合约买卖金额", "汇率", "交收日期"]),
  s12: Object.freeze(["证券或其他产权文件名称", "证券代码或产权文件编号", "数量", "币种", "金额"]),
  s13: Object.freeze(["产品名称", "产品类型(封闭式/开放式)", "币种", "持有份额", "产品净值", "购买日", "到期日", "是否被用于担保或存在其他使用限制"]),
  s15: Object.freeze(["资金提供机构名称(即拨入资金的具体机构)", "资金提供机构账号", "资金使用机构名称(即向该具体机构拨出资金)", "资金使用机构账号", "币种", "截至函证基准日拨入或拨出资金余额(拨出填列正数，拨入填列负数)", "备注"])
});

const CIB_PHYSICAL_COLUMNS = Object.freeze({
  ...CIB_TEMPLATE_COLUMNS
});

const CIB_COLLATERAL_APPENDIX_CONFIG = Object.freeze({
  s2: Object.freeze({
    keyColumn: "借款账号",
    targetColumn: "抵（质）押品/担保人"
  }),
  s7: Object.freeze({
    keyColumn: "银行承兑汇票号码",
    targetColumn: "抵（质）押品"
  })
});

function matchesCibIdentityText(raw, rawNorm) {
  const text = String(raw || "");
  const norm = String(rawNorm || "");
  const hasCibNumber = text.includes("兴业银行询证函编号") || norm.includes(normalizeText("兴业银行询证函编号"));
  const hasCibScope = text.includes("函证范围：兴业银行股份有限公司") || norm.includes(normalizeText("函证范围：兴业银行股份有限公司"));
  const hasBankReplyBody = text.includes("以下由被函证银行填列") || norm.includes(normalizeText("以下由被函证银行填列"));
  return hasCibNumber && hasCibScope && hasBankReplyBody;
}

function getTemplateColumnsCIB(sectionId) {
  const columns = CIB_TEMPLATE_COLUMNS[sectionId];
  return Array.isArray(columns) ? columns.slice() : null;
}

function getPhysicalColumnsCIB(sectionId) {
  const columns = CIB_PHYSICAL_COLUMNS[sectionId] || CIB_TEMPLATE_COLUMNS[sectionId];
  return Array.isArray(columns) ? columns.slice() : null;
}

function cleanCellTextCIB(value) {
  return String(value || "")
    .replace(/\s+/g, "")
    .replace(/，，/g, "，")
    .replace(/:\./g, ":")
    .trim();
}

function normalizeNoItemCellCIB(value) {
  return normalizeText(value || "")
    .replace(/[()]/g, "")
    .replace(/[\/\\|]/g, "")
    .replace(/[,\.\-。；;：:，、]/g, "")
    .trim();
}

function isNoItemCellCIB(value) {
  const text = normalizeNoItemCellCIB(value);
  return !text || /^无+$/.test(text) || /^无如有疑问/.test(text) || text === "不适用" || text === "null";
}

function isNoItemGridRowCIB(row) {
  if (!Array.isArray(row) || !row.length) return false;
  return row.every((cell) => isNoItemCellCIB(cell));
}

function normalizeCollateralKeyCIB(value) {
  return String(value || "").replace(/[^0-9A-Za-z]/g, "").trim();
}

function isCollateralPlaceholderCIB(value) {
  const norm = normalizeText(value || "");
  return /(?:押品信息详见附表|抵\(质\)押品.*详见附表|详见附表)/.test(norm);
}

function replaceCollateralPlaceholderCIB(value, collateralText) {
  const current = String(value || "").trim();
  const detail = cleanCellTextCIB(collateralText);
  if (!detail) return current;
  if (!current || normalizeText(current) === normalizeText("押品信息详见附表")) return detail;
  const replaced = current
    .replace(/押品信息详见附表/g, detail)
    .replace(/抵（质）押品信息详见附表/g, detail)
    .replace(/抵\(质\)押品信息详见附表/g, detail);
  return replaced.replace(/；{2,}/g, "；").replace(/;{2,}/g, ";").trim();
}

function detectCollateralHeaderModelCIB(row) {
  if (!Array.isArray(row) || row.length < 2) return null;
  const norms = row.map((cell) => normalizeText(cell || ""));
  let keyIndex = -1;
  let keyColumn = "";
  for (let i = 0; i < norms.length; i++) {
    if (/^借款账号$/.test(norms[i])) {
      keyIndex = i;
      keyColumn = "借款账号";
      break;
    }
    if (/^(?:银行承兑汇票号码|汇票号码)$/.test(norms[i])) {
      keyIndex = i;
      keyColumn = "银行承兑汇票号码";
      break;
    }
  }
  if (keyIndex < 0) return null;

  const detailIndex = norms.findIndex((norm, index) => index !== keyIndex && /抵\(质\)押品/.test(norm));
  if (detailIndex < 0) return null;
  return { keyColumn, keyIndex, detailIndex };
}

function findCollateralAppendixTitleIndicesCIB() {
  const indices = [];
  for (let i = 0; i < flatLines.length; i++) {
    const norm = flatLines[i]?.norm || "";
    if (/^附表,?.*抵\(质\)押品明细$/.test(norm)) indices.push(i);
  }
  return indices;
}

function collectCollateralAppendixRowsCIB() {
  const rows = [];
  for (const titleIndex of findCollateralAppendixTitleIndicesCIB()) {
    const titleLine = flatLines[titleIndex];
    if (!titleLine || !Number.isFinite(titleLine.page)) continue;

    const tailIndex = findReplyTailIndexCIB(titleIndex + 1, flatLines.length) ?? flatLines.length;
    const pages = collectS14PagesInRangeCIB(titleIndex + 1, tailIndex);
    let activeModel = null;

    for (const pageNo of pages) {
      const artifact = pageArtifacts.get(pageNo);
      if (!artifact) continue;

      const tailLine = flatLines[tailIndex] || null;
      const scanTop = pageNo === titleLine.page && Number.isFinite(titleLine.y)
        ? Math.min(artifact.height || Number.MAX_SAFE_INTEGER, titleLine.y + 4)
        : 0;
      const scanBottom = tailLine?.page === pageNo && Number.isFinite(tailLine.y)
        ? Math.max(scanTop + 12, tailLine.y - 4)
        : (artifact.height || Number.MAX_SAFE_INTEGER);

      const pageTables = detectGridTablesOnPage(pageNo, {
        scanTop,
        scanBottom,
        minHorizontalSpan: 14,
        minVerticalSpan: 8,
        minTableHeight: 16,
        minRowHeight: 8,
        mergeTolerance: 4,
        minBoundaryGap: 6
      });

      for (const pageTable of pageTables) {
        const frame = buildGridFrameFromPageTable(pageTable, null, null);
        if (!frame?.rowBounds?.length || !frame?.colBounds?.length) continue;
        const matrix = buildMatrixFromFrame(pageNo, frame, {
          splitTextItemsByColumnBounds: true,
          rowCapturePad: 3,
          colCapturePad: 0,
          minRowHeight: 8
        });
        const matrixRows = (matrix?.rows || []).filter((row) => Array.isArray(row) && row.some((cell) => String(cell || "").trim()));
        if (!matrixRows.length) continue;
        const tableTextNorm = normalizeText(matrixRows.flat().join(""));
        if (/银行确认/.test(tableTextNorm)) continue;

        const headerModel = detectCollateralHeaderModelCIB(matrixRows[0]);
        let model = headerModel || activeModel;
        if (!model) continue;
        if (headerModel) activeModel = headerModel;

        const dataRows = headerModel ? matrixRows.slice(1) : matrixRows;
        for (const row of dataRows) {
          rows.push({
            keyColumn: model.keyColumn,
            key: cleanCellTextCIB(row[model.keyIndex] || ""),
            detail: cleanCellTextCIB(row[model.detailIndex] || "")
          });
        }
      }
    }
  }
  return rows;
}

function startsNewCollateralBlockCIB(detail) {
  const norm = normalizeText(detail || "");
  return /^押品\d+[:：]/.test(norm) || /^抵\(质\)押品/.test(norm);
}

function buildCollateralMapFromRowsCIB(rows) {
  const map = new Map();
  let current = null;

  function flush() {
    if (!current) return;
    const detail = cleanCellTextCIB(current.detail);
    if (detail) {
      for (const key of current.keys) {
        if (!key) continue;
        const existing = map.get(key);
        map.set(key, existing && existing !== detail ? `${existing}；${detail}` : detail);
      }
    }
    current = null;
  }

  for (const row of rows || []) {
    const key = normalizeCollateralKeyCIB(row?.key || "");
    const detail = cleanCellTextCIB(row?.detail || "");
    if (!key && !detail) continue;

    if (key && detail && startsNewCollateralBlockCIB(detail)) {
      flush();
      current = { keys: [key], detail };
      continue;
    }

    if (key) {
      if (!current) current = { keys: [key], detail: "" };
      else if (!current.keys.includes(key)) current.keys.push(key);
      if (detail) current.detail += detail;
      continue;
    }

    if (detail && current) current.detail += detail;
  }

  flush();
  return map;
}

function getCollateralAppendixMapCIB(keyColumn) {
  const appendixRows = collectCollateralAppendixRowsCIB().filter((row) => row.keyColumn === keyColumn);
  return buildCollateralMapFromRowsCIB(appendixRows);
}

function applyCollateralAppendixReplacementCIB(sectionId, result) {
  const config = CIB_COLLATERAL_APPENDIX_CONFIG[sectionId];
  const table = result?.table;
  if (!config || !table?.columns?.length || !Array.isArray(table.rows)) return result;

  const keyIndex = table.columns.indexOf(config.keyColumn);
  const targetIndex = table.columns.indexOf(config.targetColumn);
  if (keyIndex < 0 || targetIndex < 0) return result;

  const appendixMap = getCollateralAppendixMapCIB(config.keyColumn);
  if (!appendixMap.size) return result;

  let replacements = 0;
  table.rows = table.rows.map((row) => {
    const next = Array.isArray(row) ? row.slice() : [];
    const key = normalizeCollateralKeyCIB(next[keyIndex] || "");
    const collateral = appendixMap.get(key);
    if (!key || !collateral || !isCollateralPlaceholderCIB(next[targetIndex])) return next;
    next[targetIndex] = replaceCollateralPlaceholderCIB(next[targetIndex], collateral);
    replacements++;
    return next;
  });

  if (replacements > 0) {
    return {
      ...result,
      table,
      debug: [result.debug, `collateral-appendix:${config.keyColumn} replacements=${replacements}`].filter(Boolean).join("\n")
    };
  }
  return result;
}

function isNoiseLineCIB(line) {
  const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
  if (!norm) return true;
  if (/^银行询证函$/.test(norm)) return true;
  if (/^兴业银行询证函编号[:：]?[A-Z0-9]+$/.test(norm)) return true;
  if (/^(客户名称|客户授权日期|函证基准日期|函证范围|原询证函编号)[:：]/.test(norm)) return true;
  if (/^以下由被函证银行填列$/.test(norm)) return true;
  if (/^第\d+页共\d+页$/.test(norm)) return true;
  if (/^银行确认$/.test(norm)) return true;
  if (/^本行确认在上述1-14项及附表/.test(norm)) return true;
  if (/^\d{4}年\d{1,2}月\d{1,2}日经办人[:：]/.test(norm)) return true;
  if (/^复核人[:：]/.test(norm)) return true;
  if (/^\(银行盖章\)$/.test(norm)) return true;
  if (typeof isNoiseNorm === "function" && isNoiseNorm(norm)) return true;
  return false;
}

function findReplyTailIndexCIB(start, end) {
  const safeStart = Math.max(0, start ?? 0);
  const safeEnd = Math.min(end ?? flatLines.length, flatLines.length);
  for (let i = safeStart; i < safeEnd; i++) {
    const norm = flatLines[i]?.norm || "";
    if (!norm) continue;
    if (
      /^兴业银行询证函编号[:：]?[A-Z0-9]+$/.test(norm) &&
      flatLines.slice(i + 1, Math.min(i + 5, safeEnd)).some((line) => /^银行确认$/.test(line?.norm || ""))
    ) {
      return i;
    }
    if (/^(附表,银行借款抵\(质\)押品明细|银行确认|本行确认在上述1-14项及附表|\d{4}年\d{1,2}月\d{1,2}日经办人[:：])/.test(norm)) return i;
  }
  return null;
}

function resolveSectionEndIndexCIB(section) {
  const rawEnd = Math.min(section?.endIndex ?? flatLines.length, flatLines.length);
  if (!section?.found) return rawEnd;
  if (section.id !== "s15") return rawEnd;
  const start = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
  const tailIndex = findReplyTailIndexCIB(start, rawEnd);
  return tailIndex != null ? tailIndex : rawEnd;
}

function isSectionTitleLineCIB(line) {
  const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
  if (!norm) return false;
  return getStrategy().sectionDefs.some((def) => def?.re && def.re.test(norm));
}

function collectMeaningfulSectionLinesCIB(section, contentStartIndex) {
  const start = Math.max(0, contentStartIndex ?? section?.matchEndIndex ?? section?.startIndex ?? 0);
  const end = resolveSectionEndIndexCIB(section);
  const out = [];
  for (let i = start; i < end; i++) {
    const line = flatLines[i];
    if (!line?.norm) continue;
    if (isNoiseLineCIB(line) || isDashLineNorm(line.norm)) continue;
    out.push(line);
  }
  return out;
}

function cloneTableCIB(table) {
  return {
    columns: Array.isArray(table?.columns) ? table.columns.slice() : [],
    rows: Array.isArray(table?.rows) ? table.rows.map((row) => Array.isArray(row) ? row.slice() : []) : []
  };
}

function normalizeParsedGridResultCIB(sectionId, result) {
  if (!result?.table) return result ? { ...result } : result;
  const table = cloneTableCIB(result.table);
  const physicalColumns = getPhysicalColumnsCIB(sectionId) || [];
  if (physicalColumns.length) {
    table.columns = physicalColumns.slice();
  }
  table.rows = (table.rows || [])
    .filter((row) => {
      if (isNoItemGridRowCIB(row)) return false;
      if (physicalColumns.length && looksLikeExpectedGridHeader(row, physicalColumns)) return false;
      return true;
    })
    .map((row) => row.map(cleanCellTextCIB));

  projectPhysicalColumnsToTemplateCIB(sectionId, table);

  if (!table.rows.length) {
    return {
      table: null,
      debug: [result.debug, "ONLY_WU_TABLE"].filter(Boolean).join("\n"),
      error: "ONLY_WU"
    };
  }

  return { ...result, table };
}

function projectPhysicalColumnsToTemplateCIB(sectionId, table) {
  const templateColumns = getTemplateColumnsCIB(sectionId);
  if (!templateColumns?.length || !table) return;

  if (sectionId === "s7" && table.columns.length === templateColumns.length + 1) {
    table.rows = (table.rows || []).map((row) => row.slice(0, templateColumns.length));
    table.columns = templateColumns.slice();
    return;
  }

  if (sectionId === "s15" && table.columns.length === templateColumns.length + 1) {
    table.rows = (table.rows || []).map((row) => row.slice(1));
    table.columns = templateColumns.slice();
    return;
  }

  if (table.columns.length === templateColumns.length) {
    table.columns = templateColumns.slice();
  }
}

function shouldHideParsedGridTableCIB(sectionId, table) {
  if (!table || !Array.isArray(table.rows) || !table.rows.length) return true;
  const physicalColumns = getPhysicalColumnsCIB(sectionId) || [];
  const templateColumns = getTemplateColumnsCIB(sectionId) || [];
  return table.rows.every((row) =>
    isNoItemGridRowCIB(row) ||
    (physicalColumns.length > 0 && looksLikeExpectedGridHeader(row, physicalColumns)) ||
    (templateColumns.length > 0 && looksLikeExpectedGridHeader(row, templateColumns))
  );
}

function getPageBreakAnchorColumnsCIB(sectionId) {
  const columns = getPhysicalColumnsCIB(sectionId) || [];
  if (!columns.length) return null;
  return columns.map((_, index) => index).filter((index) => index < columns.length - 1);
}

function getNewRowSignalColumnsCIB(sectionId) {
  const mapping = {
    s1: [1, 2, 5, 6, 9],
    s2: [1, 3, 4, 5, 6],
    s3: [1, 2, 3],
    s4: [1, 3, 4, 5, 6],
    s5: [1, 3, 4, 5, 6],
    s6_1: [2, 3, 4, 5],
    s6_2: [2, 3, 4, 5],
    s7: [1, 3, 4, 5],
    s8: [2, 3, 4, 5, 6, 7, 8],
    s9: [2, 3, 4, 5],
    s10: [2, 3, 4, 5],
    s11: [2, 3, 4, 5, 6],
    s12: [2, 3, 4],
    s13: [2, 3, 4, 5, 6, 7],
    s15: [1, 3, 5, 6]
  };
  return mapping[sectionId] ? mapping[sectionId].slice() : null;
}

function getRequiredNewRowSignalCountCIB(sectionId) {
  if (sectionId === "s3") return 1;
  return 2;
}

function buildGridParseResultCIB(sectionId, start, end) {
  const result = parseTableByHardConstraints(sectionId, {
    type: "grid-lines",
    startIndex: start,
    endIndex: end,
    acceptLine(line) {
      return !!line?.norm && !isNoiseLineCIB(line) && !isDashLineNorm(line.norm) && !isSectionTitleLineCIB(line);
    },
    useTableFrame: true,
    enableLegacyLineFallback: false,
    expectedColumns: getPhysicalColumnsCIB(sectionId),
    splitTextItemsByColumnBounds: true,
    mergePageBreakFragments: true,
    pageBreakAnchorColumns: getPageBreakAnchorColumnsCIB(sectionId),
    pageBreakNewRowSignalColumns: getNewRowSignalColumnsCIB(sectionId),
    pageBreakRequiredNewRowSignalCount: getRequiredNewRowSignalCountCIB(sectionId),
    headerRows: 1,
    continuationHeaderRows: 0,
    titleGap: 8,
    bandPadding: 28,
    rowCapturePad: 3,
    colCapturePad: 0,
    minHorizontalSpan: 14,
    minVerticalSpan: 8,
    minTableHeight: 16,
    minRowHeight: 8,
    mergeTolerance: 4,
    minBoundaryGap: 6,
    pageBreakColumnTolerance: 7,
    pageBreakContinuationTopRatio: 0.25,
    pageBreakPreviousBottomRatio: 0.25
  });
  return normalizeParsedGridResultCIB(sectionId, result);
}

function preparseVisibilityTableCIB(section, contentStartIndex) {
  if (!section) return null;
  if (section.__cibVisibilityParse !== undefined) return section.__cibVisibilityParse;
  const start = Math.max(0, contentStartIndex ?? section?.matchEndIndex ?? section?.startIndex ?? 0);
  const end = resolveSectionEndIndexCIB(section);
  if (end <= start) {
    section.__cibVisibilityParse = { table: null, debug: "EMPTY_RANGE", error: "EMPTY_RANGE" };
    return section.__cibVisibilityParse;
  }
  section.__cibVisibilityParse = buildGridParseResultCIB(section.id, start, end);
  return section.__cibVisibilityParse;
}

function isS14SubitemTitleCIB(line) {
  const norm = typeof line === "string" ? normalizeText(line) : (line?.norm || "");
  return /^14[\.,]?其他-/.test(norm);
}

function collectS14SubitemRangesCIB(section) {
  const start = Math.max(0, section?.startIndex ?? section?.matchEndIndex ?? 0);
  const end = Math.min(section?.endIndex ?? flatLines.length, flatLines.length);
  const titles = [];
  for (let i = start; i < end; i++) {
    const line = flatLines[i];
    if (!line?.norm || isNoiseLineCIB(line)) continue;
    if (isS14SubitemTitleCIB(line)) {
      titles.push({ index: i, page: line.page, y: line.y, title: String(line.text || line.norm || "").trim() });
    }
  }

  return titles.map((title, index) => {
    const nextTitle = titles[index + 1] || null;
    const boundaryLine = nextTitle || flatLines[end] || null;
    return {
      ...title,
      endIndex: nextTitle?.index ?? end,
      nextBoundary: boundaryLine
        ? { page: boundaryLine.page, y: boundaryLine.y, index: boundaryLine.index ?? (nextTitle?.index ?? end) }
        : null
    };
  });
}

function collectS14PagesInRangeCIB(startIndex, endIndex) {
  const pages = new Set();
  const start = Math.max(0, startIndex);
  const end = Math.min(endIndex, flatLines.length);
  for (let i = start; i < end; i++) {
    const page = flatLines[i]?.page;
    if (Number.isFinite(page)) pages.add(page);
  }
  return Array.from(pages).sort((a, b) => a - b);
}

function buildS14MatricesForRangeCIB(range) {
  const pages = collectS14PagesInRangeCIB(range.index + 1, range.endIndex);
  const matrices = [];
  for (const pageNo of pages) {
    const artifact = pageArtifacts.get(pageNo);
    if (!artifact) continue;

    const currentTitleY = range.page === pageNo && Number.isFinite(range.y) ? range.y : null;
    const nextBoundaryY = range.nextBoundary?.page === pageNo && Number.isFinite(range.nextBoundary.y) ? range.nextBoundary.y : null;
    const scanTop = currentTitleY != null ? Math.max(0, currentTitleY - 4) : 0;
    const scanBottom = nextBoundaryY != null
      ? Math.min(artifact.height || Number.MAX_SAFE_INTEGER, nextBoundaryY - 4)
      : (artifact.height || Number.MAX_SAFE_INTEGER);

    const pageTables = detectGridTablesOnPage(pageNo, {
      scanTop,
      scanBottom,
      minHorizontalSpan: 14,
      minVerticalSpan: 8,
      minTableHeight: 16,
      minRowHeight: 8,
      mergeTolerance: 4,
      minBoundaryGap: 6
    });

    for (const pageTable of pageTables) {
      const frame = buildGridFrameFromPageTable(pageTable, null, null);
      const matrix = buildMatrixFromFrame(pageNo, frame, {
        splitTextItemsByColumnBounds: true,
        rowCapturePad: 3,
        colCapturePad: 0,
        minRowHeight: 8
      });
      if (matrix?.rows?.length) matrices.push(matrix);
    }
  }
  return matrices;
}

function formatS14DataRowCIB(title, header, row) {
  const pairs = [];
  const width = Math.max(header?.length || 0, row?.length || 0);
  for (let i = 0; i < width; i++) {
    const key = cleanCellTextCIB(header?.[i] || "");
    const value = cleanCellTextCIB(row?.[i] || "");
    if (!key || isNoItemCellCIB(key) || !value || isNoItemCellCIB(value)) continue;
    pairs.push(`${key}：${value}；`);
  }
  if (!pairs.length) return "";
  return `${String(title || "").trim().replace(/[：:]\s*$/, "")}：${pairs.join("")}`;
}

function isS14HeaderRowCIB(row, currentHeader) {
  if (!Array.isArray(row) || !row.length || !currentHeader?.length) return false;
  if (typeof looksLikeExpectedGridHeader === "function" && looksLikeExpectedGridHeader(row, currentHeader)) {
    return true;
  }
  const rowNorm = row.map((cell) => normalizeText(cell || ""));
  const headerNorm = currentHeader.map((cell) => normalizeText(cell || ""));
  let matched = 0;
  for (let i = 0; i < Math.min(rowNorm.length, headerNorm.length); i++) {
    if (rowNorm[i] && rowNorm[i] === headerNorm[i]) matched++;
  }
  return matched >= Math.min(2, headerNorm.filter(Boolean).length);
}

function formatS14MatrixBlocksCIB(title, rows, state = {}) {
  const parts = [];
  let header = Array.isArray(state.header) ? state.header : null;
  for (const row of rows || []) {
    if (!Array.isArray(row) || !row.length) continue;
    if (isNoItemGridRowCIB(row)) continue;
    if (!header) {
      header = row;
      state.header = header;
      continue;
    }
    if (isS14HeaderRowCIB(row, header)) {
      header = row;
      state.header = header;
      continue;
    }
    const formatted = formatS14DataRowCIB(title, header, row);
    if (formatted) parts.push(formatted);
  }
  return parts;
}

function parseS14SubtablesCIB(section) {
  if (!section) return { table: null, debug: "S14_NO_SECTION", error: "NO_SECTION" };
  const rows = [];
  const ranges = collectS14SubitemRangesCIB(section);
  for (const range of ranges) {
    const matrices = buildS14MatricesForRangeCIB(range);
    const state = { header: null };
    for (const matrix of matrices) {
      for (const content of formatS14MatrixBlocksCIB(range.title, matrix.rows, state)) {
        rows.push([content]);
      }
    }
  }
  for (const summary of collectS14SummaryRowsCIB(section)) {
    rows.push([summary]);
  }

  if (!rows.length) {
    return { table: null, debug: "source=grid-lines-s14-subtables\nS14_ONLY_WU_SUBTABLES", error: "ONLY_WU" };
  }
  return {
    table: { columns: ["内容"], rows },
    debug: "source=grid-lines-s14-subtables",
    error: null
  };
}

function normalizeS14SummaryBoxTextCIB(value) {
  let text = String(value || "").replace(/\s+/g, "").trim();
  if (!text) return "";

  const markers = [
    "2、银行借款",
    "3、指定期间内注销的银行存款账户",
    "4、本公司作为委托人的委托贷款",
    "5、本公司作为借款人的委托贷款",
    "6.1、本公司为其他单位提供的、以贵行为担保受益人的担保",
    "6.2、贵行向本公司提供的担保",
    "7、本公司为出票人且由贵行承兑而尚未支付的银行承兑汇票",
    "8、本公司向贵行已贴现而尚未到期的商业汇票",
    "9、本公司为持票人且由贵行托收",
    "10、本公司为申请人",
    "11、本公司与贵行之间未履行完毕的外汇买卖合约",
    "12、本公司存放于贵行托管的证券或其他产权文件",
    "13、本公司购买的由贵行发行的未到期银行理财产品",
    "14、其他-票据池在池明细",
    "附表、资金归集明细",
    "14、其他-数字人民币对公钱包存款信息",
    "14、其他-贵金属交易",
    "14、其他-衍生品"
  ];

  for (const marker of markers) {
    text = text.split(marker).join(`；${marker}`);
  }

  return text.replace(/^；+/, "").replace(/；{2,}/g, "；");
}

function collectS14SummaryRowsByGridFrameCIB(summaryTitleIndex, end) {
  const titleLine = flatLines[summaryTitleIndex];
  if (!titleLine || !Number.isFinite(titleLine.page)) return [];

  const pages = collectS14PagesInRangeCIB(summaryTitleIndex + 1, end);
  for (const pageNo of pages) {
    const artifact = pageArtifacts.get(pageNo);
    if (!artifact) continue;

    const isSamePage = pageNo === titleLine.page;
    const scanTop = isSamePage && Number.isFinite(titleLine.y)
      ? Math.min(artifact.height || Number.MAX_SAFE_INTEGER, titleLine.y + 4)
      : 0;
    const pageEndLines = flatLines.slice(summaryTitleIndex + 1, end).filter((line) => line?.page === pageNo);
    const lastLineY = pageEndLines.reduce((max, line) => Number.isFinite(line?.y) ? Math.max(max, line.y) : max, 0);
    const scanBottom = lastLineY > 0 ? Math.min(artifact.height || Number.MAX_SAFE_INTEGER, lastLineY + 24) : (artifact.height || Number.MAX_SAFE_INTEGER);

    const pageTables = detectGridTablesOnPage(pageNo, {
      scanTop,
      scanBottom,
      minHorizontalSpan: 14,
      minVerticalSpan: 8,
      minTableHeight: 48,
      minRowHeight: 8,
      mergeTolerance: 4,
      minBoundaryGap: 6
    });

    for (const pageTable of pageTables) {
      const width = (pageTable.right || 0) - (pageTable.left || 0);
      const height = (pageTable.bottom || 0) - (pageTable.top || 0);
      if (width < 300 || height < 48) continue;

      const frame = buildGridFrameFromPageTable(pageTable, null, null);
      if (!frame?.rowBounds?.length || !frame?.colBounds?.length) continue;

      const matrix = buildMatrixFromFrame(pageNo, frame, {
        splitTextItemsByColumnBounds: true,
        rowCapturePad: 3,
        colCapturePad: 0,
        minRowHeight: 8
      });
      const cellText = (matrix?.rows || []).flat().join("");
      const summaryText = normalizeS14SummaryBoxTextCIB(cellText);
      const norm = normalizeText(summaryText);
      if (/^1[\.,]?银行存款/.test(norm) && /14[\.,]?其他-/.test(norm)) {
        return [`14、其他说明：${summaryText}`];
      }
    }
  }

  return [];
}

function collectS14SummaryRowsCIB(section) {
  const start = Math.max(0, section?.startIndex ?? section?.matchEndIndex ?? 0);
  const end = Math.min(resolveSectionEndIndexCIB(section), flatLines.length);
  let summaryTitleIndex = -1;
  for (let i = start; i < end; i++) {
    const line = flatLines[i];
    const norm = line?.norm || "";
    if (!norm || isNoiseLineCIB(line)) continue;
    if (/^14[\.,]?其他$/.test(norm)) {
      summaryTitleIndex = i;
    }
  }

  if (summaryTitleIndex < 0) {
    const fallbackLines = [];
    for (let i = start; i < end; i++) {
      const line = flatLines[i];
      const norm = line?.norm || "";
      if (!norm || isNoiseLineCIB(line)) continue;
      if (/^14[\.,]?其他-.*:/.test(norm) || /^附表,?资金归集明细:/.test(norm)) {
        fallbackLines.push(String(line.text || "").trim());
      }
    }
    if (!fallbackLines.length) return [];
    return [`14、其他说明：${fallbackLines.join("；")}`];
  }

  const framedRows = collectS14SummaryRowsByGridFrameCIB(summaryTitleIndex, end);
  if (framedRows.length) return framedRows;

  const summaryItems = [];
  for (let i = summaryTitleIndex + 1; i < end; i++) {
    const line = flatLines[i];
    const norm = line?.norm || "";
    if (!norm || isNoiseLineCIB(line) || isDashLineNorm(norm)) continue;

    const text = String(line.text || "").trim();
    if (!text) continue;

    const startsItem = /^(?:\d+(?:\.\d+)?)[、,]/.test(norm) || /^附表,?资金归集明细[:：]/.test(norm);
    if (startsItem || !summaryItems.length) {
      summaryItems.push(text);
    } else {
      summaryItems[summaryItems.length - 1] += text;
    }
  }

  if (!summaryItems.length) return [];
  return [`14、其他说明：${summaryItems.join("；")}`];
}

function detectNoItemSectionCIB(section, contentStartIndex) {
  if (!section) return false;
  const lines = collectMeaningfulSectionLinesCIB(section, contentStartIndex);
  if (!lines.length) return true;

  if (section.id === "s14") {
    const parsed = section.__cibS14ContentParse || parseS14SubtablesCIB(section);
    section.__cibS14ContentParse = parsed;
    return !parsed?.table;
  }

  const parsed = preparseVisibilityTableCIB(section, contentStartIndex);
  return !parsed?.table || shouldHideParsedGridTableCIB(section.id, parsed.table);
}

function parseSectionToTableCIB(sectionId) {
  const section = sections.get(sectionId);
  if (!section || !section.found || section.hidden) {
    return { table: null, debug: "NOT_FOUND_OR_HIDDEN", error: "NOT_FOUND_OR_HIDDEN" };
  }

  if (sectionId === "s14") {
    const parsed = section.__cibS14ContentParse || parseS14SubtablesCIB(section);
    section.__cibS14ContentParse = parsed;
    if (parsed?.table) return parsed;
    section.hidden = true;
    return { table: null, debug: parsed?.debug || "ONLY_WU", error: parsed?.error || "ONLY_WU" };
  }

  const start = Math.max(0, section.matchEndIndex ?? section.startIndex ?? 0);
  const end = resolveSectionEndIndexCIB(section);
  if (end <= start) {
    return { table: null, debug: "EMPTY_RANGE", error: "EMPTY_RANGE" };
  }

  const result = section.__cibVisibilityParse || buildGridParseResultCIB(sectionId, start, end);
  if (!result?.table || shouldHideParsedGridTableCIB(sectionId, result.table)) {
    section.hidden = true;
    return {
      table: null,
      debug: result?.debug || "ONLY_WU",
      error: result?.error || "ONLY_WU"
    };
  }
  return applyCollateralAppendixReplacementCIB(sectionId, result);
}

function normalizeParsedTableColumnsCIB(sectionId, table) {
  if (!table || !Array.isArray(table.columns)) return;
  if (sectionId === "s14") {
    table.columns = ["内容"];
    return;
  }
  const templateColumns = getTemplateColumnsCIB(sectionId);
  if (!templateColumns?.length) return;
  projectPhysicalColumnsToTemplateCIB(sectionId, table);
  table.columns = templateColumns.slice();
}

// ===== 开发源码/通用引擎/app-init.js =====
document.getElementById("versionPill").textContent = APP_VERSION;
setUIEnabled(false);
initSectionsState();
setProgress(0, 0);
bindSectionsListDelegationOnce();
bindKamiLiquidPointer(document);
runLayoutSmokeTests();
Promise.resolve(initializeDebugHooks()).catch((err) => {
  console.error(err);
});
window.addEventListener("resize", () => {
  requestAnimationFrame(syncPanelAlignment);
});
