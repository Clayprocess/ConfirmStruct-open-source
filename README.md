# ConfirmStruct

ConfirmStruct is a browser-only toolkit for parsing electronic bank confirmation PDFs into structured sections and Excel workbooks.

The project includes:

- a single-file HTML parser that runs locally in Chrome or Edge;
- a Chrome MV3 extension prototype for capturing a PDF already loaded by a page and placing generated Excel files into upload inputs;
- bank-specific rule packages for common confirmation layouts;
- generic Excel output templates;
- ConfirmStruct Template Studio, an Electron/Vite tool for visually designing templates for unknown bank layouts.

This public edition is sanitized for open source. It does not include real bank confirmation PDFs, regression snapshots derived from real PDFs, production hostnames, internal acceptance records, release ZIPs, tutorial PDFs, or marketing assets.

## Why This Exists

Electronic bank confirmation PDFs often look similar to humans but differ materially in table lines, section boundaries, column mapping, cross-page continuation, and empty-section semantics. ConfirmStruct treats those differences as parser rules rather than one-off keyword patches.

The private maintainer workflow currently uses a formal regression corpus of 30 cleared internal samples. Those samples are not published here. Public tests and examples should use synthetic fixtures only.

## Repository Layout

```text
开发源码/                         Source for the browser-only parser
  通用引擎/                       Shared runtime and section parsing engine
  银行规则/                       Bank-specific rule packages
  页面层/                         HTML shell source
  样式/                           UI styles
插件源码/confirmstruct-extension/  Chrome MV3 extension source
辅助脚本/                         Build scripts
模板/                             Generic Excel templates
工具/confirmstruct-template-studio/ Template Studio source
docs/                             Public release and application notes
```

## Quick Start

Build the single-file parser and extension core:

```bash
npm run build
```

Build only the HTML file:

```bash
npm run build:html
```

Build only the extension core bundle:

```bash
npm run build:extension-core
```

Run the public-safety scan:

```bash
npm run scan:public
```

Open the generated `ConfirmStruct.html` in Chrome or Edge and choose a PDF manually. Keep any real customer, account, or bank-confirmation data outside the public repository.

## Browser Extension

The public extension defaults to a localhost demo target:

```text
http://localhost:4173/demo/operationpanelBank
```

For a real deployment, fork or configure the extension deliberately:

- update `manifest.json` host permissions and content-script matches;
- update `background.js`, `content.js`, and `page-pdf-preview-capture.js` target paths;
- review `shared/company-upload-mapping.js` for upload-input order;
- run a real-page security and workflow review before use.

The extension does not use `chrome.debugger`, does not read cookies, tokens, local storage, browser cache, or the downloads directory, and does not send PDFs or Excel files to external services.

## Template Studio

Template Studio lives in `工具/confirmstruct-template-studio/`.

```bash
cd 工具/confirmstruct-template-studio
pnpm install
pnpm test
pnpm build
```

The included tests use synthetic data. Do not add real PDFs or customer records.

## Open Source Boundary

See [OPEN_SOURCE_SCOPE.md](OPEN_SOURCE_SCOPE.md) for the exact public/private boundary.

Important exclusions:

- real PDF samples;
- regression snapshots and acceptance records;
- internal project dashboards and delivery records;
- release archives and generated tutorial PDFs;
- private production routes, hostnames, credentials, screenshots, and logs.

## License

MIT. See [LICENSE](LICENSE).
