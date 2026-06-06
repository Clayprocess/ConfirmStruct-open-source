# ConfirmStruct Template Studio

Template Studio 是 ConfirmStruct 的独立子项目，用于把未适配银行或版式稳定的文本型 PDF 直接整理成 ConfirmStruct 16 个标准段落 Excel。它默认处理当前单份 PDF 的生产 Run；用户可以一次性手工整理并导出，也可以主动把当前整理另存为可复用模板。它不改变现有 `ConfirmStruct.html`、浏览器插件、上传适配或正式银行规则。

## 当前 MVP 能力

- macOS / Windows 桌面应用壳：Electron + Vite + TypeScript。
- 导入 PDF，使用 PDF.js 提取文字层并渲染页面。
- 仅支持文本型 PDF；导入无文字层 PDF 时会明确提示不支持 OCR/扫描件。
- PDF 文件损坏、文件头无效或读取失败时会清空当前加载状态并显示失败原因。
- 单个 PDF 导入上限为 100 MB，单个 Profile 导入 / 保存上限为 5 MB；超过上限会在主进程读取或写入前阻断并提示。
- 固定展示 ConfirmStruct 16 个标准段落。
- 支持“新建整理”清空当前 PDF、段落配置、预览和导出总览，避免上一份 PDF 的规则误用于下一份。
- 在 PDF 页面上拖拽框选段落区域，并支持移动、缩放已选区域。
- 为段落选择抽取方式：固定坐标列、手动表格区域、真实表格线、整段文本导出。
- 按标准段落列自动生成等宽列规则，在 PDF 覆盖层拖动列线调整列宽，并允许新增 / 删除源列。
- 源表列数可独立于 ConfirmStruct 标准输出列数；额外源列可标记为“不导出”，只作为 PDF 边界整理辅助。
- 自动识别 PDF 真实垂直表格线作为列边界，生成源列规则后仍可点选、拖动、删除列线。
- 支持“点选列线”，可直接在 PDF 表格区域点击新增源列边界，新增列默认不导出，便于处理多余辅助列或不规则列宽。
- 自动识别 PDF 真实水平表格线作为行边界，并支持在覆盖层拖动行线进行人工确认。
- 当真实水平表格线缺失或不稳定时，可用“点选行线”直接在 PDF 表格区域点选新增行线，也可自动新增 / 删除行线后再拖动确认。
- 可配置表头行数，支持无表头、单行表头和多行表头场景，预览和导出实时跟随。
- 当前 Run 可直接用于生产导出，不强制保存 Profile。
- 右侧导出总览显示 16 个段落状态，只导出有非空结果的段落。
- 导出总览会阻断明显不完整的生产配置，例如已启用但缺少区域、表格段落缺少有效列映射。
- 导出总览会显示非阻断质量提示，例如表格段落仍依赖自动行线或文本行分组、尚未显式确认行线。
- 首页识别关键词和必需关键词会参与导出门禁；配置后若当前 PDF 缺少这些关键词，导出总览会显示阻断原因并禁止确认导出。
- 支持页眉裁剪、页脚裁剪和结束标记过滤；这些过滤会同时作用于预览、关键词识别和最终 Excel 导出，避免重复页眉页脚或签章后说明进入生产结果。
- 支持撤销 / 重做、快捷键和未保存状态提示。
- 可选保存 / 套用 `.confirmstruct-profile.json`，导入时会先校验完整 schema，坏模板不会覆盖当前整理。
- Profile 保存会先写入临时文件再原子替换，写入失败不会覆盖已有模板或留下临时文件。
- 预览当前 Run 对 PDF 的解析结果。
- 按段落导出多个 Excel 文件，文件名包含段落号、标准段落名、PDF 名称、银行名称和 `ConfirmStruct` 标识。
- Excel 一次最多导出 16 个文件；单个 Excel payload 上限为 25 MB，总 payload 上限为 128 MB，超过上限会在写入前阻断。
- Excel 导出会先写入临时文件再落到目标文件名；如果目标文件在写入期间被外部创建，导出会失败并保留对方文件，不会留下半成品临时文件。
- 导出到本地目录时不会覆盖已有同名 Excel，重名文件会自动追加编号。
- 主进程会净化 renderer 传入的 Excel 文件名，移除路径片段并强制写入用户选择的导出目录内。
- 导出落盘失败时返回明确状态提示，不会以未捕获异常中断界面。
- 已配置 Electron 生产打包脚本，支持 macOS / Windows 分发包构建。
- Electron 渲染进程显式启用 `contextIsolation`、禁用 Node 集成、开启 sandbox，并拒绝非预期导航和新窗口。

## 不在 MVP 范围

- OCR。
- Document Matching。
- 求和计算。
- 校验 Snip / Exception Snip。
- 自动进入正式银行规则或 formal 回归。
- 批量 PDF 处理。
- 单元格级直接编辑。
- 导出处理留痕。

## 本地开发

```bash
pnpm install
pnpm test
pnpm build
pnpm dev:electron
```

如果 pnpm 提示忽略了 `electron` 的 build script，首次启动前需要允许或补跑 Electron 下载脚本：

```bash
pnpm approve-builds
# 或在本机开发环境中补跑：
node node_modules/.pnpm/electron@*/node_modules/electron/install.js
```

`pnpm dev:electron` 会同时启动 Vite 和 Electron。若只调前端，可以运行：

```bash
pnpm dev
```

## 生产打包

```bash
pnpm release:check:local
pnpm release:audit:local
pnpm smoke
pnpm smoke:packaged
pnpm dist:mac
pnpm dist:win
pnpm release:manifest
pnpm release:manifest:check
pnpm release:audit
```

- `release:check:local` 检查发布资产和脚本是否齐全；缺少签名/公证凭证时只给出 WARN。
- `release:check` 是严格生产发布门禁；缺少任一签名/公证凭证时会失败，避免把 unsigned 或 ad-hoc 包误当生产发布。
- `release:audit:local` 会按顺序执行本机生产前自检：`release:check:local`、`test`、`smoke`、`smoke:packaged`，用于生成正式安装包前确认基础质量门禁没有漏跑。
- `release:audit` 是严格生产发布验收：`release:check`、`test`、`smoke`、`smoke:packaged`、`release:manifest:check`；它要求签名 / 公证凭证和已生成的安装包清单都就绪。
- 生产发布前必须准备 macOS 签名变量 `CSC_LINK`、`CSC_KEY_PASSWORD`，以及 Windows 签名变量 `WIN_CSC_LINK`、`WIN_CSC_KEY_PASSWORD`。
- macOS 公证支持三种凭据方式，任选一组即可通过严格门禁：`APPLE_ID` + `APPLE_APP_SPECIFIC_PASSWORD` + `APPLE_TEAM_ID`，或 `APPLE_API_KEY` + `APPLE_API_KEY_ID` + `APPLE_API_ISSUER`，或 `APPLE_KEYCHAIN_PROFILE`。
- `smoke` 依次验证真实文本型 PDF 解析导出、生产 Excel 导出、Electron shell / preload bridge，以及 Electron 界面里的真实 PDF 框选导出闭环。
- `smoke:production` 会验证页眉裁剪、页脚裁剪和结束标记不会污染最终 Excel。
- `smoke:production-flow` 会启动 Electron，导入一份缺少水平表格线的真实文本 PDF，切到标准段落、图形化框选表格区域、识别 PDF 真实垂直列线，再在 PDF 区域点选新增 / 删除列线和行线；脚本还会验证必需关键词缺失时禁止确认导出，清空阻断后点击生产导出，并读取生成的 Excel 校验内容；脚本仅在同时设置 `CONFIRMSTRUCT_STUDIO_ALLOW_AUTOMATED_EXPORT=1` 和 `CONFIRMSTRUCT_STUDIO_EXPORT_DIR` 时绕过原生目录弹窗。
- `pack:dir` 生成本机未压缩应用目录，用于快速验收打包内容。
- `pack:all:dir` 会生成本机未压缩应用目录和 Windows x64 unpacked 目录，用于发布前快速验收。
- `smoke:packaged` 会先运行 `pack:all:dir`，再按当前平台检查可验收的打包内容，并调用 macOS / Windows 启动 smoke；不适用的平台脚本会明确跳过。
- `smoke:packaged:win` 用于 Windows 实机验收：在 Windows 上生成 unpacked 应用并启动 `ConfirmStruct Template Studio.exe`，验证桌面壳、preload bridge 和主界面；非 Windows 平台会明确跳过。
- `dist:mac` 生成 macOS `dmg` / `zip` 分发包。
- `dist:win` 生成 Windows x64 `nsis` 安装包和 `zip` 分发包。
- `release:manifest` 会扫描 `release/` 根目录中的安装包，生成 `release-manifest.json`，记录文件大小和 SHA-256，便于发包验收和传输后核对。
- `release:manifest:check` 会复核已有 `release-manifest.json` 中记录的安装包文件大小和 SHA-256；若安装包被替换、损坏或清单缺失会失败。
- 构建产物输出到 `release/`，该目录不纳入版本控制。

## Profile 定位

Profile 是用户主动保存的可复用模板，不是当前 Run 的默认结果，也不是正式银行 `规则包.js`。一次性生产整理不会自动污染模板库；稳定 Profile 后，可以导出为规则包草稿和样本证据，再按 ConfirmStruct 的正式银行接入流程进入回归和人工验收。
