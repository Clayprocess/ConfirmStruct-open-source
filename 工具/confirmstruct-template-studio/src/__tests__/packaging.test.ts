import { describe, expect, test } from "vitest";
import fs from "node:fs";
import path from "node:path";

const packageJson = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../../package.json"), "utf8")
) as {
  productName?: string;
  scripts?: Record<string, string>;
  devDependencies?: Record<string, string>;
  dependencies?: Record<string, string>;
  build?: {
    appId?: string;
    icon?: string;
    productName?: string;
    directories?: { output?: string };
    files?: string[];
    mac?: { target?: string[]; category?: string };
    win?: { target?: string[] };
    nsis?: { oneClick?: boolean; allowToChangeInstallationDirectory?: boolean };
  };
};

describe("desktop packaging metadata", () => {
  test("declares production packaging scripts for macOS and Windows", () => {
    expect(packageJson.scripts).toMatchObject({
      "smoke:electron": "pnpm build && node scripts/smoke-electron.mjs",
      "clean": "node scripts/clean.mjs",
      "smoke": "pnpm smoke:pdf && pnpm smoke:production && pnpm smoke:electron && pnpm smoke:production-flow",
      "smoke:pdf": "pnpm build && node scripts/smoke-real-pdf.mjs",
      "smoke:production": "pnpm build && node scripts/smoke-production-export.mjs",
      "pack:all:dir": "pnpm build && electron-builder --dir && electron-builder --win --x64 --dir",
      "smoke:packaged:mac": "pnpm pack:dir && node scripts/smoke-packaged-mac.mjs",
      "smoke:packaged:win": "pnpm pack:dir && node scripts/smoke-packaged-win.mjs",
      "smoke:packaged:contents": "node scripts/smoke-packaged-contents.mjs",
      "smoke:packaged": "pnpm pack:all:dir && node scripts/smoke-packaged-contents.mjs && node scripts/smoke-packaged-mac.mjs && node scripts/smoke-packaged-win.mjs",
      "smoke:production-flow": "pnpm build && node scripts/smoke-electron-production-flow.mjs",
      "release:check": "node scripts/release-readiness.mjs --strict",
      "release:check:local": "node scripts/release-readiness.mjs",
      "release:audit:local": "node scripts/release-audit.mjs --local",
      "release:audit": "node scripts/release-audit.mjs",
      "release:manifest": "node scripts/release-manifest.mjs",
      "release:manifest:check": "node scripts/release-manifest.mjs --check",
      "pack:dir": "pnpm build && electron-builder --dir",
      "dist:mac": "pnpm build && electron-builder --mac",
      "dist:win": "pnpm build && electron-builder --win --x64"
    });
    expect(packageJson.scripts?.build).toBe("pnpm clean && tsc -p tsconfig.electron.json && tsc --noEmit -p tsconfig.json && vite build");
    expect(packageJson.devDependencies).toHaveProperty("electron-builder");
    expect(packageJson.devDependencies).toHaveProperty("electron");
    expect(packageJson.devDependencies).toHaveProperty("playwright-core");
    expect(packageJson.devDependencies).toHaveProperty("vite");
    expect(packageJson.dependencies).not.toHaveProperty("electron");
    expect(packageJson.dependencies).not.toHaveProperty("vite");
  });

  test("configures electron-builder with stable app identity and platform targets", () => {
    expect(packageJson.productName).toBe("ConfirmStruct Template Studio");
    expect(packageJson).toHaveProperty("author");
    expect(packageJson.build).toMatchObject({
      appId: "com.confirmstruct.template-studio",
      icon: "build/icon",
      productName: "ConfirmStruct Template Studio",
      directories: { output: "release" },
      mac: {
        target: ["dmg", "zip"],
        category: "public.app-category.productivity"
      },
      win: {
        target: ["nsis", "zip"]
      },
      nsis: {
        oneClick: false,
        allowToChangeInstallationDirectory: true
      }
    });
    expect(packageJson.build?.files).toEqual(expect.arrayContaining([
      "dist/**/*",
      "package.json"
    ]));
  });

  test("ships platform app icons instead of the default Electron icon", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const iconFiles = ["build/icon.icns", "build/icon.ico", "build/icon.png"];

    for (const iconFile of iconFiles) {
      const iconPath = path.join(projectRoot, iconFile);
      expect(fs.existsSync(iconPath), `${iconFile} should exist`).toBe(true);
      expect(fs.statSync(iconPath).size, `${iconFile} should not be empty`).toBeGreaterThan(1024);
    }
  });

  test("ships a repeatable Electron smoke test script", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const smokeScript = path.join(projectRoot, "scripts/smoke-electron.mjs");

    expect(fs.existsSync(smokeScript)).toBe(true);
    expect(fs.readFileSync(smokeScript, "utf8")).toContain("ConfirmStruct Template Studio");
  });

  test("hardens the Electron renderer for production desktop use", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const mainProcess = fs.readFileSync(path.join(projectRoot, "src/main/main.ts"), "utf8");

    expect(mainProcess).toContain("contextIsolation: true");
    expect(mainProcess).toContain("nodeIntegration: false");
    expect(mainProcess).toContain("sandbox: true");
    expect(mainProcess).toContain("setWindowOpenHandler");
    expect(mainProcess).toContain("will-navigate");
  });

  test("exposes a clipboard diagnostics bridge for production support", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const mainProcess = fs.readFileSync(path.join(projectRoot, "src/main/main.ts"), "utf8");
    const preload = fs.readFileSync(path.join(projectRoot, "src/preload.cts"), "utf8");
    const renderer = fs.readFileSync(path.join(projectRoot, "src/renderer/main.ts"), "utf8");

    expect(mainProcess).toContain("diagnostics:getRuntime");
    expect(mainProcess).toContain("diagnostics:copyText");
    expect(preload).toContain("getRuntimeDiagnostics");
    expect(preload).toContain("copyDiagnosticsText");
    expect(renderer).toContain("copyDiagnosticsBtn");
    expect(renderer).toContain("formatStudioDiagnostics");
  });

  test("ships a repeatable Electron production-flow smoke test script", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const smokeScript = path.join(projectRoot, "scripts/smoke-electron-production-flow.mjs");

    expect(fs.existsSync(smokeScript)).toBe(true);
    const script = fs.readFileSync(smokeScript, "utf8");
    expect(script).toContain("CONFIRMSTRUCT_STUDIO_EXPORT_DIR");
    expect(script).toContain("CONFIRMSTRUCT_STUDIO_ALLOW_AUTOMATED_EXPORT");
    expect(script).toContain("pdfInput");
    expect(script).toContain("detectColumnsBtn");
    expect(script).toContain("pointColumnLineBtn");
    expect(script).toContain("pointRowLineBtn");
    expect(script).toContain("deleteSelectedColumnLineBtn");
    expect(script).toContain("deleteSelectedRowLineBtn");
    expect(script).toContain("confirmExportBtn");
    expect(script).toContain("注销的银行存款账户");
  });

  test("exposes graphical selected-line deletion controls", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const renderer = fs.readFileSync(path.join(projectRoot, "src/renderer/main.ts"), "utf8");

    expect(renderer).toContain("deleteSelectedColumnLineBtn");
    expect(renderer).toContain("deleteSelectedRowLineBtn");
    expect(renderer).toContain("selectedColumnBoundaryIndex");
    expect(renderer).toContain("selectedRowBoundaryIndex");
  });

  test("exposes graphical PDF column-line detection controls", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const renderer = fs.readFileSync(path.join(projectRoot, "src/renderer/main.ts"), "utf8");

    expect(renderer).toContain("detectColumnsBtn");
    expect(renderer).toContain("detectColumnRulesFromLines");
    expect(renderer).toContain("已识别");
  });

  test("renders document-level production blockers in the export overview", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const renderer = fs.readFileSync(path.join(projectRoot, "src/renderer/main.ts"), "utf8");

    expect(renderer).toContain("documentBlockers");
    expect(renderer).toContain("export-document-blockers");
  });

  test("renders non-blocking production warnings in the export overview", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const renderer = fs.readFileSync(path.join(projectRoot, "src/renderer/main.ts"), "utf8");
    const styles = fs.readFileSync(path.join(projectRoot, "src/renderer/styles.css"), "utf8");

    expect(renderer).toContain("warningCount");
    expect(renderer).toContain("export-section-warning");
    expect(styles).toContain(".export-section-warning");
  });

  test("exposes page filter controls for production PDF cleanup", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const renderer = fs.readFileSync(path.join(projectRoot, "src/renderer/main.ts"), "utf8");

    expect(renderer).toContain("headerCutoffInput");
    expect(renderer).toContain("footerCutoffInput");
    expect(renderer).toContain("endMarkersInput");
  });

  test("ships a repeatable packaged macOS smoke test script", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const smokeScript = path.join(projectRoot, "scripts/smoke-packaged-mac.mjs");

    expect(fs.existsSync(smokeScript)).toBe(true);
    expect(fs.readFileSync(smokeScript, "utf8")).toContain("release/mac-arm64");
    expect(fs.readFileSync(smokeScript, "utf8")).toContain("ConfirmStruct Template Studio.app");
  });

  test("ships a repeatable packaged Windows smoke test script", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const smokeScript = path.join(projectRoot, "scripts/smoke-packaged-win.mjs");

    expect(fs.existsSync(smokeScript)).toBe(true);
    const script = fs.readFileSync(smokeScript, "utf8");
    expect(script).toContain("release/win-unpacked");
    expect(script).toContain("ConfirmStruct Template Studio.exe");
    expect(script).toContain("process.platform !== \"win32\"");
    expect(script).toContain("verifyTemplateStudioShell");
  });

  test("packaged smoke checks the diagnostics bridge", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const smokeHelper = fs.readFileSync(path.join(projectRoot, "scripts/lib/electron-smoke-check.mjs"), "utf8");

    expect(smokeHelper).toContain("getRuntimeDiagnostics");
    expect(smokeHelper).toContain("copyDiagnosticsText");
  });

  test("ships a repeatable packaged contents smoke test script", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const smokeScript = path.join(projectRoot, "scripts/smoke-packaged-contents.mjs");

    expect(fs.existsSync(smokeScript)).toBe(true);
    const script = fs.readFileSync(smokeScript, "utf8");
    expect(script).toContain("app.asar");
    expect(script).toContain("process.platform");
    expect(script).toContain("requiredOn");
    expect(script).toContain("win32");
    expect(script).toContain("darwin");
    expect(script).toContain("release/mac-arm64/ConfirmStruct Template Studio.app");
    expect(script).toContain("release/win-unpacked");
    expect(script).toContain("dist/main/main.js");
    expect(script).toContain("dist/main/atomicWrite.js");
    expect(script).toContain("dist/preload.cjs");
    expect(script).toContain("dist/renderer/index.html");
    expect(script).toContain("dist/renderer/pdfjs-standard-fonts/LiberationSans-Regular.ttf");
    expect(script).toContain("extractFile");
    expect(script).toContain("sandbox: true");
    expect(script).toContain("setWindowOpenHandler");
  });

  test("ships a repeatable production export smoke test script", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const smokeScript = path.join(projectRoot, "scripts/smoke-production-export.mjs");
    
    expect(fs.existsSync(smokeScript)).toBe(true);
    expect(fs.readFileSync(smokeScript, "utf8")).toContain("buildExcelPayloads");
    expect(fs.readFileSync(smokeScript, "utf8")).toContain("saveExcelPayloadsToDirectory");
  });

  test("ships a repeatable real PDF smoke test script", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const smokeScript = path.join(projectRoot, "scripts/smoke-real-pdf.mjs");

    expect(fs.existsSync(smokeScript)).toBe(true);
    expect(fs.readFileSync(smokeScript, "utf8")).toContain("loadStudioDocumentFromPdfData");
    expect(fs.readFileSync(smokeScript, "utf8")).toContain("smoke-text-bank.pdf");
    expect(fs.readFileSync(smokeScript, "utf8")).toContain("standardFontDataUrl");
    expect(fs.readFileSync(smokeScript, "utf8")).toContain("Unable to load font data");
  });

  test("copies PDF.js standard fonts into the renderer bundle", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const viteConfig = fs.readFileSync(path.join(projectRoot, "vite.config.ts"), "utf8");

    expect(viteConfig).toContain("pdfjs-standard-fonts");
    expect(viteConfig).toContain("standard_fonts");
    expect(viteConfig).toContain("writeBundle");
    expect(viteConfig).toContain("configureServer");
  });

  test("cleans stale build output before packaging", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const cleanScript = path.join(projectRoot, "scripts/clean.mjs");

    expect(fs.existsSync(cleanScript)).toBe(true);
    expect(fs.readFileSync(cleanScript, "utf8")).toContain("dist");
  });

  test("ships a production release readiness gate", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const readinessScript = path.join(projectRoot, "scripts/release-readiness.mjs");

    expect(fs.existsSync(readinessScript)).toBe(true);
    expect(fs.readFileSync(readinessScript, "utf8")).toContain("APPLE_ID");
    expect(fs.readFileSync(readinessScript, "utf8")).toContain("WIN_CSC_LINK");
    expect(fs.readFileSync(readinessScript, "utf8")).toContain("scripts/smoke-packaged-mac.mjs");
    expect(fs.readFileSync(readinessScript, "utf8")).toContain("scripts/smoke-packaged-win.mjs");
    expect(fs.readFileSync(readinessScript, "utf8")).toContain("scripts/release-audit.mjs");
    expect(fs.readFileSync(readinessScript, "utf8")).toContain("scripts/release-manifest.mjs");
  });

  test("ships a production release audit gate", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const auditScript = path.join(projectRoot, "scripts/release-audit.mjs");

    expect(fs.existsSync(auditScript)).toBe(true);
    const script = fs.readFileSync(auditScript, "utf8");
    expect(script).toContain("release:check:local");
    expect(script).toContain("release:check");
    expect(script).toContain("smoke:packaged");
    expect(script).toContain("release:manifest:check");
    expect(script).toContain("--dry-run");
  });

  test("ships a release artifact manifest generator", () => {
    const projectRoot = path.resolve(__dirname, "../..");
    const manifestScript = path.join(projectRoot, "scripts/release-manifest.mjs");

    expect(fs.existsSync(manifestScript)).toBe(true);
    expect(fs.readFileSync(manifestScript, "utf8")).toContain("sha256");
    expect(fs.readFileSync(manifestScript, "utf8")).toContain("--check");
    expect(fs.readFileSync(manifestScript, "utf8")).toContain("release-manifest.json");
  });
});
