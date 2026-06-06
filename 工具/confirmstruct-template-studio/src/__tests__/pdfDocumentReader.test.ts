import { beforeEach, describe, expect, test, vi } from "vitest";

const pdfjsMock = vi.hoisted(() => ({
  getDocument: vi.fn()
}));

vi.mock("pdfjs-dist/legacy/build/pdf.mjs", () => ({
  GlobalWorkerOptions: {},
  getDocument: pdfjsMock.getDocument,
  OPS: {},
  Util: {
    transform: vi.fn()
  }
}));

describe("PDF document reader", () => {
  beforeEach(() => {
    vi.resetModules();
    pdfjsMock.getDocument.mockReset();
    pdfjsMock.getDocument.mockReturnValue({
      promise: Promise.resolve({ numPages: 0 })
    });
  });

  test("passes PDF.js standard font assets when loading documents", async () => {
    const { loadStudioDocumentFromPdfData } = await import("../shared/pdfDocumentReader");

    await loadStudioDocumentFromPdfData(new Uint8Array([1, 2, 3]), "sample.pdf");

    expect(pdfjsMock.getDocument).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.any(Uint8Array),
      standardFontDataUrl: expect.stringMatching(/pdfjs-(dist\/standard_fonts|standard-fonts)\//)
    }));
    expect(pdfjsMock.getDocument.mock.calls[0]?.[0].standardFontDataUrl).not.toMatch(/^file:\/\//);
  });
});
