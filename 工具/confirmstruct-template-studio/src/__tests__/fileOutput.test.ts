import { afterEach, describe, expect, test, vi } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  allocateUniqueFileNames,
  getAutomatedExcelExportDirectory,
  saveExcelPayloadsToDirectory,
  validateExcelPayloadsForExport
} from "../main/fileOutput";

describe("file output", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("keeps a file name when it does not collide", () => {
    const plan = allocateUniqueFileNames(["s1_银行存款_sample_银行_ConfirmStruct.xlsx"], []);

    expect(plan).toEqual([
      {
        originalFileName: "s1_银行存款_sample_银行_ConfirmStruct.xlsx",
        fileName: "s1_银行存款_sample_银行_ConfirmStruct.xlsx",
        renamed: false
      }
    ]);
  });

  test("adds a suffix instead of overwriting existing exports", () => {
    const plan = allocateUniqueFileNames(
      ["s1_银行存款_sample_银行_ConfirmStruct.xlsx"],
      [
        "s1_银行存款_sample_银行_ConfirmStruct.xlsx",
        "s1_银行存款_sample_银行_ConfirmStruct (1).xlsx"
      ]
    );

    expect(plan[0]).toEqual({
      originalFileName: "s1_银行存款_sample_银行_ConfirmStruct.xlsx",
      fileName: "s1_银行存款_sample_银行_ConfirmStruct (2).xlsx",
      renamed: true
    });
  });

  test("deduplicates repeated names inside the same export batch", () => {
    const plan = allocateUniqueFileNames(
      [
        "s1_银行存款_sample_银行_ConfirmStruct.xlsx",
        "s1_银行存款_sample_银行_ConfirmStruct.xlsx"
      ],
      []
    );

    expect(plan.map((item) => item.fileName)).toEqual([
      "s1_银行存款_sample_银行_ConfirmStruct.xlsx",
      "s1_银行存款_sample_银行_ConfirmStruct (1).xlsx"
    ]);
    expect(plan.map((item) => item.renamed)).toEqual([false, true]);
  });

  test("deduplicates names after removing path segments from renderer-provided file names", () => {
    const plan = allocateUniqueFileNames(
      [
        "../same.xlsx",
        "..\\same.xlsx",
        "/tmp/same.xlsx"
      ],
      []
    );

    expect(plan.map((item) => item.fileName)).toEqual([
      "same.xlsx",
      "same (1).xlsx",
      "same (2).xlsx"
    ]);
    expect(plan.map((item) => item.renamed)).toEqual([true, true, true]);
  });

  test("saves Excel payloads without overwriting existing files", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-output-"));
    try {
      await fs.writeFile(path.join(dir, "s1.xlsx"), "existing", "utf8");

      const result = await saveExcelPayloadsToDirectory(dir, [
        { fileName: "s1.xlsx", bytes: [65] },
        { fileName: "s1.xlsx", bytes: [66] }
      ]);

      expect(result).toMatchObject({
        ok: true,
        canceled: false,
        count: 2,
        renamedCount: 2,
        files: ["s1 (1).xlsx", "s1 (2).xlsx"]
      });
      expect(await fs.readFile(path.join(dir, "s1.xlsx"), "utf8")).toBe("existing");
      expect(await fs.readFile(path.join(dir, "s1 (1).xlsx"), "utf8")).toBe("A");
      expect(await fs.readFile(path.join(dir, "s1 (2).xlsx"), "utf8")).toBe("B");
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  test("keeps renderer-provided Excel file names inside the selected export directory", async () => {
    const parent = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-output-parent-"));
    const dir = path.join(parent, "exports");
    await fs.mkdir(dir);
    try {
      const result = await saveExcelPayloadsToDirectory(dir, [
        { fileName: "../escape.xlsx", bytes: [65] },
        { fileName: "..\\windows-escape.xlsx", bytes: [66] },
        { fileName: "/tmp/absolute.xlsx", bytes: [67] }
      ]);

      expect(result).toMatchObject({
        ok: true,
        canceled: false,
        count: 3,
        files: ["escape.xlsx", "windows-escape.xlsx", "absolute.xlsx"]
      });
      expect(await fs.readdir(dir)).toEqual(["absolute.xlsx", "escape.xlsx", "windows-escape.xlsx"]);
      await expect(fs.access(path.join(parent, "escape.xlsx"))).rejects.toThrow();
      await expect(fs.access(path.join(os.tmpdir(), "absolute.xlsx"))).rejects.toThrow();
    } finally {
      await fs.rm(parent, { recursive: true, force: true });
    }
  });

  test("returns a structured failure when the export directory cannot be written", async () => {
    const result = await saveExcelPayloadsToDirectory(path.join(os.tmpdir(), "missing-confirmstruct-dir"), [
      { fileName: "s1.xlsx", bytes: [65] }
    ]);

    expect(result).toMatchObject({
      ok: false,
      canceled: false,
      count: 0
    });
    expect(result.errorMessage).toContain("Excel 导出失败");
  });

  test("rejects an export batch with more files than ConfirmStruct sections", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-output-too-many-"));

    try {
      const result = await saveExcelPayloadsToDirectory(
        dir,
        Array.from({ length: 17 }, (_, index) => ({ fileName: `s${index + 1}.xlsx`, bytes: [65] }))
      );

      expect(result).toMatchObject({
        ok: false,
        canceled: false,
        count: 0,
        files: []
      });
      expect(result.errorMessage).toContain("Excel 导出失败：一次最多导出 16 个 Excel");
      expect(await fs.readdir(dir)).toEqual([]);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  test("rejects an oversized Excel payload before disk writes", () => {
    expect(() => validateExcelPayloadsForExport(
      [{ fileName: "s1.xlsx", bytes: [65, 66, 67] }],
      { maxFiles: 16, maxFileBytes: 2, maxTotalBytes: 16 }
    )).toThrow("单个 Excel 文件过大");
  });

  test("cleans temporary Excel output and leaves no partial file when final atomic publish fails", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-output-atomic-"));
    try {
      vi.spyOn(fs, "link").mockRejectedValueOnce(new Error("publish failed"));

      const result = await saveExcelPayloadsToDirectory(dir, [
        { fileName: "s1.xlsx", bytes: [65] }
      ]);

      expect(result).toMatchObject({
        ok: false,
        canceled: false,
        count: 0,
        files: []
      });
      expect(result.errorMessage).toContain("Excel 导出失败");
      expect(await fs.readdir(dir)).toEqual([]);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  test("does not overwrite a file created after export name allocation", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-output-race-"));
    const outputPath = path.join(dir, "s1.xlsx");
    const originalWriteFile = fs.writeFile;

    try {
      vi.spyOn(fs, "writeFile").mockImplementationOnce(async (file, data, options) => {
        await originalWriteFile(file, data, options);
        await originalWriteFile(outputPath, "external", { flag: "wx" });
      });

      const result = await saveExcelPayloadsToDirectory(dir, [
        { fileName: "s1.xlsx", bytes: [65] }
      ]);

      expect(result).toMatchObject({
        ok: false,
        canceled: false,
        count: 0,
        files: []
      });
      expect(result.errorMessage).toContain("Excel 导出失败");
      expect(await fs.readFile(outputPath, "utf8")).toBe("external");
      expect((await fs.readdir(dir)).filter((fileName) => fileName.includes(".tmp-"))).toEqual([]);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  test("reads an automated export directory only when automation is explicitly enabled", () => {
    expect(getAutomatedExcelExportDirectory({
      CONFIRMSTRUCT_STUDIO_ALLOW_AUTOMATED_EXPORT: "1",
      CONFIRMSTRUCT_STUDIO_EXPORT_DIR: "/tmp/exports"
    })).toBe("/tmp/exports");
    expect(getAutomatedExcelExportDirectory({ CONFIRMSTRUCT_STUDIO_EXPORT_DIR: "/tmp/exports" })).toBeUndefined();
    expect(getAutomatedExcelExportDirectory({
      CONFIRMSTRUCT_STUDIO_ALLOW_AUTOMATED_EXPORT: "0",
      CONFIRMSTRUCT_STUDIO_EXPORT_DIR: "/tmp/exports"
    })).toBeUndefined();
    expect(getAutomatedExcelExportDirectory({ CONFIRMSTRUCT_STUDIO_EXPORT_DIR: "   " })).toBeUndefined();
    expect(getAutomatedExcelExportDirectory({})).toBeUndefined();
  });
});
