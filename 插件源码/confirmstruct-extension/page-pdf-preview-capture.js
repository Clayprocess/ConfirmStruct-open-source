(() => {
  const PAGE_PATH = "/demo/operationpanelBank";
  const EVENT_SOURCE = "CONFIRMSTRUCT_PDF_CAPTURE";
  const CONTROL_SOURCE = "CONFIRMSTRUCT_PDF_CAPTURE_CONTROL";
  const GLOBAL_KEY = "__CONFIRMSTRUCT_PDF_PREVIEW_CAPTURE__";
  const DEFAULT_TIMEOUT_MS = 15000;
  const PDF_HEADER_TEXT = "%PDF-";
  const PDF_HEADER = [0x25, 0x50, 0x44, 0x46, 0x2d];

  if (location.pathname !== PAGE_PATH) return;

  if (window[GLOBAL_KEY]?.start) {
    window[GLOBAL_KEY].start({ reason: "document_start_repeat" });
    return;
  }

  const originalFetch = window.fetch;
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  const originalCreateObjectURL = URL.createObjectURL;
  const xhrMeta = new WeakMap();

  const captureSession = {
    active: false,
    page: PAGE_PATH,
    startedAt: 0,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    captured: false,
    timeoutId: 0
  };

  function start(options = {}) {
    captureSession.active = true;
    captureSession.startedAt = Date.now();
    captureSession.timeoutMs = normalizeTimeout(options.timeoutMs);
    captureSession.captured = false;
    clearCaptureTimer();
    captureSession.timeoutId = window.setTimeout(() => {
      if (!isCaptureActive()) return;
      captureSession.active = false;
      postCaptureEvent("CAPTURE_TIMEOUT", {
        page: PAGE_PATH,
        elapsedMs: Date.now() - captureSession.startedAt
      });
    }, captureSession.timeoutMs);
    postCaptureEvent("CAPTURE_STARTED", {
      page: PAGE_PATH,
      timeoutMs: captureSession.timeoutMs,
      reason: String(options.reason || "manual")
    });
  }

  function stop(reason = "stopped") {
    captureSession.active = false;
    clearCaptureTimer();
    postCaptureEvent("CAPTURE_STOPPED", {
      page: PAGE_PATH,
      reason: String(reason || "stopped")
    });
  }

  function isCaptureActive() {
    return location.pathname === PAGE_PATH &&
      captureSession.active &&
      !captureSession.captured &&
      Date.now() - captureSession.startedAt <= captureSession.timeoutMs;
  }

  function normalizeTimeout(value) {
    const timeoutMs = Number(value || DEFAULT_TIMEOUT_MS);
    if (!Number.isFinite(timeoutMs)) return DEFAULT_TIMEOUT_MS;
    return Math.min(30000, Math.max(3000, timeoutMs));
  }

  function clearCaptureTimer() {
    if (!captureSession.timeoutId) return;
    window.clearTimeout(captureSession.timeoutId);
    captureSession.timeoutId = 0;
  }

  function isCandidatePdfUrl(url) {
    const s = String(url || "").toLowerCase();
    return (
      s.includes("confirmstruct-demo-pdf") ||
      s.includes("/demo/pdf") ||
      s.endsWith(".pdf")
    );
  }

  function isCandidateContentType(contentType) {
    const s = String(contentType || "").toLowerCase();
    return s.includes("pdf") || s.includes("application/octet-stream");
  }

  function shouldInspect(url, contentType = "") {
    return isCaptureActive() && (isCandidatePdfUrl(url) || isCandidateContentType(contentType));
  }

  function getFetchUrl(input) {
    if (typeof input === "string") return input;
    if (input instanceof URL) return input.href;
    if (input && typeof input.url === "string") return input.url;
    return "";
  }

  function hasPdfHeader(arrayBuffer) {
    if (!(arrayBuffer instanceof ArrayBuffer) || arrayBuffer.byteLength < PDF_HEADER.length) return false;
    const bytes = new Uint8Array(arrayBuffer, 0, PDF_HEADER.length);
    return PDF_HEADER.every((byte, index) => bytes[index] === byte);
  }

  async function tryCaptureArrayBuffer(arrayBuffer, meta) {
    if (!isCaptureActive()) return false;
    const byteLength = Number(arrayBuffer?.byteLength || 0);
    postCaptureEvent("PDF_CANDIDATE", {
      page: PAGE_PATH,
      method: meta.method,
      byteLength,
      urlHash: await hashUrl(meta.url || "")
    });

    if (!hasPdfHeader(arrayBuffer)) {
      postCaptureEvent("PDF_REJECTED", {
        page: PAGE_PATH,
        method: meta.method,
        byteLength,
        reason: `FILE_HEADER_NOT_${PDF_HEADER_TEXT}`,
        urlHash: await hashUrl(meta.url || "")
      });
      return false;
    }

    captureSession.captured = true;
    captureSession.active = false;
    clearCaptureTimer();
    postCaptureEvent("PDF_CAPTURED", {
      page: PAGE_PATH,
      method: meta.method,
      byteLength,
      mimeType: String(meta.mimeType || "application/pdf"),
      capturedAt: new Date().toISOString(),
      urlHash: await hashUrl(meta.url || "")
    }, arrayBuffer);
    return true;
  }

  async function tryCaptureBlob(blob, meta) {
    if (!isCaptureActive()) return false;
    if (!(blob instanceof Blob)) return false;
    if (blob.size < PDF_HEADER.length) return false;
    const head = await blob.slice(0, PDF_HEADER.length).arrayBuffer();
    if (!hasPdfHeader(head)) {
      if (shouldInspect(meta.url || "", blob.type || meta.mimeType || "")) {
        postCaptureEvent("PDF_REJECTED", {
          page: PAGE_PATH,
          method: meta.method,
          byteLength: blob.size,
          reason: `FILE_HEADER_NOT_${PDF_HEADER_TEXT}`,
          urlHash: await hashUrl(meta.url || "")
        });
      }
      return false;
    }
    const buffer = await blob.arrayBuffer();
    return tryCaptureArrayBuffer(buffer, {
      ...meta,
      mimeType: blob.type || meta.mimeType || "application/pdf"
    });
  }

  window.fetch = async function confirmStructFetchPatch(...args) {
    const requestUrl = getFetchUrl(args[0]);
    const response = await originalFetch.apply(this, args);
    const responseUrl = response?.url || requestUrl;
    const contentType = response?.headers?.get?.("content-type") || "";
    if (shouldInspect(responseUrl, contentType) && response?.clone) {
      response.clone().arrayBuffer()
        .then((buffer) => tryCaptureArrayBuffer(buffer, {
          method: "fetch",
          url: responseUrl,
          mimeType: contentType
        }))
        .catch(() => {});
    }
    return response;
  };

  XMLHttpRequest.prototype.open = function confirmStructXhrOpenPatch(method, url, ...rest) {
    xhrMeta.set(this, {
      method: String(method || "GET"),
      url: String(url || ""),
      listenerAttached: false
    });
    return originalOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function confirmStructXhrSendPatch(...args) {
    const meta = xhrMeta.get(this) || { method: "GET", url: "", listenerAttached: false };
    if (!meta.listenerAttached) {
      meta.listenerAttached = true;
      xhrMeta.set(this, meta);
      this.addEventListener("loadend", () => {
        if (!isCaptureActive()) return;
        const contentType = safeGetResponseHeader(this, "content-type");
        if (!shouldInspect(meta.url, contentType)) return;
        const response = this.response;
        if (response instanceof Blob) {
          void tryCaptureBlob(response, {
            method: "xhr",
            url: meta.url,
            mimeType: contentType
          });
          return;
        }
        if (response instanceof ArrayBuffer) {
          void tryCaptureArrayBuffer(response, {
            method: "xhr",
            url: meta.url,
            mimeType: contentType
          });
        }
      });
    }
    return originalSend.apply(this, args);
  };

  URL.createObjectURL = function confirmStructCreateObjectURLPatch(object) {
    const objectUrl = originalCreateObjectURL.call(this, object);
    if (isCaptureActive() && object instanceof Blob) {
      void tryCaptureBlob(object, {
        method: "createObjectURL",
        url: objectUrl,
        mimeType: object.type || ""
      });
    }
    return objectUrl;
  };

  function safeGetResponseHeader(xhr, name) {
    try {
      return xhr.getResponseHeader(name) || "";
    } catch {
      return "";
    }
  }

  async function hashUrl(value) {
    const text = String(value || "");
    if (!text) return "";
    try {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return [...new Uint8Array(digest)]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("")
        .slice(0, 16);
    } catch {
      return fallbackHash(text);
    }
  }

  function fallbackHash(value) {
    let hash = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  function postCaptureEvent(type, payload, buffer) {
    const message = {
      source: EVENT_SOURCE,
      type,
      payload: {
        ...payload,
        captured: captureSession.captured === true,
        active: captureSession.active === true,
        startedAt: captureSession.startedAt
      }
    };
    if (buffer instanceof ArrayBuffer) {
      message.buffer = buffer;
      window.postMessage(message, "*", [buffer]);
      return;
    }
    window.postMessage(message, "*");
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const message = event.data;
    if (!message || message.source !== CONTROL_SOURCE) return;
    if (message.type === "START") {
      start(message.options || {});
      return;
    }
    if (message.type === "STOP") {
      stop(message.reason || "content_stop");
    }
  });

  Object.defineProperty(window, GLOBAL_KEY, {
    value: Object.freeze({
      version: "1.0.0",
      start,
      stop,
      isActive: () => captureSession.active === true,
      isCaptured: () => captureSession.captured === true
    }),
    configurable: true
  });

  start({ reason: "document_start" });
})();
