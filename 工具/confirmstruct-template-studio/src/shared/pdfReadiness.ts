import type { StudioDocument } from "./studioDocument.js";

export interface PdfTextReadiness {
  supported: boolean;
  pageCount: number;
  textItemCount: number;
  message: string;
}

export function getPdfTextReadiness(document: StudioDocument): PdfTextReadiness {
  const pageCount = document.pages.length;
  const textItemCount = document.pages.reduce((sum, page) => sum + page.textItems.length, 0);
  if (textItemCount === 0) {
    return {
      supported: false,
      pageCount,
      textItemCount,
      message: "当前 PDF 没有可读取文字层，仅支持文本型 PDF；请更换文本型 PDF。"
    };
  }

  return {
    supported: true,
    pageCount,
    textItemCount,
    message: `已读取 ${pageCount} 页 PDF，识别到 ${textItemCount} 个文字块。`
  };
}

export function getPdfLoadErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return `PDF 读取失败：${message}`;
}
