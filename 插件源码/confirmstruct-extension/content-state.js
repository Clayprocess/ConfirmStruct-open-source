(function attachConfirmStructContentState(global) {
  const STEP_DEFINITIONS = [
    { id: "capture", label: "获取 PDF", tooltip: "从当前函证页面获取回函 PDF。" },
    { id: "parse", label: "解析回函", tooltip: "识别银行与询证项表格。" },
    { id: "excel", label: "生成 Excel", tooltip: "为可导入询证项生成标准 Excel。" },
    { id: "upload", label: "放入页面", tooltip: "把 Excel 放入页面上传入口。" },
    { id: "review", label: "人工复核", tooltip: "请人工校验、保存并最终提交。" }
  ];

  const STATUS_COPY = {
    capture: {
      label: "待获取 PDF",
      text: "等待左侧 PDF 预览加载。",
      tooltip: "插件只在已更新详情页监听当前左侧预览 PDF。"
    },
    reading: {
      label: "获取中",
      text: "正在确认左侧预览 PDF。",
      tooltip: "已发现候选数据，正在用 %PDF- 文件头校验。"
    },
    ready: {
      label: "可导入",
      text: "已生成可导入 Excel。",
      tooltip: "请确认询证项清单，然后导入到系统上传入口。"
    },
    import: {
      label: "导入中",
      text: "正在放入系统上传入口。",
      tooltip: "正在把已生成的 Excel 写入页面对应上传入口。"
    },
    review: {
      label: "待人工复核",
      text: "Excel 已放入上传入口。",
      tooltip: "下一步请在目标页面中人工校验并完成后续动作。"
    },
    empty: {
      label: "无可导入",
      text: "当前 PDF 未生成可导入 Excel。",
      tooltip: "请查看询证项状态或详情，确认是否需要重新获取 PDF。"
    },
    error: {
      label: "需处理",
      text: "当前任务存在异常。",
      tooltip: "请查看异常卡片或详情，再决定是否重新获取 PDF。"
    },
    paused: {
      label: "已暂停",
      text: "已停止捕获 PDF。",
      tooltip: "需要继续时，可重新获取 PDF。"
    }
  };

  const LEVEL_TO_TONE = {
    info: "info",
    success: "success",
    warn: "warn",
    warning: "warn",
    error: "error"
  };

  function createInitialState() {
    return {
      status: {
        text: "等待已更新页面",
        level: "info"
      },
      parseResult: null,
      importReport: null,
      importInProgress: false
    };
  }

  function deriveViewModel(state) {
    const safeState = state || createInitialState();
    const parseResult = safeState.parseResult || null;
    const importReport = safeState.importReport || null;
    const payloads = getPayloads(parseResult);
    const failedCount = countArray(parseResult?.failedSectionIds);
    const phase = derivePhase(safeState, parseResult, importReport, payloads);
    const status = deriveStatus(safeState, parseResult, importReport, phase, failedCount);
    const summary = deriveSummary(parseResult, payloads, failedCount);
    const steps = deriveSteps(parseResult, importReport, payloads, phase);
    const sections = deriveSections(parseResult, payloads);
    const importButton = deriveImportButton(parseResult, payloads, safeState.importInProgress);
    const resultCard = deriveResultCard(importReport);
    const collapsed = deriveCollapsed(status, summary, importButton, payloads);

    return {
      phase,
      status,
      summary,
      steps,
      sections,
      importButton,
      resultCard,
      details: deriveDetails(safeState, parseResult, importReport, payloads),
      collapsed
    };
  }

  function derivePhase(state, parseResult, importReport, payloads) {
    if (state?.importInProgress) return "import";
    if (importReport) {
      const failed = countArray(importReport.failed);
      if (importReport.success && failed === 0) return "review";
      return "error";
    }
    if (parseResult) {
      if (!parseResult.ok) return "error";
      if (payloads.length > 0) return "ready";
      return "empty";
    }
    const text = normalizeText(state?.status?.text);
    const level = normalizeLevel(state?.status?.level);
    if (level === "error") return "error";
    if (text.includes("已停止捕获")) return "paused";
    if (
      text.includes("候选") ||
      text.includes("校验") ||
      text.includes("确认 PDF") ||
      text.includes("左侧 PDF") ||
      text.includes("当前回函 PDF") ||
      text.includes("解析")
    ) return "reading";
    return "capture";
  }

  function deriveStatus(state, parseResult, importReport, phase, failedCount) {
    const base = STATUS_COPY[phase] || STATUS_COPY.capture;
    const levelTone = LEVEL_TO_TONE[normalizeLevel(state?.status?.level)] || "info";
    let tone = baseToneForPhase(phase, levelTone);
    let label = base.label;
    let text = base.text;
    let tooltip = base.tooltip;
    let shortLabel = label.replace("待", "");

    if (phase === "ready") {
      const count = getPayloads(parseResult).length;
      text = count > 0 ? `已准备 ${count} 个 Excel。` : base.text;
      shortLabel = "可导入";
      if (failedCount > 0) {
        tone = "warn";
        tooltip = `已有 ${count} 个 Excel 可导入，另有 ${failedCount} 项需要关注。`;
      }
    }

    if (phase === "review") {
      const imported = countArray(importReport?.imported);
      text = imported > 0 ? `已导入 ${imported} 个 Excel。` : base.text;
      shortLabel = "待复核";
    }

    if (phase === "error" && parseResult && !parseResult.ok) {
      if (parseResult.status === "UNSUPPORTED_BANK") {
        label = "未适配";
        text = sanitizeUserText(parseResult.reason || "该银行暂未适配，请联系维护者配置银行规则。");
        tooltip = "该银行尚未配置解析规则，已停止自动处理。";
        shortLabel = "未适配";
        tone = "warn";
      } else {
        label = "解析异常";
        text = sanitizeUserText(parseResult.reason || parseResult.status || base.text);
        tooltip = "PDF 已获取，但解析未完成。可查看详情后重新获取 PDF。";
        shortLabel = "异常";
      }
    }

    if (phase === "error" && importReport) {
      const failed = countArray(importReport.failed);
      label = failed > 0 ? "导入异常" : "导入需确认";
      text = sanitizeUserText(importReport.error || "导入未完成，请查看结果。");
      tooltip = "请先处理异常项，再重新导入或人工补充。";
      shortLabel = "异常";
    }

    if (phase === "paused") {
      shortLabel = "已暂停";
    }

    return {
      label,
      shortLabel,
      text,
      rawText: normalizeText(state?.status?.text),
      tone,
      tooltip
    };
  }

  function baseToneForPhase(phase, levelTone) {
    if (phase === "ready" || phase === "review") return "success";
    if (phase === "empty" || phase === "paused") return "warn";
    if (phase === "error") return "error";
    return levelTone;
  }

  function deriveSummary(parseResult, payloads, failedCount) {
    const foundCount = countArray(parseResult?.foundSectionIds);
    const hiddenCount = countArray(parseResult?.hiddenSectionIds);
    return {
      bank: {
        label: "银行",
        value: parseResult?.bankName || parseResult?.bankId || "待识别",
        tooltip: "当前 PDF 识别出的回函银行。"
      },
      pages: {
        label: "页数",
        value: Number(parseResult?.pdfPageCount || 0),
        suffix: "页",
        tooltip: "本次 PDF 的总页数。"
      },
      sections: {
        label: "有效项",
        value: Math.max(0, foundCount - hiddenCount),
        suffix: "项",
        tooltip: "识别到且需要关注的询证项数量。"
      },
      importable: {
        label: "Excel",
        value: payloads.length,
        suffix: "个",
        tooltip: "可自动放入系统上传入口的 Excel 数量。"
      },
      hidden: {
        label: "跳过",
        value: hiddenCount,
        suffix: "项",
        tooltip: "识别到但无需导入的询证项。"
      },
      failed: {
        label: "异常",
        value: failedCount,
        suffix: "项",
        tooltip: "解析或导入过程中需要处理的询证项。"
      }
    };
  }

  function deriveSteps(parseResult, importReport, payloads, phase) {
    const steps = STEP_DEFINITIONS.map((step) => ({ ...step, status: "pending" }));
    const [capture, parse, excel, upload, review] = steps;

    if (!parseResult) {
      capture.status = phase === "error" ? "failed" : phase === "paused" ? "skipped" : "active";
      return steps;
    }

    capture.status = "done";
    if (!parseResult.ok) {
      parse.status = "failed";
      return steps;
    }

    parse.status = "done";
    excel.status = payloads.length > 0 ? "done" : "skipped";

    if (phase === "import") {
      upload.status = "active";
      return steps;
    }

    if (!importReport) {
      upload.status = payloads.length > 0 ? "active" : "pending";
      return steps;
    }

    const failed = countArray(importReport.failed);
    upload.status = importReport.success && failed === 0 ? "done" : "failed";
    review.status = upload.status === "done" ? "active" : "pending";
    return steps;
  }

  function deriveSections(parseResult, payloads) {
    const payloadBySection = new Map(payloads.map((payload) => [payload.sectionId, payload]));
    const failedIds = new Set(Array.isArray(parseResult?.failedSectionIds) ? parseResult.failedSectionIds : []);
    const sections = Array.isArray(parseResult?.sections) ? parseResult.sections : [];
    const rows = [];
    const seen = new Set();

    for (const section of sections) {
      if (!section?.found && !section?.hidden && !section?.parsed) continue;
      const row = deriveSectionRow(section, payloadBySection.get(section.id), failedIds.has(section.id));
      if (row.id) seen.add(row.id);
      if (isActionableSectionRow(row)) rows.push(row);
    }

    for (const payload of payloads) {
      if (!payload?.sectionId || seen.has(payload.sectionId)) continue;
      rows.push(derivePayloadSectionRow(payload));
    }

    return rows;
  }

  function isActionableSectionRow(row) {
    return row?.status === "ready" || row?.status === "failed";
  }

  function derivePayloadSectionRow(payload) {
    return {
      id: payload.sectionId,
      label: payload.label || payload.sectionId,
      meta: `${Number(payload.rowCount || 0)} 行`,
      status: "ready",
      statusLabel: "将导入",
      rowCount: Number(payload.rowCount || 0),
      tooltip: "已生成 Excel，将自动放入系统对应上传入口。",
      detail: "已生成可导入 Excel。"
    };
  }

  function deriveSectionRow(section, payload, failed) {
    const rowCount = Number(section.rowCount || payload?.rowCount || 0);
    const page = section.page ? `P${section.page}` : "页码待识别";
    let status = "pending";
    let statusLabel = "待处理";
    let tooltip = "等待解析结果。";
    let detail = "暂无更多信息。";

    if (section.hidden) {
      status = "skipped";
      statusLabel = "已跳过";
      tooltip = "该询证项无需导入，已从主流程中跳过。";
      detail = "识别到该项，但当前规则判断无需生成 Excel。";
    } else if (failed || section.parseError) {
      status = "failed";
      statusLabel = "需处理";
      tooltip = `解析未完成：${sanitizeUserText(section.parseError || "请查看详情")}`;
      detail = sanitizeUserText(section.parseError || "该询证项解析未完成。");
    } else if (payload) {
      status = "ready";
      statusLabel = "将导入";
      tooltip = "已生成 Excel，将放入系统对应上传入口。";
      detail = "导入后仍需人工校验、保存并最终提交。";
    } else if (section.parsed) {
      status = "skipped";
      statusLabel = "无 Excel";
      tooltip = "已识别该项，但没有需要导入的有效明细。";
      detail = "通常表示该询证项为空或不需要自动导入。";
    }

    return {
      id: section.id || payload?.sectionId || "",
      label: section.label || payload?.label || section.id || "-",
      meta: `${page} · ${rowCount} 行`,
      status,
      statusLabel,
      rowCount,
      tooltip,
      detail
    };
  }

  function deriveImportButton(parseResult, payloads, importInProgress) {
    if (importInProgress) {
      return {
        disabled: true,
        label: "正在导入",
        tooltip: "正在把 Excel 放入系统上传入口，请稍候。"
      };
    }
    if (parseResult?.ok && payloads.length > 0) {
      return {
        disabled: false,
        label: `导入 ${payloads.length} 个 Excel`,
        tooltip: "只放入上传入口，不会自动校验、保存或最终提交。"
      };
    }
    if (parseResult?.status === "UNSUPPORTED_BANK") {
      return {
        disabled: true,
        label: "未适配",
        tooltip: "该银行尚未配置解析规则，暂时不能导入。"
      };
    }
    if (parseResult && !parseResult.ok) {
      return {
        disabled: true,
        label: "解析异常",
        tooltip: "解析未完成，暂时不能导入。"
      };
    }
    if (parseResult?.ok) {
      return {
        disabled: true,
        label: "无可导入 Excel",
        tooltip: "当前解析结果没有生成可自动导入的 Excel。"
      };
    }
    return {
      disabled: true,
      label: "等待 Excel",
      tooltip: "获取并解析 PDF 后，这里会显示可导入数量。"
    };
  }

  function deriveCollapsed(status, summary, importButton, payloads) {
    const importable = Number(summary?.importable?.value || 0);
    const failed = Number(summary?.failed?.value || 0);
    const badges = [];
    if (failed > 0) badges.push({ label: `${failed} 异常`, tone: "warn", tooltip: "需要处理的异常项。" });
    const importSymbols = deriveImportSymbols(payloads);
    for (const symbol of importSymbols.visible) {
      badges.push({
        label: symbol,
        tone: "info",
        kind: "section",
        tooltip: `将导入第 ${symbol} 项。`
      });
    }
    if (importSymbols.hiddenCount > 0) {
      badges.push({
        label: `+${importSymbols.hiddenCount}`,
        tone: "info",
        kind: "section-more",
        tooltip: `还有 ${importSymbols.hiddenCount} 项将导入。`
      });
    }
    const tooltip = importSymbols.all.length > 0
      ? `${status.tooltip} 将导入：${importSymbols.all.join("、")}。`
      : status.tooltip;
    return {
      label: status.shortLabel,
      title: status.shortLabel,
      subtitle: status.text,
      tone: status.tone,
      tooltip,
      badges,
      importSymbolCount: importSymbols.all.length,
      importButton: {
        ...importButton,
        compactLabel: importable > 0 ? `上传 ${importable}` : importButton.label
      }
    };
  }

  function deriveImportSymbols(payloads) {
    const symbols = [];
    const seen = new Set();
    for (const payload of Array.isArray(payloads) ? payloads : []) {
      const symbol = formatSectionSymbol(payload?.sectionId, payload?.label);
      if (!symbol || seen.has(symbol)) continue;
      seen.add(symbol);
      symbols.push(symbol);
    }
    return {
      all: symbols,
      visible: symbols.slice(0, getVisibleImportSymbolLimit(symbols.length)),
      hiddenCount: Math.max(0, symbols.length - getVisibleImportSymbolLimit(symbols.length))
    };
  }

  function getVisibleImportSymbolLimit(count) {
    if (count > 8) return 8;
    return Math.max(0, count);
  }

  function formatSectionSymbol(sectionId, label) {
    const id = String(sectionId || "").trim();
    const appendix = normalizeText(label).startsWith("附表") || id === "s15";
    if (appendix) return "附表";
    const subsection = id.match(/^s(\d+)_(\d+)$/i);
    if (subsection) return `${subsection[1]}.${subsection[2]}`;
    const numbered = id.match(/^s(\d+)$/i);
    if (numbered) return numbered[1];
    const labelNumber = normalizeText(label).match(/^(\d+)(?:[\.、．]|$)/);
    if (labelNumber) return labelNumber[1];
    return normalizeText(label || id).slice(0, 4);
  }

  function deriveResultCard(report) {
    if (!report) return null;
    const imported = countArray(report.imported);
    const skipped = countArray(report.skipped);
    const failed = countArray(report.failed);
    const tone = failed > 0 ? "error" : report.success ? "success" : "warn";
    return {
      tone,
      title: failed > 0 ? "导入未完成" : "导入完成",
      message: failed > 0
        ? "请处理失败项后重试导入，或人工补充。"
        : "请在目标页面中人工校验后完成后续动作。",
      counts: {
        imported,
        skipped,
        failed
      },
      error: sanitizeUserText(report.error || ""),
      failedItems: Array.isArray(report.failed)
        ? report.failed.map((item) => ({
            label: item.label || item.sectionId || "-",
            reason: sanitizeUserText(item.reason || "导入失败")
          }))
        : []
    };
  }

  function deriveDetails(state, parseResult, importReport, payloads) {
    const capturedPdf = parseResult?.capturedPdf || {};
    return {
      statusText: normalizeText(state?.status?.text),
      statusLevel: normalizeLevel(state?.status?.level),
      parseStatus: parseResult?.status || "",
      bankId: parseResult?.bankId || "",
      reason: sanitizeUserText(parseResult?.reason || ""),
      captureMethod: capturedPdf.captureMethod || "",
      pdfBytes: Number(capturedPdf.bytes || 0),
      sourceHash: capturedPdf.sourceHash || "",
      payloads: payloads.map((payload) => ({
        sectionId: payload.sectionId,
        label: payload.label || payload.sectionId,
        fileName: payload.fileName || `${payload.sectionId}.xlsx`,
        rowCount: Number(payload.rowCount || 0)
      })),
      skipped: Array.isArray(importReport?.skipped)
        ? importReport.skipped.map((item) => ({
            label: item.label || item.sectionId || "-",
            reason: sanitizeUserText(item.reason || "已跳过")
          }))
        : [],
      failed: Array.isArray(importReport?.failed)
        ? importReport.failed.map((item) => ({
            label: item.label || item.sectionId || "-",
            reason: sanitizeUserText(item.reason || "失败")
          }))
        : []
    };
  }

  function getPayloads(parseResult) {
    return Array.isArray(parseResult?.excelPayloads) ? parseResult.excelPayloads : [];
  }

  function countArray(value) {
    return Array.isArray(value) ? value.length : 0;
  }

  function normalizeLevel(level) {
    const normalized = String(level || "info").toLowerCase();
    if (normalized === "warning") return "warn";
    if (["info", "success", "warn", "error"].includes(normalized)) return normalized;
    return "info";
  }

  function normalizeText(text) {
    return String(text || "").trim();
  }

  function sanitizeUserText(text) {
    return normalizeText(text)
      .replaceAll("插件内部解析", "解析")
      .replaceAll("payload", "Excel 数据")
      .replaceAll("input", "上传入口");
  }

  const api = Object.freeze({
    createInitialState,
    deriveViewModel,
    normalizeLevel,
    sanitizeUserText
  });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  global.ConfirmStructContentState = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
