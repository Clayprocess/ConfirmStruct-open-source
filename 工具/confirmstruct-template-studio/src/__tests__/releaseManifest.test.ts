import { describe, expect, test } from "vitest";
import fs from "node:fs";
import fsPromises from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const projectRoot = path.resolve(__dirname, "../..");
const scriptPath = path.join(projectRoot, "scripts/release-manifest.mjs");

describe("release artifact manifest", () => {
  test("is exposed as a production release script", () => {
    const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, "package.json"), "utf8"));

    expect(packageJson.scripts).toMatchObject({
      "release:manifest": "node scripts/release-manifest.mjs",
      "release:manifest:check": "node scripts/release-manifest.mjs --check"
    });
    expect(fs.existsSync(scriptPath)).toBe(true);
  });

  test("writes SHA-256 checksums for distributable artifacts", async () => {
    const dir = await fsPromises.mkdtemp(path.join(os.tmpdir(), "confirmstruct-release-manifest-"));
    const artifactPath = path.join(dir, "ConfirmStruct Template Studio-0.1.0-arm64.dmg");

    try {
      await fsPromises.writeFile(artifactPath, "release artifact", "utf8");

      const result = spawnSync(process.execPath, [scriptPath, "--release-dir", dir, "--json"], {
        cwd: projectRoot,
        encoding: "utf8"
      });

      expect(result.status).toBe(0);
      const output = JSON.parse(result.stdout);
      expect(output.artifacts).toEqual([
        expect.objectContaining({
          fileName: "ConfirmStruct Template Studio-0.1.0-arm64.dmg",
          sizeBytes: 16,
          sha256: "133cfccb5b503cf4040c95f3dfad56d07c1574283a1e39066b594f6ee33711ba"
        })
      ]);
      const manifest = JSON.parse(await fsPromises.readFile(path.join(dir, "release-manifest.json"), "utf8"));
      expect(manifest.artifacts[0].sha256).toBe(output.artifacts[0].sha256);
    } finally {
      await fsPromises.rm(dir, { recursive: true, force: true });
    }
  });

  test("fails clearly when no distributable artifacts exist", async () => {
    const dir = await fsPromises.mkdtemp(path.join(os.tmpdir(), "confirmstruct-release-empty-"));

    try {
      const result = spawnSync(process.execPath, [scriptPath, "--release-dir", dir, "--json"], {
        cwd: projectRoot,
        encoding: "utf8"
      });

      expect(result.status).toBe(1);
      const output = JSON.parse(result.stdout);
      expect(output.ready).toBe(false);
      expect(output.blockers[0]).toContain("未找到可发布安装包");
      expect(output.blockers[0]).toContain("pnpm dist:mac");
      expect(output.blockers[0]).toContain("pnpm dist:win");
    } finally {
      await fsPromises.rm(dir, { recursive: true, force: true });
    }
  });

  test("checks an existing manifest against current artifact checksums", async () => {
    const dir = await fsPromises.mkdtemp(path.join(os.tmpdir(), "confirmstruct-release-check-"));
    const artifactPath = path.join(dir, "ConfirmStruct Template Studio-0.1.0-arm64.dmg");

    try {
      await fsPromises.writeFile(artifactPath, "release artifact", "utf8");

      const generateResult = spawnSync(process.execPath, [scriptPath, "--release-dir", dir, "--json"], {
        cwd: projectRoot,
        encoding: "utf8"
      });
      expect(generateResult.status).toBe(0);

      const checkResult = spawnSync(process.execPath, [scriptPath, "--release-dir", dir, "--check", "--json"], {
        cwd: projectRoot,
        encoding: "utf8"
      });

      expect(checkResult.status).toBe(0);
      const output = JSON.parse(checkResult.stdout);
      expect(output.ready).toBe(true);
      expect(output.checked).toBe(true);
      expect(output.artifacts).toEqual([
        expect.objectContaining({
          fileName: "ConfirmStruct Template Studio-0.1.0-arm64.dmg",
          sizeBytes: 16,
          sha256: "133cfccb5b503cf4040c95f3dfad56d07c1574283a1e39066b594f6ee33711ba"
        })
      ]);
    } finally {
      await fsPromises.rm(dir, { recursive: true, force: true });
    }
  });

  test("fails manifest checks when an artifact changes after manifest generation", async () => {
    const dir = await fsPromises.mkdtemp(path.join(os.tmpdir(), "confirmstruct-release-tamper-"));
    const artifactPath = path.join(dir, "ConfirmStruct Template Studio-0.1.0-arm64.dmg");

    try {
      await fsPromises.writeFile(artifactPath, "release artifact", "utf8");
      const generateResult = spawnSync(process.execPath, [scriptPath, "--release-dir", dir, "--json"], {
        cwd: projectRoot,
        encoding: "utf8"
      });
      expect(generateResult.status).toBe(0);

      await fsPromises.writeFile(artifactPath, "tampered release artifact", "utf8");

      const checkResult = spawnSync(process.execPath, [scriptPath, "--release-dir", dir, "--check", "--json"], {
        cwd: projectRoot,
        encoding: "utf8"
      });

      expect(checkResult.status).toBe(1);
      const output = JSON.parse(checkResult.stdout);
      expect(output.ready).toBe(false);
      expect(output.checked).toBe(true);
      expect(output.blockers.join("\n")).toContain("SHA-256 不匹配");
    } finally {
      await fsPromises.rm(dir, { recursive: true, force: true });
    }
  });

  test("fails manifest checks clearly when the manifest is missing", async () => {
    const dir = await fsPromises.mkdtemp(path.join(os.tmpdir(), "confirmstruct-release-missing-manifest-"));

    try {
      await fsPromises.writeFile(path.join(dir, "ConfirmStruct Template Studio-0.1.0-arm64.dmg"), "release artifact", "utf8");

      const checkResult = spawnSync(process.execPath, [scriptPath, "--release-dir", dir, "--check", "--json"], {
        cwd: projectRoot,
        encoding: "utf8"
      });

      expect(checkResult.status).toBe(1);
      const output = JSON.parse(checkResult.stdout);
      expect(output.ready).toBe(false);
      expect(output.checked).toBe(true);
      expect(output.blockers[0]).toContain("release-manifest.json");
    } finally {
      await fsPromises.rm(dir, { recursive: true, force: true });
    }
  });
});
