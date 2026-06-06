import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { extractRawLinesFromPdfOperatorList } from "./pdfPathLineExtractor.js";
import type { StudioDocument, StudioLine, StudioTextItem } from "./studioDocument.js";

pdfjsLib.GlobalWorkerOptions.workerSrc = getPdfWorkerSrc();

export interface LoadedStudioPdfDocument {
  document: StudioDocument;
  pdf: pdfjsLib.PDFDocumentProxy;
}

export async function loadStudioDocumentFromPdfData(
  data: ArrayBuffer | Uint8Array,
  fileName: string
): Promise<LoadedStudioPdfDocument> {
  const pdfData = new Uint8Array(data);
  const pdf = await pdfjsLib.getDocument({
    data: pdfData,
    standardFontDataUrl: getPdfStandardFontDataUrl()
  }).promise;
  const pages: StudioDocument["pages"] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 1 });
    const textContent = await page.getTextContent();
    const textItems = textContent.items
      .map((item) => toStudioTextItem(item, viewport))
      .filter((item): item is StudioTextItem => item != null);
    const lines = await extractVisibleLines(page, viewport);
    pages.push({
      pageNumber,
      width: viewport.width,
      height: viewport.height,
      textItems,
      lines
    });
  }

  return {
    pdf,
    document: {
      fileName,
      pages
    }
  };
}

function isNodeRuntime(): boolean {
  return typeof globalThis.window === "undefined";
}

function getPdfWorkerSrc(): string {
  if (isNodeRuntime()) {
    return new URL("../../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs", import.meta.url).toString();
  }
  return new URL("pdfjs-dist/legacy/build/pdf.worker.mjs", import.meta.url).toString();
}

function getPdfStandardFontDataUrl(): string {
  if (isNodeRuntime()) {
    return toNodeFileSystemDirectory(
      new URL(/* @vite-ignore */ "../../node_modules/pdfjs-dist/standard_fonts/", import.meta.url)
    );
  }
  if (globalThis.location?.protocol === "file:") {
    return new URL("./pdfjs-standard-fonts/", globalThis.location.href).toString();
  }
  return new URL("/pdfjs-standard-fonts/", globalThis.location?.origin || "http://127.0.0.1:5173").toString();
}

function toNodeFileSystemDirectory(url: URL): string {
  let pathname = decodeURIComponent(url.pathname);
  if (/^\/[A-Za-z]:\//.test(pathname)) {
    pathname = pathname.slice(1);
  }
  return pathname.endsWith("/") ? pathname : `${pathname}/`;
}

function toStudioTextItem(item: unknown, viewport: pdfjsLib.PageViewport): StudioTextItem | null {
  const source = item as { str?: string; transform?: number[]; width?: number; height?: number };
  const text = String(source.str || "").trim();
  if (!text || !Array.isArray(source.transform)) return null;
  const transformed = pdfjsLib.Util.transform(viewport.transform, source.transform);
  const x = transformed[4] || 0;
  const yBaseline = transformed[5] || 0;
  const height = Math.max(4, Math.abs(source.height || transformed[3] || 10));
  const width = Math.max(1, source.width || text.length * 8);
  return {
    text,
    x,
    y: yBaseline - height,
    width,
    height
  };
}

export async function extractVisibleLines(pdfPage: pdfjsLib.PDFPageProxy, viewport: pdfjsLib.PageViewport): Promise<StudioLine[]> {
  try {
    const operatorList = await pdfPage.getOperatorList();
    const rawLines = extractRawLinesFromPdfOperatorList(operatorList, pdfjsLib.OPS);
    return rawLines
      .map((line) => toStudioLine(line, viewport))
      .filter((line): line is StudioLine => line != null);
  } catch {
    return [];
  }
}

function toStudioLine(
  line: { x1: number; y1: number; x2: number; y2: number },
  viewport: pdfjsLib.PageViewport
): StudioLine | null {
  const [x1, y1] = applyViewportTransform([line.x1, line.y1], viewport.transform);
  const [x2, y2] = applyViewportTransform([line.x2, line.y2], viewport.transform);
  const dx = Math.abs(x2 - x1);
  const dy = Math.abs(y2 - y1);
  if (dx >= 8 && dy <= 1.5) {
    const y = (y1 + y2) / 2;
    return { orientation: "horizontal", x1: Math.min(x1, x2), y1: y, x2: Math.max(x1, x2), y2: y };
  }
  if (dy >= 8 && dx <= 1.5) {
    const x = (x1 + x2) / 2;
    return { orientation: "vertical", x1: x, y1: Math.min(y1, y2), x2: x, y2: Math.max(y1, y2) };
  }
  return null;
}

function applyViewportTransform(point: [number, number], matrix: number[]): [number, number] {
  const [a, b, c, d, e, f] = matrix;
  const [x, y] = point;
  return [a * x + c * y + e, b * x + d * y + f];
}
