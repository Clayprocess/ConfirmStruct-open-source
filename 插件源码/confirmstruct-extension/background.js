importScripts('background/parser-orchestrator.js');

const TARGET_ORIGIN = 'http://localhost:4173';
const TARGET_PATH = '/demo/operationpanelBank';
const DEFAULT_CAPTURE_TIMEOUT_MS = 15000;
const MIN_PDF_HEADER_LENGTH = 5;
const sessions = new Map();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'START_CAPTURE') {
    void startCapture(sender, message.autoReload === true)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message?.type === 'STOP_CAPTURE') {
    void stopCapture(sender.tab?.id, '已停止捕获').finally(() => {
      sendResponse({ ok: true });
    });
    return true;
  }

  if (message?.type === 'PDF_CAPTURED_FROM_PAGE') {
    void handleCapturedPdf(sender, message.payload || {})
      .then((result) => sendResponse({ ok: true, result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message?.type === 'GET_STATUS') {
    const session = sender.tab?.id ? sessions.get(sender.tab.id) : null;
    sendResponse({ ok: true, session: serializeSession(session) });
    return false;
  }

  return false;
});

async function startCapture(sender, autoReload) {
  const tabId = sender.tab?.id;
  if (!tabId) throw new Error('无法确定当前标签页');

  const tab = await chrome.tabs.get(tabId);
  const pageUrl = tab.url || sender.url || '';
  if (!isOperationPanelUrl(pageUrl)) {
    throw new Error(`请先进入示例详情页 ${TARGET_PATH}`);
  }

  const session = {
    tabId,
    completed: false,
    startedAt: Date.now(),
    lastStatus: '已进入已更新页面，等待左侧 PDF 预览加载。',
    lastLevel: 'info',
    skippedCount: 0,
    captureTimeoutMs: DEFAULT_CAPTURE_TIMEOUT_MS,
    parseResult: null
  };
  sessions.set(tabId, session);

  publishStatus(tabId, autoReload
    ? '已进入已更新页面，正在刷新并等待左侧 PDF 预览加载。'
    : '已进入已更新页面，等待左侧 PDF 预览加载。',
  'info');

  if (autoReload) {
    await chrome.tabs.reload(tabId);
    return { message: 'reloading' };
  }

  return { message: 'waiting-preview' };
}

async function stopCapture(tabId, reason = 'Stopped') {
  if (!tabId) return;
  const session = sessions.get(tabId);
  if (session) {
    session.completed = true;
    session.lastStatus = reason;
    session.lastLevel = 'warn';
  }
  publishStatus(tabId, reason, 'warn');
}

async function handleCapturedPdf(sender, payload) {
  const tabId = sender.tab?.id;
  if (!tabId) throw new Error('无法确定当前标签页');

  const tab = await chrome.tabs.get(tabId);
  const pageUrl = tab.url || sender.url || '';
  if (!isOperationPanelUrl(pageUrl) || payload.pagePath !== TARGET_PATH) {
    throw new Error(`PDF 捕获只允许在 ${TARGET_PATH} 页面处理。`);
  }

  const session = sessions.get(tabId) || {
    tabId,
    completed: false,
    startedAt: Date.now(),
    skippedCount: 0
  };
  sessions.set(tabId, session);

  if (session.completed) {
    return session.parseResult || { status: 'IGNORED_AFTER_COMPLETED' };
  }

  const validation = validatePdfBase64(payload.base64 || '', payload.byteLength);
  if (!validation.ok) {
    session.skippedCount = Number(session.skippedCount || 0) + 1;
    publishStatus(tabId, `丢弃非 PDF 候选：${validation.reason}。继续等待左侧预览 PDF。`, 'warn');
    return { status: 'REJECTED', validation };
  }

  const capturedAt = payload.capturedAt || new Date().toISOString();
  const parsePayload = {
    pagePath: TARGET_PATH,
    captureMethod: normalizeCaptureMethod(payload.captureMethod),
    sourceHash: sanitizeHash(payload.urlHash),
    mimeType: payload.mimeType || 'application/pdf',
    contentLength: validation.decodedSize,
    base64: payload.base64,
    capturedAt,
    fileName: payload.fileName || 'confirmstruct-preview.pdf',
    validation
  };

  publishStatus(
    tabId,
    `已捕获当前回函 PDF，文件头校验通过，大小约 ${formatBytes(validation.decodedSize)}，正在解析。`,
    'info'
  );

  const parseResult = await parseCapturedPdf(parsePayload);
  session.completed = true;
  session.parseResult = parseResult;
  publishParseResult(tabId, parseResult);
  publishStatus(tabId, formatParseStatus(parseResult), parseResult?.ok ? 'success' : 'warn');
  return parseResult;
}

function isOperationPanelUrl(value) {
  try {
    const url = new URL(value || '');
    return url.origin === TARGET_ORIGIN && url.pathname === TARGET_PATH;
  } catch {
    return false;
  }
}

function validatePdfBase64(base64, reportedByteLength) {
  const clean = String(base64 || '').replace(/\s+/g, '');
  if (!clean) return { ok: false, reason: '响应体为空', decodedSize: 0 };

  const decodedSize = estimateBase64DecodedSize(clean);
  const expectedSize = Number(reportedByteLength || 0);
  if (expectedSize > 0 && decodedSize !== expectedSize) {
    return { ok: false, reason: 'PDF 字节长度不一致', decodedSize };
  }

  let header = '';
  try {
    header = atob(clean.slice(0, 16)).slice(0, MIN_PDF_HEADER_LENGTH);
  } catch {
    return { ok: false, reason: 'base64 解码失败', decodedSize };
  }

  if (header !== '%PDF-') {
    return { ok: false, reason: '文件头不是 %PDF-', decodedSize };
  }

  return { ok: true, reason: '文件头为 %PDF-', decodedSize };
}

function estimateBase64DecodedSize(base64) {
  const clean = String(base64 || '').replace(/\s+/g, '');
  if (!clean) return 0;
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor(clean.length * 3 / 4) - padding);
}

function normalizeCaptureMethod(value) {
  const method = String(value || '').trim();
  if (['fetch', 'xhr', 'createObjectURL', 'manual'].includes(method)) return method;
  return 'preview';
}

function sanitizeHash(value) {
  const hash = String(value || '').trim();
  return /^[a-f0-9]{8,64}$/i.test(hash) ? hash : '';
}

function publishStatus(tabId, text, level = 'info') {
  const session = sessions.get(tabId);
  if (session) {
    session.lastStatus = text;
    session.lastLevel = level;
  }

  chrome.tabs.sendMessage(tabId, {
    type: 'CAPTURE_STATUS',
    payload: {
      text,
      level,
      ts: Date.now()
    }
  }).catch(() => {});
}

function publishParseResult(tabId, result) {
  chrome.tabs.sendMessage(tabId, {
    type: 'PARSE_RESULT',
    payload: {
      result,
      ts: Date.now()
    }
  }).catch(() => {});
}

function serializeSession(session) {
  if (!session) return null;
  return {
    completed: session.completed,
    startedAt: session.startedAt,
    lastStatus: session.lastStatus,
    lastLevel: session.lastLevel,
    skippedCount: session.skippedCount || 0,
    parseResult: session.parseResult || null
  };
}

function formatParseStatus(result) {
  if (result?.ok) {
    const foundCount = Array.isArray(result.foundSectionIds) ? result.foundSectionIds.length : 0;
    const hiddenCount = Array.isArray(result.hiddenSectionIds) ? result.hiddenSectionIds.length : 0;
    const failedCount = Array.isArray(result.failedSectionIds) ? result.failedSectionIds.length : 0;
    return `解析完成，已生成可导入 Excel：${result.bankName || '待识别银行'}，命中 ${foundCount} 项，隐藏 ${hiddenCount} 项，失败 ${failedCount} 项。`;
  }
  const reason = result?.reason || result?.status || '解析核心待接入';
  return `PDF 已捕获并通过文件头校验，但解析未完成：${reason}。`;
}

function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(2)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${n} B`;
}
