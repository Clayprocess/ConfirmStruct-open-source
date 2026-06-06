import fs from "node:fs/promises";
import path from "node:path";
import { readConfirmStructScriptBundle } from "../lib/confirmstruct-sources.mjs";

const rootDir = process.cwd();
const outputDir = path.join(rootDir, "插件源码/confirmstruct-extension/core");
const outputPath = path.join(outputDir, "confirmstruct-core-bundle.js");

const bundle = await readConfirmStructScriptBundle(rootDir);

await fs.mkdir(outputDir, { recursive: true });
await fs.writeFile(outputPath, bundle, "utf8");

console.log(`已生成 ${path.relative(rootDir, outputPath)}`);
