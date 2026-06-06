import { _electron as electron } from "playwright-core";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { verifyTemplateStudioShell } from "./lib/electron-smoke-check.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const appBundle = path.join(root, "release/mac-arm64/ConfirmStruct Template Studio.app");
const executablePath = path.join(appBundle, "Contents/MacOS/ConfirmStruct Template Studio");

if (process.platform !== "darwin") {
  console.log("Packaged macOS smoke test skipped: current platform is not macOS.");
  process.exit(0);
}
if (!fs.existsSync(executablePath)) {
  throw new Error(`Missing packaged app executable: ${executablePath}`);
}

const userDataDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "confirmstruct-packaged-smoke-"));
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
  await verifyTemplateStudioShell(app, root, "packaged-mac-smoke-failure.png");
  console.log("Packaged macOS smoke test passed: release/mac-arm64/ConfirmStruct Template Studio.app is ready.");
} finally {
  await app.close();
  await fs.promises.rm(userDataDir, { recursive: true, force: true });
}
