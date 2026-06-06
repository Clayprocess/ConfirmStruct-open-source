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
