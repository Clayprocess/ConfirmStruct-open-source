if (self.pdfjsLib?.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('../vendor/pdfjs/pdf.worker.min.js');
}

const uploadMapping = globalThis.ConfirmStructUploadMapping;
if (!uploadMapping?.COMPANY_UPLOAD_MAPPING) {
  throw new Error('ConfirmStruct 上传映射未加载。');
}
const COMPANY_UPLOAD_MAPPING = uploadMapping.COMPANY_UPLOAD_MAPPING;

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'CONFIRMSTRUCT_PARSE_PDF') return false;

  parseCapturedPdfInOffscreen(message.payload || {})
    .then((result) => sendResponse({ ok: true, result }))
    .catch((error) => sendResponse({ ok: false, error: error.message || String(error) }));

  return true;
});

async function parseCapturedPdfInOffscreen(payload) {
  const core = self.__CONFIRMSTRUCT_CORE__;
  const decodedSize = estimateBase64DecodedSize(payload.base64 || '');
  const capturedPdf = {
    pagePath: payload.pagePath || '/demo/operationpanelBank',
    captureMethod: payload.captureMethod || 'preview',
    sourceHash: payload.sourceHash || '',
    fileUrl: '',
    mimeType: payload.mimeType || 'application/pdf',
    bytes: decodedSize,
    capturedAt: payload.capturedAt || null
  };

  if (!core || typeof core.parseConfirmStructPdf !== 'function') {
    return {
      ok: false,
      status: 'PARSER_CORE_NOT_READY',
      reason: 'ConfirmStruct Core 未加载完成',
      capturedPdf,
      bankId: null,
      bankName: null,
      sections: [],
      excelPayloads: [],
      importableCount: 0
    };
  }

  try {
    const arrayBuffer = base64ToArrayBuffer(payload.base64 || '');
    const snapshot = await core.parseConfirmStructPdf(arrayBuffer, {
      fileName: derivePdfFileName(payload),
      includeExcelPayloads: true,
      parseAll: true,
      previewRows: 1
    });
    const excelPayloads = normalizeExcelPayloads(snapshot.excelPayloads || []);

    return {
      ok: true,
      status: 'PARSED',
      capturedPdf,
      bankId: snapshot.bankId || null,
      bankName: snapshot.bankName || null,
      pdfPageCount: snapshot.pdfPageCount || 0,
      foundSectionIds: snapshot.foundSectionIds || [],
      hiddenSectionIds: snapshot.hiddenSectionIds || [],
      parsedSectionIds: snapshot.parsedSectionIds || [],
      failedSectionIds: snapshot.failedSectionIds || [],
      sections: summarizeSections(snapshot.sections || []),
      excelPayloads,
      importableCount: excelPayloads.length
    };
  } catch (error) {
    const status = error?.code === 'UNSUPPORTED_BANK' || error?.status === 'UNSUPPORTED_BANK'
      ? 'UNSUPPORTED_BANK'
      : 'PARSE_FAILED';
    return {
      ok: false,
      status,
      reason: error.message || String(error),
      capturedPdf,
      bankId: null,
      bankName: null,
      sections: [],
      excelPayloads: [],
      importableCount: 0
    };
  }
}

function normalizeExcelPayloads(payloads) {
  const normalized = [];
  for (const payload of payloads || []) {
    if (!payload?.sectionId) continue;
    const inputIndex = COMPANY_UPLOAD_MAPPING[payload.sectionId];
    if (!Number.isInteger(inputIndex)) continue;
    const arrayBuffer = payload.arrayBuffer;
    const byteLength = getArrayBufferByteLength(arrayBuffer);
    if (!byteLength) continue;
    normalized.push({
      sectionId: payload.sectionId,
      label: payload.label || payload.sectionId,
      fileName: payload.fileName || `${payload.sectionId}.xlsx`,
      mimeType: payload.mimeType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      base64: arrayBufferToBase64(arrayBuffer),
      byteLength,
      rowCount: Number(payload.rowCount || 0),
      columnCount: Number(payload.columnCount || 0),
      inputIndex
    });
  }
  return normalized;
}

function getArrayBufferByteLength(value) {
  if (value instanceof ArrayBuffer) return value.byteLength;
  if (ArrayBuffer.isView(value)) return value.byteLength;
  return 0;
}

function arrayBufferToBase64(value) {
  const bytes = value instanceof ArrayBuffer
    ? new Uint8Array(value)
    : ArrayBuffer.isView(value)
      ? new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
      : new Uint8Array();
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function estimateBase64DecodedSize(base64) {
  const clean = String(base64 || '').replace(/\s+/g, '');
  if (!clean) return 0;
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor(clean.length * 3 / 4) - padding);
}

function base64ToArrayBuffer(base64) {
  const clean = String(base64 || '').replace(/\s+/g, '');
  if (!clean) throw new Error('PDF 响应体为空。');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function derivePdfFileName(payload) {
  const safeName = safeDecodeURIComponent(String(payload.fileName || ''));
  if (safeName && /\.pdf$/i.test(safeName)) return safeName;
  return 'captured.pdf';
}

function safeDecodeURIComponent(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function summarizeSections(sections) {
  return sections.map((section) => ({
    id: section.id,
    label: section.label,
    found: section.found === true,
    hidden: section.hidden === true,
    page: section.page || null,
    parsed: section.parsed === true,
    parseError: section.parseError || null,
    rowCount: section.table?.rowCount || 0,
    columnCount: Array.isArray(section.table?.columns) ? section.table.columns.length : 0,
    exportFileName: section.exportFileName || null
  }));
}
