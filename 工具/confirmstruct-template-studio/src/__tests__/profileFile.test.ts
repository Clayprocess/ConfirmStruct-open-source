import { afterEach, describe, expect, test, vi } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { MAX_PROFILE_FILE_BYTES, readProfileFileForRenderer, writeProfileFileForRenderer } from "../main/profileFile";

describe("profile file helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("writes a profile file and returns a structured success", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-profile-save-"));
    const filePath = path.join(dir, "bank.confirmstruct-profile.json");

    try {
      const result = await writeProfileFileForRenderer(filePath, "{\"version\":1}");

      expect(result).toMatchObject({
        ok: true,
        canceled: false,
        filePath
      });
      expect(await fs.readFile(filePath, "utf8")).toBe("{\"version\":1}");
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  test("returns a structured failure when a profile cannot be saved", async () => {
    const result = await writeProfileFileForRenderer(
      path.join(os.tmpdir(), "missing-confirmstruct-profile-dir", "bank.json"),
      "{}"
    );

    expect(result).toMatchObject({
      ok: false,
      canceled: false
    });
    expect(result.errorMessage).toContain("模板保存失败");
  });

  test("rejects an oversized profile before saving", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-profile-save-large-"));
    const filePath = path.join(dir, "too-large.confirmstruct-profile.json");

    try {
      const result = await writeProfileFileForRenderer(filePath, "x".repeat(MAX_PROFILE_FILE_BYTES + 1));

      expect(result).toMatchObject({
        ok: false,
        canceled: false,
        filePath
      });
      expect(result.errorMessage).toContain("模板保存失败：文件过大");
      await expect(fs.access(filePath)).rejects.toThrow();
      expect((await fs.readdir(dir)).filter((fileName) => fileName.includes(".tmp-"))).toEqual([]);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  test("keeps the existing profile intact when the final atomic replace fails", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-profile-atomic-"));
    const filePath = path.join(dir, "bank.confirmstruct-profile.json");

    try {
      await fs.writeFile(filePath, "{\"version\":1}", "utf8");
      vi.spyOn(fs, "rename").mockRejectedValueOnce(new Error("rename failed"));

      const result = await writeProfileFileForRenderer(filePath, "{\"version\":2}");

      expect(result).toMatchObject({
        ok: false,
        canceled: false,
        filePath
      });
      expect(result.errorMessage).toContain("模板保存失败");
      expect(await fs.readFile(filePath, "utf8")).toBe("{\"version\":1}");
      expect((await fs.readdir(dir)).filter((fileName) => fileName.includes(".tmp-"))).toEqual([]);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  test("reads profile content for the renderer", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-profile-open-"));
    const filePath = path.join(dir, "bank.confirmstruct-profile.json");

    try {
      await fs.writeFile(filePath, "{\"profileName\":\"银行模板\"}", "utf8");

      const result = await readProfileFileForRenderer(filePath);

      expect(result).toMatchObject({
        ok: true,
        canceled: false,
        filePath,
        content: "{\"profileName\":\"银行模板\"}"
      });
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  test("returns a structured failure when a profile cannot be read", async () => {
    const result = await readProfileFileForRenderer(path.join(os.tmpdir(), "missing-confirmstruct-profile.json"));

    expect(result).toMatchObject({
      ok: false,
      canceled: false
    });
    expect(result.errorMessage).toContain("模板读取失败");
  });

  test("rejects an oversized profile before returning JSON content", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "confirmstruct-profile-large-"));
    const filePath = path.join(dir, "too-large.confirmstruct-profile.json");

    try {
      await fs.writeFile(filePath, "");
      await fs.truncate(filePath, 5 * 1024 * 1024 + 1);

      const result = await readProfileFileForRenderer(filePath);

      expect(result).toMatchObject({
        ok: false,
        canceled: false,
        filePath
      });
      expect(result.errorMessage).toContain("模板读取失败：文件过大");
      expect(result.content).toBeUndefined();
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
