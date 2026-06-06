import { _electron as electron } from "playwright-core";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { verifyTemplateStudioShell } from "./lib/electron-smoke-check.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const executablePath = path.join(root, "release/win-unpacked/ConfirmStruct Template Studio.exe");

if (process.platform !== "win32") {
  console.log("Packaged Windows smoke test skipped: current platform is not Windows.");
  process.exit(0);
}
if (!fs.existsSync(executablePath)) {
  throw new Error(`Missing packaged app executable: ${executablePath}`);
}

const userDataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "confirmstruct-packaged-win-smoke-"));
const app = await electron.launch({
  executablePath,
  args: [`--user-data-dir=${userDataDir}`],
  env: {
    ...process.env,
    ELECTRON_DISABLE_SECURITY_WARNINGS: "true"
  },
  timeout: 20000
});

try {
  await verifyTemplateStudioShell(app, root, "packaged-win-smoke-failure.png");
  console.log("Packaged Windows smoke test passed: release/win-unpacked/ConfirmStruct Template Studio.exe is ready.");
} finally {
  await app.close();
  await fs.promises.rm(userDataDir, { recursive: true, force: true });
}
