import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { loadStudioDocumentFromPdfData } from "../shared/pdfDocumentReader";
import type { StudioDocument } from "../shared/studioDocument";

export interface LoadedPdf {
  document: StudioDocument;
  pdf: pdfjsLib.PDFDocumentProxy;
}

export async function loadStudioPdf(file: File): Promise<LoadedPdf> {
  const data = await file.arrayBuffer();
  return loadStudioDocumentFromPdfData(data, file.name);
}

export async function renderPdfPage(pdf: pdfjsLib.PDFDocumentProxy, pageNumber: number, canvas: HTMLCanvasElement, scale: number) {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const context = canvas.getContext("2d");
  if (!context) throw new Error("无法获取 canvas context。");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  canvas.dataset.loaded = "true";
  await page.render({ canvas, canvasContext: context, viewport }).promise;
  return { width: viewport.width, height: viewport.height };
}

export function scaleRegionToCanvas(region: { x: number; y: number; width: number; height: number }, scale: number) {
  return {
    x: region.x * scale,
    y: region.y * scale,
    width: region.width * scale,
    height: region.height * scale
  };
}

export function toDocumentRegion(rect: { x: number; y: number; width: number; height: number }, scale: number) {
  return {
    x: rect.x / scale,
    y: rect.y / scale,
    width: rect.width / scale,
    height: rect.height / scale
  };
}
