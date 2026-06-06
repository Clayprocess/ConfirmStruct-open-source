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
