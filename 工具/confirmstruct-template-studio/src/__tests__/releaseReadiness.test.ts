import { describe, expect, test } from "vitest";
import { spawnSync } from "node:child_process";
import path from "node:path";

const projectRoot = path.resolve(__dirname, "../..");
const scriptPath = path.join(projectRoot, "scripts/release-readiness.mjs");

describe("release readiness gate", () => {
  test("blocks strict release checks when signing credentials are missing", () => {
    const result = runReleaseReadiness({
      APPLE_ID: "",
      APPLE_APP_SPECIFIC_PASSWORD: "",
      APPLE_TEAM_ID: "",
      CSC_LINK: "",
      CSC_KEY_PASSWORD: "",
      WIN_CSC_LINK: "",
      WIN_CSC_KEY_PASSWORD: ""
    }, ["--strict", "--json"]);

    expect(result.status).toBe(1);
    const output = JSON.parse(result.stdout);
    expect(output.ready).toBe(false);
    expect(output.blockers).toEqual(expect.arrayContaining([
      "macOS notarization credentials are required: set APPLE_ID + APPLE_APP_SPECIFIC_PASSWORD + APPLE_TEAM_ID, or APPLE_API_KEY + APPLE_API_KEY_ID + APPLE_API_ISSUER, or APPLE_KEYCHAIN_PROFILE.",
      "CSC_LINK is required for macOS code signing.",
      "WIN_CSC_LINK is required for Windows code signing."
    ]));
  });

  test("passes strict release checks when release credentials are present", () => {
    const result = runReleaseReadiness({
      APPLE_ID: "release@example.com",
      APPLE_APP_SPECIFIC_PASSWORD: "app-specific-password",
      APPLE_TEAM_ID: "TEAM123456",
      CSC_LINK: "/tmp/mac-certificate.p12",
      CSC_KEY_PASSWORD: "mac-password",
      WIN_CSC_LINK: "/tmp/windows-certificate.pfx",
      WIN_CSC_KEY_PASSWORD: "win-password"
    }, ["--strict", "--json"]);

    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout);
    expect(output.ready).toBe(true);
    expect(output.blockers).toEqual([]);
    expect(output.checks).toEqual(expect.arrayContaining([
      "scripts/smoke-packaged-mac.mjs exists",
      "scripts/smoke-packaged-win.mjs exists",
      "scripts/smoke-packaged-contents.mjs exists",
      "scripts/release-audit.mjs exists",
      "scripts/release-manifest.mjs exists"
    ]));
  });

  test("passes strict release checks with Apple API key notarization credentials", () => {
    const result = runReleaseReadiness({
      APPLE_ID: "",
      APPLE_APP_SPECIFIC_PASSWORD: "",
      APPLE_TEAM_ID: "",
      APPLE_API_KEY: "/tmp/AuthKey_ABC1234567.p8",
      APPLE_API_KEY_ID: "ABC1234567",
      APPLE_API_ISSUER: "00000000-0000-0000-0000-000000000000",
      CSC_LINK: "/tmp/mac-certificate.p12",
      CSC_KEY_PASSWORD: "mac-password",
      WIN_CSC_LINK: "/tmp/windows-certificate.pfx",
      WIN_CSC_KEY_PASSWORD: "win-password"
    }, ["--strict", "--json"]);

    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout);
    expect(output.ready).toBe(true);
    expect(output.blockers).toEqual([]);
    expect(output.checks).toEqual(expect.arrayContaining([
      "Apple API key notarization credentials are set"
    ]));
  });

  test("passes strict release checks with Apple keychain notarization credentials", () => {
    const result = runReleaseReadiness({
      APPLE_ID: "",
      APPLE_APP_SPECIFIC_PASSWORD: "",
      APPLE_TEAM_ID: "",
      APPLE_API_KEY: "",
      APPLE_API_KEY_ID: "",
      APPLE_API_ISSUER: "",
      APPLE_KEYCHAIN_PROFILE: "confirmstruct-notary",
      CSC_LINK: "/tmp/mac-certificate.p12",
      CSC_KEY_PASSWORD: "mac-password",
      WIN_CSC_LINK: "/tmp/windows-certificate.pfx",
      WIN_CSC_KEY_PASSWORD: "win-password"
    }, ["--strict", "--json"]);

    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout);
    expect(output.ready).toBe(true);
    expect(output.blockers).toEqual([]);
    expect(output.checks).toEqual(expect.arrayContaining([
      "Apple keychain notarization credentials are set"
    ]));
  });
});

function runReleaseReadiness(env: Record<string, string>, args: string[]) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    cwd: projectRoot,
    env: { ...process.env, ...env },
    encoding: "utf8"
  });
}
