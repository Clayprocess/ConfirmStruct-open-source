import { describe, expect, test } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { readPdfFileForRenderer } from "../main/pdfFile";

describe("PDF file open helper", () => {
  test("returns a renderer-safe PDF payload", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-pdf-open-"));
    const filePath = path.join(dir, "sample-bank.pdf");
    const bytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55]);

    try {
      await fs.writeFile(filePath, bytes);

      const result = await readPdfFileForRenderer(filePath);

      expect(result).toMatchObject({
        ok: true,
        canceled: false,
        filePath,
        fileName: "sample-bank.pdf"
      });
      expect(Array.from(new Uint8Array(result.data!))).toEqual(Array.from(bytes));
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  test("returns a structured failure when the PDF cannot be read", async () => {
    const result = await readPdfFileForRenderer(path.join(os.tmpdir(), "missing-confirmstruct.pdf"));

    expect(result).toMatchObject({
      ok: false,
      canceled: false,
      fileName: "missing-confirmstruct.pdf"
    });
    expect(result.errorMessage).toContain("PDF 打开失败");
  });

  test("rejects a non-PDF file before returning renderer data", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-pdf-invalid-"));
    const filePath = path.join(dir, "not-a-pdf.pdf");

    try {
      await fs.writeFile(filePath, "not a pdf");

      const result = await readPdfFileForRenderer(filePath);

      expect(result).toMatchObject({
        ok: false,
        canceled: false,
        filePath,
        fileName: "not-a-pdf.pdf"
      });
      expect(result.errorMessage).toContain("PDF 打开失败：文件不是有效 PDF");
      expect(result.data).toBeUndefined();
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  test("rejects an oversized PDF before returning renderer data", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-pdf-large-"));
    const filePath = path.join(dir, "too-large.pdf");

    try {
      await fs.writeFile(filePath, "");
      await fs.truncate(filePath, 100 * 1024 * 1024 + 1);

      const result = await readPdfFileForRenderer(filePath);

      expect(result).toMatchObject({
        ok: false,
        canceled: false,
        filePath,
        fileName: "too-large.pdf"
      });
      expect(result.errorMessage).toContain("PDF 打开失败：文件过大");
      expect(result.data).toBeUndefined();
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
