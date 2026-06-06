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
