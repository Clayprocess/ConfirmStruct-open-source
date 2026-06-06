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
