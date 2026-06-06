import fs from "node:fs";
import path from "node:path";

export async function verifyTemplateStudioShell(app, root, screenshotName) {
  try {
    const window = await app.firstWindow({ timeout: 20000 });
    await window.waitForLoadState("domcontentloaded", { timeout: 20000 });
    await window.waitForSelector("text=ConfirmStruct Template Studio", { timeout: 20000 });
    await window.waitForSelector("text=通用函证标准化工具", { timeout: 20000 });
    await window.waitForSelector("#openPdfBtn", { state: "visible", timeout: 20000 });
    await window.waitForSelector("#exportExcelBtn", { state: "visible", timeout: 20000 });

    const sectionCount = await window.locator(".section-tab").count();
    if (sectionCount !== 16) {
      throw new Error(`Expected 16 ConfirmStruct sections, got ${sectionCount}.`);
    }

    const nativeBridgeReady = await window.evaluate(() => Boolean(
      window.studioApi?.openPdfFile
        && window.studioApi?.saveProfile
        && window.studioApi?.openProfile
        && window.studioApi?.saveExcelPayloads
        && window.studioApi?.getRuntimeDiagnostics
        && window.studioApi?.copyDiagnosticsText
    ));
    if (!nativeBridgeReady) {
      throw new Error("Electron preload bridge is not ready.");
    }
  } catch (error) {
    const outputDir = path.join(root, "output", "playwright");
    fs.mkdirSync(outputDir, { recursive: true });
    const pages = app.windows();
    if (pages[0]) {
      await pages[0].screenshot({ path: path.join(outputDir, screenshotName) });
    }
    throw error;
  }
}
