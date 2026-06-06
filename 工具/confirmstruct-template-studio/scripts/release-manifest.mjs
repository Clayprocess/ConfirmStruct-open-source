import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = parseArgs(process.argv.slice(2));
const releaseDir = path.resolve(root, args.releaseDir || "release");
const json = args.json;
const check = args.check;
const manifestPath = path.join(releaseDir, "release-manifest.json");
const distributableExtensions = new Set([".dmg", ".exe", ".msi", ".msix", ".zip"]);

try {
  const manifest = check ? checkManifest() : generateManifest();

  if (!check && manifest.ready) {
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  }

  if (json) {
    process.stdout.write(`${JSON.stringify(manifest, null, 2)}\n`);
  } else {
    printHumanResult(manifest);
  }
  process.exit(manifest.ready ? 0 : 1);
} catch (error) {
  const packageJson = readPackageJson();
  const manifest = {
    ready: false,
    checked: check,
    productName: packageJson.productName || "ConfirmStruct Template Studio",
    version: packageJson.version || "0.0.0",
    generatedAt: new Date().toISOString(),
    releaseDir,
    artifacts: [],
    blockers: [`发布清单${check ? "校验" : "生成"}失败：${getErrorMessage(error)}`]
  };
  if (json) {
    process.stdout.write(`${JSON.stringify(manifest, null, 2)}\n`);
  } else {
    printHumanResult(manifest);
  }
  process.exit(1);
}

function parseArgs(values) {
  const parsed = { json: false, check: false, releaseDir: undefined };
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (value === "--json") {
      parsed.json = true;
    } else if (value === "--check") {
      parsed.check = true;
    } else if (value === "--release-dir") {
      parsed.releaseDir = values[index + 1];
      index += 1;
    }
  }
  return parsed;
}

function generateManifest() {
  const blockers = [];
  const artifacts = [];
  if (!fs.existsSync(releaseDir) || !fs.statSync(releaseDir).isDirectory()) {
    blockers.push(`未找到 release 目录：${releaseDir}。请先运行 pnpm dist:mac 或 pnpm dist:win。`);
  } else {
    artifacts.push(...readCurrentArtifacts());
    if (artifacts.length === 0) {
      blockers.push("未找到可发布安装包。请先运行 pnpm dist:mac 或 pnpm dist:win。");
    }
  }

  return buildManifest({
    checked: false,
    artifacts,
    blockers
  });
}

function checkManifest() {
  const blockers = [];
  const artifacts = [];

  if (!fs.existsSync(releaseDir) || !fs.statSync(releaseDir).isDirectory()) {
    blockers.push(`未找到 release 目录：${releaseDir}。请先运行 pnpm dist:mac 或 pnpm dist:win。`);
    return buildManifest({ checked: true, artifacts, blockers });
  }
  if (!fs.existsSync(manifestPath)) {
    blockers.push(`未找到 release-manifest.json：${manifestPath}。请先运行 pnpm release:manifest。`);
    return buildManifest({ checked: true, artifacts, blockers });
  }

  const savedManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const savedArtifacts = Array.isArray(savedManifest.artifacts) ? savedManifest.artifacts : [];
  if (savedArtifacts.length === 0) {
    blockers.push("release-manifest.json 未记录任何可发布安装包。请重新运行 pnpm release:manifest。");
  }

  for (const expected of savedArtifacts) {
    const fileName = typeof expected.fileName === "string" ? expected.fileName : "";
    const filePath = path.join(releaseDir, fileName);
    if (!fileName || !isPathInside(releaseDir, filePath) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      blockers.push(`产物缺失：${fileName || "(未命名)"}`);
      continue;
    }

    const current = readArtifact(fileName);
    artifacts.push(current);
    if (expected.sizeBytes !== current.sizeBytes) {
      blockers.push(`文件大小不匹配：${fileName}，manifest=${expected.sizeBytes}，当前=${current.sizeBytes}`);
    }
    if (expected.sha256 !== current.sha256) {
      blockers.push(`SHA-256 不匹配：${fileName}，manifest=${expected.sha256}，当前=${current.sha256}`);
    }
  }

  return buildManifest({ checked: true, artifacts, blockers });
}

function buildManifest({ checked, artifacts, blockers }) {
  const packageJson = readPackageJson();
  return {
    ready: blockers.length === 0,
    checked,
    productName: packageJson.productName || "ConfirmStruct Template Studio",
    version: packageJson.version || "0.0.0",
    generatedAt: new Date().toISOString(),
    releaseDir,
    artifacts,
    blockers
  };
}

function readCurrentArtifacts() {
  return fs.readdirSync(releaseDir)
    .sort((left, right) => left.localeCompare(right))
    .map((fileName) => path.join(releaseDir, fileName))
    .filter(isDistributableArtifact)
    .map((filePath) => readArtifact(path.basename(filePath)));
}

function readArtifact(fileName) {
  const filePath = path.join(releaseDir, fileName);
  const stats = fs.statSync(filePath);
  return {
    fileName,
    sizeBytes: stats.size,
    sha256: sha256File(filePath)
  };
}

function isDistributableArtifact(filePath) {
  if (!fs.statSync(filePath).isFile()) return false;
  return distributableExtensions.has(path.extname(filePath).toLowerCase());
}

function isPathInside(parentDir, childPath) {
  const relativePath = path.relative(parentDir, childPath);
  return relativePath === "" || (!relativePath.startsWith("..") && !path.isAbsolute(relativePath));
}

function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

function readPackageJson() {
  return JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
}

function printHumanResult(manifest) {
  console.log("ConfirmStruct Template Studio release artifact manifest");
  for (const artifact of manifest.artifacts) {
    console.log(`OK  ${artifact.fileName}  ${artifact.sizeBytes} bytes  sha256=${artifact.sha256}`);
  }
  for (const blocker of manifest.blockers) {
    console.log(`FAIL ${blocker}`);
  }
  if (manifest.ready) {
    console.log(manifest.checked ? `Release manifest verified: ${manifestPath}` : `Release manifest written: ${manifestPath}`);
  }
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
