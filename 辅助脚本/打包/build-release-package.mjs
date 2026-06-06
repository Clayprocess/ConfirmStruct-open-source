import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

const rootDir = process.cwd();
const outputDir = path.join(rootDir, "发布");
const manifestPath = path.join(rootDir, "插件源码/confirmstruct-extension/manifest.json");

async function readReleaseVersion() {
  const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  if (!/^\d+\.\d+\.\d+$/.test(manifest.version || "")) {
    throw new Error(`manifest.json version 非法：${manifest.version || "(empty)"}`);
  }
  return manifest.version;
}

async function assertFile(filePath, label) {
  const stat = await fs.stat(filePath).catch(() => null);
  if (!stat?.isFile()) {
    throw new Error(`${label} 不存在：${path.relative(rootDir, filePath)}`);
  }
}

function zipDirectory(packageDir, packageZipPath) {
  return new Promise((resolve, reject) => {
    const child = spawn("zip", [
      "-qr",
      path.basename(packageZipPath),
      path.basename(packageDir),
      "-x",
      "*.DS_Store",
      "-x",
      "__MACOSX/*"
    ], { cwd: outputDir, stdio: ["ignore", "pipe", "pipe"] });

    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr || `zip 退出码：${code}`));
    });
  });
}

async function main() {
  const version = await readReleaseVersion();
  const versionTag = `v${version}`;
  const packageName = `ConfirmStruct-${versionTag}-交付包`;
  const packageDir = path.join(outputDir, packageName);
  const packageZipPath = path.join(outputDir, `${packageName}.zip`);

  const singleHtmlPath = path.join(rootDir, "ConfirmStruct.html");
  const extensionZipPath = path.join(outputDir, `ConfirmStruct-extension-${versionTag}.zip`);
  const tutorialHtmlPath = path.join(outputDir, `ConfirmStruct-extension-${versionTag}-使用教程.html`);
  const tutorialPdfPath = path.join(outputDir, `ConfirmStruct-extension-${versionTag}-使用教程.pdf`);

  await Promise.all([
    assertFile(singleHtmlPath, "单文件工具"),
    assertFile(extensionZipPath, "插件安装包"),
    assertFile(tutorialHtmlPath, "使用教程 HTML"),
    assertFile(tutorialPdfPath, "使用教程 PDF")
  ]);

  await fs.rm(packageDir, { recursive: true, force: true });
  await fs.rm(packageZipPath, { force: true });
  await fs.mkdir(packageDir, { recursive: true });

  await Promise.all([
    fs.copyFile(singleHtmlPath, path.join(packageDir, "ConfirmStruct.html")),
    fs.copyFile(extensionZipPath, path.join(packageDir, path.basename(extensionZipPath))),
    fs.copyFile(tutorialHtmlPath, path.join(packageDir, path.basename(tutorialHtmlPath))),
    fs.copyFile(tutorialPdfPath, path.join(packageDir, path.basename(tutorialPdfPath)))
  ]);

  const readme = `ConfirmStruct ${versionTag} 交付包

交付内容

1. ConfirmStruct.html
   人工版单文件工具。用 Chrome 或 Edge 打开后，拖入银行电子函证 PDF，识别完成后导出 Excel。
   这个 HTML 已内置 PDF 解析和 Excel 导出依赖，不需要安装软件，也不需要联网加载 CDN。

2. ConfirmStruct-extension-${versionTag}.zip
   浏览器插件安装包。使用前先解压，然后在 Chrome 或 Edge 的“扩展程序”页面打开“开发者模式”，选择“加载已解压的扩展”，选择解压后的插件文件夹。
   浏览器插件安装包。公开版默认只匹配本地示例页 http://localhost:4173/demo/operationpanelBank。
   生产集成前，需要在插件 manifest、background/content 路由和上传映射中配置自己的目标页面。

3. ConfirmStruct-extension-${versionTag}-使用教程.pdf
   插件安装和使用说明。

4. ConfirmStruct-extension-${versionTag}-使用教程.html
   与 PDF 相同内容的网页教程，方便在浏览器里查看。

建议使用方式

- 只需要手动整理 PDF：发送 ConfirmStruct.html 即可。
- 需要在目标业务页面自动获取预览 PDF 并放入上传入口：先完成目标页面适配，再分发整个交付包。

注意事项

- 插件安装包不要直接在扩展页面选择 zip 文件，应先解压 zip。
- 第一次分发给新同事前，建议用一份已知样本 PDF 现场试一次：打开 HTML、拖入 PDF、确认可以导出 Excel。
- 插件不使用 chrome.debugger，不读取浏览器缓存、下载目录、Cookie、Token 或 localStorage，也不会外发 PDF、Excel 或日志。
- 插件依赖目标页面结构和 PDF 预览加载链路。如果目标页面改版，需要重新验收插件。
`;
  await fs.writeFile(path.join(packageDir, "README.txt"), readme, "utf8");

  await zipDirectory(packageDir, packageZipPath);
  const stat = await fs.stat(packageZipPath);
  console.log(`已生成交付包：${path.relative(rootDir, packageZipPath)} (${stat.size} bytes)`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
