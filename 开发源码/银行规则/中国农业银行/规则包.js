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
