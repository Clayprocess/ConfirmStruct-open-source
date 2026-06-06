# Codex for Open Source Application Draft

Use this as a draft for the OpenAI Codex for Open Source application form. Review and adjust before submitting.

## Repository URL

`https://github.com/Clayprocess/ConfirmStruct-open-source`

Use the final public repository URL after it is created.

## Maintainer Role

Primary maintainer.

## Why This Repository Qualifies

ConfirmStruct is a browser-only toolkit for parsing electronic bank confirmation PDFs into structured Excel outputs. It handles real-world layout variation through bank-specific parser rules, table-line geometry, section-boundary logic, and regression-driven maintenance. The private maintainer workflow currently tracks 30 formal regression samples, while this public edition publishes sanitized source, templates, and synthetic-test-friendly tooling.

Short form under 500 characters:

```text
ConfirmStruct parses electronic bank confirmation PDFs into structured Excel outputs in the browser. It maintains bank-specific rule packages, table-geometry parsing, a Chrome extension workflow, and Template Studio for unknown layouts. The private maintainer workflow tracks 30 formal regression samples; the public repo ships sanitized source and synthetic-test-friendly tooling.
```

## How API Credits Would Be Used

API credits would support open-source maintenance work: generating synthetic PDF fixtures, reviewing parser-rule changes, summarizing pull requests, producing regression-diff explanations, and maintaining documentation for new bank layouts without exposing private bank/customer data.

Short form under 500 characters:

```text
Use credits for OSS maintenance: generate synthetic fixtures, review parser-rule PRs, summarize regression diffs, improve docs for new bank layouts, and automate maintainer triage. Credits would not process private customer PDFs; public workflows use sanitized or synthetic data only.
```

## Anything Else

The public repository intentionally excludes real bank confirmation PDFs, regression snapshots, acceptance records, production hostnames, credentials, screenshots, and internal delivery artifacts. The maintainer can provide high-level evidence of private regression coverage without publishing confidential samples.

## Pre-Submission Checklist

- GitHub repository is public.
- GitHub profile visibility is public.
- Repository has a license.
- README clearly explains the project and open-source boundary.
- No real PDFs, snapshots, credentials, production URLs, or local absolute paths are present.
- `npm run scan:public` passes.
- `npm run build` passes.
