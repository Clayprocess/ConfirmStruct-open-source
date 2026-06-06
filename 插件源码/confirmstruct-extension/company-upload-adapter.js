(() => {
  const uploadMapping = globalThis.ConfirmStructUploadMapping;
  if (!uploadMapping?.COMPANY_UPLOAD_MAPPING) {
    throw new Error('ConfirmStruct 上传映射未加载。');
  }
  const REQUIRED_INPUT_COUNT = uploadMapping.REQUIRED_INPUT_COUNT;
  const COMPANY_UPLOAD_MAPPING = uploadMapping.COMPANY_UPLOAD_MAPPING;

  function scanUploadInputs(root = document) {
    return Array.from(root.querySelectorAll('input[type="file"]')).filter((input) => {
      // Exclude ConfirmStruct-owned file inputs, such as the manual PDF fallback picker.
      if (input.id === 'confirmstruct-mvp-manual-file') return false;
      if (input.id === 'confirmstruct-pdf-source-input') return false;
      if (input.getAttribute('data-confirmstruct-owned') === 'true') return false;
      if (input.closest?.('[data-confirmstruct-root="true"], #confirmstruct-root, #confirmstruct-mvp-panel')) return false;

      return true;
    });
  }

  async function importExcelPayloads(payloads, options = {}) {
    const root = options.root || document;
    const inputs = scanUploadInputs(root);
    const imported = [];
    const skipped = [];
    const failed = [];

    if (inputs.length !== REQUIRED_INPUT_COUNT) {
      return {
        success: false,
        error: `页面上传入口数量不是 ${REQUIRED_INPUT_COUNT} 个，实际 ${inputs.length} 个；已停止导入。`,
        expectedInputCount: REQUIRED_INPUT_COUNT,
        actualInputCount: inputs.length,
        imported,
        skipped,
        failed
      };
    }

    for (const payload of payloads || []) {
      const normalized = normalizePayload(payload);
      if (!normalized) {
        skipped.push({
          sectionId: payload?.sectionId || null,
          label: payload?.label || payload?.sectionId || '',
          reason: 'payload 为空或缺少 Excel base64 内容。'
        });
        continue;
      }

      const inputIndex = COMPANY_UPLOAD_MAPPING[normalized.sectionId];
      if (!Number.isInteger(inputIndex)) {
        skipped.push({
          sectionId: normalized.sectionId,
          label: normalized.label,
          reason: '该段落没有固定上传位置。'
        });
        continue;
      }

      const input = inputs[inputIndex];
      if (!input) {
        failed.push({
          sectionId: normalized.sectionId,
          label: normalized.label,
          inputIndex,
          reason: '目标上传入口不存在。'
        });
        continue;
      }
      if (input.disabled) {
        failed.push({
          sectionId: normalized.sectionId,
          label: normalized.label,
          inputIndex,
          reason: '目标上传入口已禁用。'
        });
        continue;
      }

      try {
        const file = base64ToFile(normalized);
        const transfer = new DataTransfer();
        transfer.items.add(file);
        input.files = transfer.files;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        imported.push({
          sectionId: normalized.sectionId,
          label: normalized.label,
          inputIndex,
          fileName: normalized.fileName,
          byteLength: normalized.byteLength,
          rowCount: normalized.rowCount,
          columnCount: normalized.columnCount
        });
      } catch (error) {
        failed.push({
          sectionId: normalized.sectionId,
          label: normalized.label,
          inputIndex,
          reason: error.message || String(error)
        });
      }
    }

    return {
      success: imported.length > 0 && failed.length === 0,
      error: failed.length ? '部分 Excel 未能放入页面上传入口。' : '',
      expectedInputCount: REQUIRED_INPUT_COUNT,
      actualInputCount: inputs.length,
      imported,
      skipped,
      failed
    };
  }

  function normalizePayload(payload) {
    if (!payload || !payload.sectionId || !payload.base64) return null;
    const base64 = String(payload.base64 || '').replace(/\s+/g, '');
    if (!base64) return null;
    return {
      sectionId: String(payload.sectionId),
      label: payload.label || payload.sectionId,
      fileName: payload.fileName || `${payload.sectionId}.xlsx`,
      mimeType: payload.mimeType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      base64,
      byteLength: Number(payload.byteLength || 0),
      rowCount: Number(payload.rowCount || 0),
      columnCount: Number(payload.columnCount || 0)
    };
  }

  function base64ToFile(payload) {
    const binary = atob(payload.base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new File([bytes], payload.fileName, {
      type: payload.mimeType,
      lastModified: Date.now()
    });
  }

  window.ConfirmStructCompanyUploadAdapter = Object.freeze({
    REQUIRED_INPUT_COUNT,
    COMPANY_UPLOAD_MAPPING,
    scanUploadInputs,
    importExcelPayloads
  });
})();
