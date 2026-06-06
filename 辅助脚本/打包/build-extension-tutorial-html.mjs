import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const outputDir = path.join(rootDir, "发布");
const historyDir = path.join(outputDir, "历史版本");
const manifestPath = path.join(rootDir, "插件源码/confirmstruct-extension/manifest.json");

function parseVersion(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version || "");
  if (!match) return null;
  return match.slice(1).map((part) => Number(part));
}

function compareVersions(a, b) {
  for (let index = 0; index < 3; index += 1) {
    if (a.parts[index] !== b.parts[index]) return a.parts[index] - b.parts[index];
  }
  return 0;
}

async function readReleaseVersion() {
  const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  const parts = parseVersion(manifest.version);
  if (!parts) throw new Error(`manifest.json version 非法：${manifest.version || "(empty)"}`);
  return { text: manifest.version, parts };
}

async function findLatestTutorialTemplate(currentVersion) {
  const entries = await fs.readdir(historyDir, { withFileTypes: true });
  const candidates = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || !/^v\d+\.\d+\.\d+$/.test(entry.name)) continue;
    const versionText = entry.name.slice(1);
    const parts = parseVersion(versionText);
    if (!parts) continue;
    const candidate = { text: versionText, parts };
    if (compareVersions(candidate, currentVersion) >= 0) continue;

    const tutorialPath = path.join(
      historyDir,
      entry.name,
      `ConfirmStruct-extension-v${versionText}-使用教程.html`
    );
    const stat = await fs.stat(tutorialPath).catch(() => null);
    if (stat?.isFile()) candidates.push({ ...candidate, tutorialPath });
  }

  candidates.sort((a, b) => compareVersions(b, a));
  return candidates[0] || null;
}

async function main() {
  const currentVersion = await readReleaseVersion();
  const template = await findLatestTutorialTemplate(currentVersion);
  if (!template) throw new Error("未找到可复用的历史教程 HTML 模板。");

  const source = await fs.readFile(template.tutorialPath, "utf8");
  const versionPattern = new RegExp(`v${template.text.replaceAll(".", "\\.")}`, "g");
  const html = source.replace(versionPattern, `v${currentVersion.text}`);
  const outputPath = path.join(
    outputDir,
    `ConfirmStruct-extension-v${currentVersion.text}-使用教程.html`
  );

  await fs.writeFile(outputPath, html, "utf8");
  console.log(
    `已生成教程 HTML：${path.relative(rootDir, outputPath)}（模板 ${path.relative(rootDir, template.tutorialPath)}）`
  );
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
