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
