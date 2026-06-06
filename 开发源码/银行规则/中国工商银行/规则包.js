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
