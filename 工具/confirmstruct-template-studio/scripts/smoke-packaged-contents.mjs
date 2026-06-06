import { extractFile, listPackage } from "@electron/asar";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const artifacts = [
  {
    label: "macOS arm64 app bundle",
    requiredOn: ["darwin"],
    bundle: "release/mac-arm64/ConfirmStruct Template Studio.app",
    requiredFiles: [
      "release/mac-arm64/ConfirmStruct Template Studio.app/Contents/MacOS/ConfirmStruct Template Studio",
      "release/mac-arm64/ConfirmStruct Template Studio.app/Contents/Resources/icon.icns",
      "release/mac-arm64/ConfirmStruct Template Studio.app/Contents/Resources/app.asar"
    ],
    asar: "release/mac-arm64/ConfirmStruct Template Studio.app/Contents/Resources/app.asar"
  },
  {
    label: "Windows x64 unpacked app",
    requiredOn: ["darwin", "win32"],
    bundle: "release/win-unpacked",
    requiredFiles: [
      "release/win-unpacked/ConfirmStruct Template Studio.exe",
      "release/win-unpacked/resources/app.asar"
    ],
    asar: "release/win-unpacked/resources/app.asar"
  }
];

const requiredAsarEntries = [
  "/dist/main/main.js",
  "/dist/main/atomicWrite.js",
  "/dist/preload.cjs",
  "/dist/renderer/index.html",
  "/dist/renderer/pdfjs-standard-fonts/LiberationSans-Regular.ttf",
  "/dist/shared/pdfDocumentReader.js",
  "/dist/shared/profileInterpreter.js",
  "/package.json"
];

const forbiddenAsarEntries = [
  "/dist/preload.js"
];

const requiredMainProcessSnippets = [
  "contextIsolation: true",
  "nodeIntegration: false",
  "sandbox: true",
  "webSecurity: true",
  "setWindowOpenHandler",
  "will-navigate"
];

const checks = [];
const blockers = [];

const applicableArtifacts = artifacts.filter((artifact) => artifact.requiredOn.includes(process.platform));

for (const artifact of applicableArtifacts) {
  for (const relativePath of artifact.requiredFiles) {
    checkFile(relativePath, `${artifact.label} includes ${relativePath}`);
  }

  const asarPath = path.join(root, artifact.asar);
  if (!isReadableFile(asarPath)) {
    continue;
  }

  const entries = new Set(listPackage(asarPath, { isPack: false }));
  for (const entry of requiredAsarEntries) {
    if (entries.has(entry)) {
      checks.push(`${artifact.label} app.asar includes ${entry}`);
    } else {
      blockers.push(`${artifact.asar} is missing ${entry}.`);
    }
  }
  for (const entry of forbiddenAsarEntries) {
    if (entries.has(entry)) {
      blockers.push(`${artifact.asar} unexpectedly includes stale ${entry}.`);
    } else {
      checks.push(`${artifact.label} app.asar does not include stale ${entry}`);
    }
  }
  checkMainProcessHardening(artifact, asarPath);
}

if (blockers.length > 0) {
  console.error("Packaged contents smoke test failed.");
  console.error("Build artifacts first with: pnpm pack:all:dir, or the platform-specific packaged smoke command.");
  for (const blocker of blockers) {
    console.error(`FAIL ${blocker}`);
  }
  process.exit(1);
}

for (const check of checks) {
  console.log(`OK  ${check}`);
}
console.log(`Packaged contents smoke test passed: ${applicableArtifacts.length} packaged app outputs inspected.`);

function checkFile(relativePath, message) {
  const filePath = path.join(root, relativePath);
  if (isReadableFile(filePath)) {
    checks.push(message);
  } else {
    blockers.push(`${relativePath} is missing or empty.`);
  }
}

function isReadableFile(filePath) {
  return fs.existsSync(filePath) && fs.statSync(filePath).isFile() && fs.statSync(filePath).size > 0;
}

function checkMainProcessHardening(artifact, asarPath) {
  let mainProcess;
  try {
    mainProcess = extractFile(asarPath, "dist/main/main.js").toString("utf8");
  } catch (error) {
    blockers.push(`${artifact.asar} cannot read dist/main/main.js: ${getErrorMessage(error)}.`);
    return;
  }

  for (const snippet of requiredMainProcessSnippets) {
    if (mainProcess.includes(snippet)) {
      checks.push(`${artifact.label} main process keeps ${snippet}`);
    } else {
      blockers.push(`${artifact.asar} main process is missing ${snippet}.`);
    }
  }
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
