import { describe, expect, test } from "vitest";
import { getPdfLoadErrorMessage, getPdfTextReadiness } from "../shared/pdfReadiness";
import type { StudioDocument } from "../shared/studioDocument";

describe("PDF text readiness", () => {
  test("accepts PDFs with readable text layer items", () => {
    const document: StudioDocument = {
      fileName: "text.pdf",
      pages: [
        {
          pageNumber: 1,
          width: 600,
          height: 800,
          textItems: [{ text: "银行存款", x: 10, y: 20, width: 60, height: 12 }],
          lines: []
        }
      ]
    };

    expect(getPdfTextReadiness(document)).toEqual({
      supported: true,
      pageCount: 1,
      textItemCount: 1,
      message: "已读取 1 页 PDF，识别到 1 个文字块。"
    });
  });

  test("rejects PDFs with no readable text layer items", () => {
    const document: StudioDocument = {
      fileName: "scan.pdf",
      pages: [
        { pageNumber: 1, width: 600, height: 800, textItems: [], lines: [] },
        { pageNumber: 2, width: 600, height: 800, textItems: [], lines: [] }
      ]
    };

    expect(getPdfTextReadiness(document)).toEqual({
      supported: false,
      pageCount: 2,
      textItemCount: 0,
      message: "当前 PDF 没有可读取文字层，仅支持文本型 PDF；请更换文本型 PDF。"
    });
  });

  test("formats PDF load failures for user-facing status", () => {
    expect(getPdfLoadErrorMessage(new Error("Invalid PDF structure"))).toBe("PDF 读取失败：Invalid PDF structure");
    expect(getPdfLoadErrorMessage("bad input")).toBe("PDF 读取失败：bad input");
  });
});
