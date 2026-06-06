import { describe, expect, test } from "vitest";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const projectRoot = path.resolve(__dirname, "../..");
const scriptPath = path.join(projectRoot, "scripts/release-audit.mjs");

describe("release audit gate", () => {
  test("is exposed as local and strict production audit scripts", () => {
    const packageJson = JSON.parse(fs.readFileSync(path.join(projectRoot, "package.json"), "utf8"));

    expect(packageJson.scripts).toMatchObject({
      "release:audit:local": "node scripts/release-audit.mjs --local",
      "release:audit": "node scripts/release-audit.mjs"
    });
    expect(fs.existsSync(scriptPath)).toBe(true);
  });

  test("dry-runs the local preflight audit without requiring installer artifacts", () => {
    const result = spawnSync(process.execPath, [scriptPath, "--local", "--dry-run", "--json"], {
      cwd: projectRoot,
      encoding: "utf8"
    });

    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout);
    expect(output.mode).toBe("local");
    expect(output.ready).toBe(true);
    expect(output.steps.map((step: { command: string }) => step.command)).toEqual([
      "pnpm release:check:local",
      "pnpm test",
      "pnpm smoke",
      "pnpm smoke:packaged"
    ]);
  });

  test("dry-runs the strict production audit including manifest verification", () => {
    const result = spawnSync(process.execPath, [scriptPath, "--dry-run", "--json"], {
      cwd: projectRoot,
      encoding: "utf8"
    });

    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout);
    expect(output.mode).toBe("strict");
    expect(output.ready).toBe(true);
    expect(output.steps.map((step: { command: string }) => step.command)).toEqual([
      "pnpm release:check",
      "pnpm test",
      "pnpm smoke",
      "pnpm smoke:packaged",
      "pnpm release:manifest:check"
    ]);
  });

  test("surfaces command failures with the failed step name", () => {
    const result = spawnSync(process.execPath, [scriptPath, "--command", "node -e \"process.exit(7)\"", "--json"], {
      cwd: projectRoot,
      encoding: "utf8"
    });

    expect(result.status).toBe(7);
    const output = JSON.parse(result.stdout);
    expect(output.ready).toBe(false);
    expect(output.failedStep).toBe("custom-1");
    expect(output.steps).toEqual([
      expect.objectContaining({
        name: "custom-1",
        command: "node -e \"process.exit(7)\"",
        status: "failed",
        exitCode: 7
      })
    ]);
  });
});
