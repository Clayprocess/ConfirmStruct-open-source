import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();

const forbiddenDirectories = [
  "测试示例",
  "回归记录",
  "Codex任务",
  "营销素材",
  "node_modules",
  "dist",
  "release",
  "output",
  "tmp",
  ".playwright-cli"
];

const forbiddenTextPatterns = [
  { name: "private production hostname", pattern: /confirmation\.ey\.com\.cn/i },
  { name: "local absolute path", pattern: /\/Users\/clay\// },
  { name: "OpenAI secret key shape", pattern: /sk-[A-Za-z0-9_-]{20,}/ },
  { name: "private key block", pattern: /BEGIN [A-Z ]*PRIVATE KEY/ },
  { name: "private sample bug filename", pattern: /BUG-(BOC|CMB|CCB|ABC|ICBC|CITIC)-/ }
];

const privateTerms = String(process.env.CONFIRMSTRUCT_PRIVATE_SCAN_TERMS || "")
  .split(",")
  .map((term) => term.trim())
  .filter(Boolean);

for (const term of privateTerms) {
  forbiddenTextPatterns.push({
    name: "private scan term",
    pattern: new RegExp(escapeRegExp(term))
  });
}

const ignoredPathFragments = [
  `${path.sep}.git${path.sep}`,
  `${path.sep}vendor${path.sep}pdfjs${path.sep}`,
  `${path.sep}vendor${path.sep}xlsx${path.sep}`,
  `${path.sep}pnpm-lock.yaml`
];

const textExtensions = new Set([
  ".cjs",
  ".css",
  ".html",
  ".js",
  ".json",
  ".md",
  ".mjs",
  ".svg",
  ".ts",
  ".tsx",
  ".txt",
  ".yaml",
  ".yml"
]);

const failures = [];

for (const directory of forbiddenDirectories) {
  const stat = await fs.stat(path.join(rootDir, directory)).catch(() => null);
  if (stat?.isDirectory()) {
    failures.push(`Forbidden directory is present: ${directory}`);
  }
}

async function walk(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const filePath = path.join(directory, entry.name);
    const relativePath = path.relative(rootDir, filePath);
    if (ignoredPathFragments.some((fragment) => filePath.includes(fragment))) continue;
    if (entry.isDirectory()) {
      if (entry.name === ".git") continue;
      await walk(filePath);
      continue;
    }
    if (!entry.isFile()) continue;
    if (!textExtensions.has(path.extname(entry.name))) continue;
    const stat = await fs.stat(filePath);
    if (stat.size > 2 * 1024 * 1024) continue;
    const content = await fs.readFile(filePath, "utf8");
    for (const rule of forbiddenTextPatterns) {
      if (rule.pattern.test(content)) {
        failures.push(`${rule.name}: ${relativePath}`);
      }
    }
  }
}

await walk(rootDir);

if (failures.length) {
  console.error("Public scan failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("Public scan passed.");
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
