# ConfirmStruct browser extension

This extension demonstrates the browser-only ConfirmStruct workflow: capture a PDF already loaded by the current page, parse it with the bundled ConfirmStruct Core, generate Excel payloads, and place those files into page-local upload inputs.

The public repository ships with a localhost demo target only. Production or enterprise integrations should fork the adapter and set their own `host_permissions`, content-script matches, page path, and upload mapping.

## 安装方式

1. 运行 `node 辅助脚本/打包/build-extension-core.mjs`，生成插件内置 Core。
2. Chrome/Edge 打开扩展管理页，启用开发者模式。
3. 选择“加载已解压的扩展程序”，目录选择 `插件源码/confirmstruct-extension`。
4. 如需分发压缩包，运行 `node 辅助脚本/打包/build-extension-zip.mjs`，产物按 `manifest.json` 版本命名，例如 `发布/ConfirmStruct-extension-v0.4.9.zip`。

## 使用流程

1. 打开本地示例页 `http://localhost:4173/demo/operationpanelBank`。
2. 页面 PDF 预览自动加载时，插件面板会等待并捕获本页当前预览 PDF。
3. 用户不需要点击下载按钮；如 15 秒内未捕获，可按面板提示重新捕获、使用下载按钮 Blob 捕获兜底，或手动选择 PDF。
4. 插件捕获 PDF 并通过 `%PDF-` 文件头校验后，在面板中展示银行识别、段落命中和“将导入”清单。
5. 确认无误后点击导入按钮。
6. 插件只把 Excel 文件放入上传入口，不会自动点击校验、保存或最终提交。
7. 用户需要人工复核，然后手动完成后续业务动作。

## 安全说明

ConfirmStruct 插件只在 manifest 中配置的目标页面运行。公开版默认只匹配 `http://localhost:4173/demo/operationpanelBank`。

插件不使用 chrome.debugger，不监听浏览器全局网络响应，不读取浏览器缓存，不访问本地下载目录，不读取 Cookie、Token、localStorage，也不会向外部服务器发送 PDF、Excel、页面内容或日志。

PDF 获取方式为复用当前页面已经加载的 PDF 预览链路。插件只捕获当前页面本次用于预览的 PDF 数据，并通过 `%PDF-` 文件头校验后交给本地解析流程。

插件不会扩大用户权限，不会枚举其他文件，不会批量下载，不会绕过目标系统鉴权。后续校验、保存、最终提交仍由人工完成。

## 已知限制

- PDF 预览捕获依赖目标页面加载当前 PDF；如果页面预览未加载，可先重新捕获或刷新页面。
- 目标页面必须存在 16 个 `input[type=file]` 上传入口；数量不等于 16 时插件会停止导入。
- 上传位置按固定 `sectionId -> inputIndex` 映射执行，页面结构变化后需要先更新 `shared/company-upload-mapping.js`。
- 插件不依赖本地服务、后端文件或外部 CDN；所有解析和 Excel 生成都在浏览器本地完成。

## 维护边界

- 新银行适配优先修改共享 Core 的银行规则包。
- 目标页面上传入口顺序变化优先修改 `shared/company-upload-mapping.js`；上传 DOM 行为变化再修改 `company-upload-adapter.js`。
- content 面板只负责展示和调用，不承载银行解析逻辑。
