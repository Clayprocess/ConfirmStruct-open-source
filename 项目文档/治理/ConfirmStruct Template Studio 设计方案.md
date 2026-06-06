# ConfirmStruct Template Studio 设计方案

最后更新：2026-05-31

## 1. 定位

ConfirmStruct Template Studio 是独立于现有人工版 HTML 和浏览器插件的新工具，用于处理未适配银行和版式稳定的文本型 PDF。它的目标不是把 ConfirmStruct 变成万能自动解析器，而是提供一个可直接投入生产的函证标准化桌面工具：用户可以针对当前单份 PDF 一次性手工整理，直接导出 ConfirmStruct 标准段落 Excel；也可以在需要复用时主动另存为 Profile。

本工具借鉴 DataSnipper 的 Form Extraction 和 Table Snip 思路：在 PDF 上直接框选区域、调整行列并生成结构化结果；但 MVP 不包含 Document Matching、OCR、批量处理、单元格级直接编辑、导出处理留痕、求和计算、Validation Snip 或 Exception Snip。

## 2. 产品边界

- 交付形态：macOS / Windows 双端 Electron 桌面应用。
- 项目位置：当前仓库内独立子项目 `工具/confirmstruct-template-studio/`。
- 输出口径：继续沿用 ConfirmStruct 16 个银行函证标准段落。
- Run 定位：默认处理当前单份 PDF 的一次性生产整理，不强制保存模板。
- Profile 定位：用户主动保存的可复用模板，不等同于当前 Run，也不等同于正式银行 `规则包.js`。
- 现有 ConfirmStruct 边界：不修改 `ConfirmStruct.html`、插件 Core、插件上传适配和 formal 银行规则。

## 3. MVP 工作流

1. 点击“新建整理”开始一个干净 Run，清空上一份 PDF、段落配置、预览和导出总览。
2. 打开单份文本型 PDF。
3. 进入当前 Run，填写银行名称和整理名称。
4. 如需要复用既有模板，可手动套用 `.confirmstruct-profile.json`；否则直接一次性整理。
5. 在 16 个标准段落中选择要启用的段落。
6. 在 PDF 页面上拖拽框选当前段落区域，框选后可移动和缩放区域。
7. 选择抽取方式：固定坐标列、手动表格区域、真实表格线或整段文本导出。
8. 按标准列等分生成列规则，必要时在 PDF 覆盖层上拖动列线调整列宽，并在右侧新增 / 删除源列、维护列名映射。
9. 源表列数不必等于 ConfirmStruct 标准输出列数；不需要导出的辅助源列可标记为“不导出”，用于保留真实 PDF 边界但不进入 Excel。
10. 自动识别区域内真实水平表格线作为行边界；用户可点击“识别行线”写入当前 Run，也可直接拖动行线进行人工确认。
11. 按当前 PDF 调整表头行数，支持无表头、单行表头和多行表头场景。
12. 刷新预览，检查当前 Run 对 PDF 的解析结果。
13. 查看导出总览：16 个段落显示未配置、缺少区域、列映射异常、无结果、空值隐藏或将导出。
14. 若存在已启用但缺少区域、表格段落缺少有效列映射等阻断项，确认导出禁用，用户必须先处理。
15. 点击确认导出，只为有非空结果的段落生成多个 Excel 文件；文件名包含段落号、标准段落名、PDF 名称、银行名称和 `ConfirmStruct` 标识。
16. 如当前整理值得复用，用户可主动另存为 `.confirmstruct-profile.json`。

## 4. Run 与 Profile 合同

当前 Run 复用 Profile 的字段结构作为可变配置副本，但默认不落盘为模板。只有用户主动“另存为模板”时，才导出 `.confirmstruct-profile.json`。关键字段如下：

```json
{
  "profileId": "string",
  "profileName": "string",
  "bankName": "string",
  "version": 1,
  "detectors": {
    "firstPageKeywords": ["string"],
    "requiredKeywords": ["string"]
  },
  "pageFilters": {
    "headerCutoffYPt": 0,
    "footerCutoffYPt": 0,
    "endMarkers": ["string"]
  },
  "sections": [
    {
      "sectionId": "s1",
      "enabled": true,
      "titleAnchors": ["string"],
      "extractionMode": "grid-lines | manual-region-table | coordinate-columns | text-block",
      "region": {
        "page": 1,
        "x": 0,
        "y": 0,
        "width": 0,
        "height": 0
      },
      "columnRules": {
        "columns": [
          {
            "sourceName": "string",
            "targetName": "string",
            "xStart": 0,
            "xEnd": 0
          }
        ]
      },
      "rowRules": {
        "headerRows": 1,
        "mergeContinuationRows": false,
        "rowBoundaries": [0, 0],
        "rowBoundarySource": "grid-lines | manual | text-rows"
      },
      "emptyRules": {
        "hideWhenContainsOnly": ["无", "无此事项信息"]
      },
      "outputColumns": ["string"],
      "sampleEvidence": []
    }
  ]
}
```

`columnRules.columns` 描述源 PDF 的列边界，不要求与 `outputColumns` 一一对应；`targetName` 为空字符串时表示该源列只参与边界整理，不写入导出结果。

第一版主入口是可视化编辑和生产导出，JSON 只作为模板复用和高级排错格式。

## 5. 技术结构

- Electron 主进程负责窗口、模板文件保存 / 打开和 Excel 多文件落盘。
- Renderer 使用 Vite + TypeScript，负责 PDF 预览、当前 Run、区域框选、图形化列线 / 行线调整、列映射编辑、预览和导出总览。
- `src/shared/` 保存可测试的核心合同：16 段标准定义、Profile schema、PDF 表格线提取、行列几何、Profile 解释器、生产导出总览和 Excel 导出。
- PDF 读取使用 `pdfjs-dist`，Excel 导出使用 `xlsx`。
- 生产打包使用 `electron-builder`；`pack:dir` 用于本机目录包验收，`dist:mac` 生成 macOS `dmg` / `zip`，`dist:win` 生成 Windows x64 `nsis` / `zip`。
- 当前版本对文本型 PDF 通过 PDF.js operator list 提取可见水平 / 垂直线段，水平线用于自动行边界，列边界仍以可视化列线和列映射为主。

## 6. 验收标准

- Profile schema 能拒绝非法 sectionId 和非法 extractionMode。
- Profile schema 能拒绝缺少 detectors、pageFilters、region、columnRules、rowRules、emptyRules、outputColumns 或 sampleEvidence 等必要字段的坏模板。
- 套用坏模板时必须保留当前整理状态，并在状态栏给出可读错误，而不是进入半加载状态或空白崩溃。
- 默认 Profile 必须包含完整 16 个标准段落。
- 当前 Run 默认可直接生产导出，不要求先保存 Profile。
- 新建整理必须清空当前 PDF、段落配置、预览和导出总览，防止不同 PDF 之间误复用一次性规则。
- 导入 PDF 后必须检测文字层；无可读取文字层时提示仅支持文本型 PDF，不进入 OCR 或扫描件处理假象。
- PDF 文件损坏或读取失败时必须清空当前加载状态，并显示可读失败原因。
- 坐标列抽取能把 PDF 文字层按列映射到标准段落表头。
- `s14` 等说明类段落能整段文本导出到 `内容` 列。
- Excel 导出能为非空段落生成可打开的 `.xlsx` payload。
- Excel 文件名必须可直接用于生产识别，包含段落号和标准段落名，并清理文件系统非法字符。
- Excel 落盘必须避免覆盖同目录已有同名文件；发生重名时自动追加编号，并在状态栏提示。
- Excel 落盘失败必须返回结构化错误并在状态栏提示，不能以未捕获异常造成界面无响应。
- 导出总览能显示 16 个段落状态，且只把非空结果段落标记为将导出。
- 导出总览必须阻断明显不完整的生产配置：已启用但缺少区域、表格段落缺少有效列映射或列范围无效。
- 表格手动调整以图形化列线为主入口，不要求用户直接编辑 `xStart` / `xEnd` 数字。
- 表格源列数量必须可通过 UI 新增 / 删除，并允许源列数量不同于标准输出列数量。
- `targetName` 为空表示该源列不导出；表格段落至少需要一个源列映射到有效标准输出列。
- 表格行边界能从真实水平表格线自动识别，并允许用户拖动行线后用于当前 Run；只有主动另存时才进入 Profile。
- 表头行数必须可在当前 Run 中手动调整，并能即时影响预览和导出结果。
- 区域和列线调整支持撤销 / 重做，并能提示当前整理是否存在未保存更改。
- 行线调整支持撤销 / 重做，并能与区域移动、缩放保持同步。
- 子项目必须具备 macOS / Windows 生产打包脚本和稳定应用标识，打包产物输出到独立 `release/` 目录。
- 新子项目构建和测试不改动现有人工版 HTML、插件 Core 或 formal 银行规则。

## 7. 后续升级

- 接入更完整的真实表格线矩阵抽取和跨页表格续接。
- 增加多样本复用评分和差异提示。
- 增加 Profile 到正式银行规则包草稿的导出器。
- 增加代码签名、公证和正式发布包校验流程。
- 增加 Profile 模板库版本管理。
