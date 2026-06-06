import fs from "node:fs/promises";
import path from "node:path";

export const CONFIRMSTRUCT_SCRIPT_RELATIVE_PATHS = Object.freeze([
  "开发源码/通用引擎/template-header-standardizer.js",
  "开发源码/通用引擎/runtime.js",
  "开发源码/银行规则/中国建设银行/规则包.js",
  "开发源码/银行规则/中国银行/规则包.js",
  "开发源码/银行规则/招商银行/规则包.js",
  "开发源码/银行规则/中国工商银行/规则包.js",
  "开发源码/银行规则/中国农业银行/规则包.js",
  "开发源码/银行规则/中信银行/规则包.js",
  "开发源码/银行规则/交通银行/规则包.js",
  "开发源码/银行规则/兴业银行/规则包.js",
  "开发源码/通用引擎/app-init.js"
]);

export function resolveConfirmStructScriptPaths(rootDir) {
  return CONFIRMSTRUCT_SCRIPT_RELATIVE_PATHS.map((relativePath) => path.join(rootDir, relativePath));
}

export async function readConfirmStructScriptBundle(rootDir) {
  const scriptPaths = resolveConfirmStructScriptPaths(rootDir);
  const scriptContents = await Promise.all(scriptPaths.map((filePath) => fs.readFile(filePath, "utf8")));
  return scriptContents
    .map((content, index) => {
      const rel = path.relative(rootDir, scriptPaths[index]);
      return `// ===== ${rel} =====\n${content.trim()}\n`;
    })
    .join("\n");
}
