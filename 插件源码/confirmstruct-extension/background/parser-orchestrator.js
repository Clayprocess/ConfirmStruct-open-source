const PARSER_OFFSCREEN_URL = 'offscreen/parser.html';
let creatingParserOffscreenDocument = null;

async function parseCapturedPdf(payload) {
  await ensureParserOffscreenDocument();
  const response = await chrome.runtime.sendMessage({
    type: 'CONFIRMSTRUCT_PARSE_PDF',
    payload
  });

  if (!response?.ok) {
    throw new Error(response?.error || '插件内部解析失败');
  }

  return response.result;
}

async function ensureParserOffscreenDocument() {
  if (!chrome.offscreen?.createDocument) {
    throw new Error('当前浏览器不支持 offscreen 解析页');
  }

  const parserUrl = chrome.runtime.getURL(PARSER_OFFSCREEN_URL);
  if (chrome.runtime.getContexts) {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: [parserUrl]
    });
    if (contexts.length > 0) return;
  }

  if (!creatingParserOffscreenDocument) {
    creatingParserOffscreenDocument = chrome.offscreen.createDocument({
      url: PARSER_OFFSCREEN_URL,
      reasons: ['BLOBS'],
      justification: 'Parse captured bank confirmation PDFs locally and build Excel payloads.'
    }).finally(() => {
      creatingParserOffscreenDocument = null;
    });
  }

  await creatingParserOffscreenDocument;
}

self.parseCapturedPdf = parseCapturedPdf;
