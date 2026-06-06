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
