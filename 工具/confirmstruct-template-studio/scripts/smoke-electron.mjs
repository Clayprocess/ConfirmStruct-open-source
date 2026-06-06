import { _electron as electron } from "playwright-core";
import electronPath from "electron";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { verifyTemplateStudioShell } from "./lib/electron-smoke-check.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const requiredBuildFiles = [
  "dist/main/main.js",
  "dist/renderer/index.html"
];

for (const file of requiredBuildFiles) {
  if (!fs.existsSync(path.join(root, file))) {
    throw new Error(`Missing ${file}. Run pnpm build before smoke testing.`);
  }
}

const app = await electron.launch({
  executablePath: electronPath,
  args: [root],
  cwd: root,
  env: {
    ...process.env,
    ELECTRON_DISABLE_SECURITY_WARNINGS: "true"
  },
  timeout: 20000
});

try {
  await verifyTemplateStudioShell(app, root, "electron-smoke-failure.png");
  console.log("Electron smoke test passed: ConfirmStruct Template Studio shell is ready.");
} finally {
  await app.close();
}
