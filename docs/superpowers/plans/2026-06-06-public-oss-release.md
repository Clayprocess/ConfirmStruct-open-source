# Public OSS Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce a sanitized public open-source edition of ConfirmStruct and prepare Codex for Open Source application materials.

**Architecture:** Build a separate repository directory instead of changing the private project. Copy only source, templates, public docs, and synthetic-test-friendly assets; exclude real samples, regression outputs, private release packages, and production integration details. Make the extension default to a localhost demo target so production systems must opt in through downstream configuration.

**Tech Stack:** JavaScript, browser APIs, Chrome MV3 extension, PDF.js, SheetJS, Electron/Vite/TypeScript for Template Studio.

---

### Task 1: Public Repository Shell

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `LICENSE`
- Create: `OPEN_SOURCE_SCOPE.md`

- [x] **Step 1: Create a separate directory outside the private git root**

Run: `mkdir -p <public-repo-dir>`

Expected: directory exists and is not nested inside the private repository git root.

- [x] **Step 2: Copy whitelisted source trees**

Run source-tree copies for `开发源码/`, `插件源码/confirmstruct-extension/`, `辅助脚本/lib/`, `辅助脚本/打包/`, `模板/`, and `工具/confirmstruct-template-studio` source-only files.

Expected: public directory contains source code but not `测试示例/`, `回归记录/`, `发布/历史版本/`, `营销素材/`, `node_modules/`, `dist/`, `release/`, or local outputs.

- [x] **Step 3: Add public metadata**

Create root `package.json`, `.gitignore`, MIT `LICENSE`, and `OPEN_SOURCE_SCOPE.md`.

Expected: repository has build scripts and explicit excluded-data policy.

### Task 2: Extension Sanitization

**Files:**
- Modify: `插件源码/confirmstruct-extension/manifest.json`
- Modify: `插件源码/confirmstruct-extension/background.js`
- Modify: `插件源码/confirmstruct-extension/content.js`
- Modify: `插件源码/confirmstruct-extension/page-pdf-preview-capture.js`
- Modify: `插件源码/confirmstruct-extension/README.md`

- [x] **Step 1: Replace production host with localhost demo host**

Use `http://localhost:4173/*` and `/demo/operationpanelBank`.

Expected: no production hostname remains.

- [x] **Step 2: Generalize user-facing extension copy**

Replace company-system language with target-page/demo-page language.

Expected: README and UI strings do not imply a private system dependency.

### Task 3: Public Documentation and Application Draft

**Files:**
- Modify: `README.md`
- Create: `CONTRIBUTING.md`
- Create: `SECURITY.md`
- Create: `docs/codex-for-oss-application.md`

- [ ] **Step 1: Rewrite README for public users**

Include project purpose, feature map, setup commands, privacy posture, and excluded private assets.

Expected: README is useful without private samples or internal release docs.

- [ ] **Step 2: Draft application text**

Prepare concise fields for repository qualification and API-credit usage.

Expected: maintainer can paste or adapt text into OpenAI application form.

### Task 4: Verification

**Files:**
- Create: `scripts/public-scan.mjs`

- [ ] **Step 1: Add public scan script**

The script fails on private directories, production hostnames, local absolute paths, likely credentials, or sensitive sample-name fragments.

Expected: `npm run scan:public` exits 0 only when the public tree passes the policy.

- [ ] **Step 2: Rebuild generated artifacts**

Run: `npm run build`

Expected: `ConfirmStruct.html` and extension core rebuild successfully from public sources.

- [ ] **Step 3: Initialize git repository**

Run: `git init`, `git add .`, and inspect `git status --short`.

Expected: only sanitized public files are staged. Do not push or make repository public until the maintainer confirms.
