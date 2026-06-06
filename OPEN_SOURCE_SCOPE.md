# Open Source Scope

This public edition is a sanitized source release of ConfirmStruct.

## Included

- Browser-only parser source under `开发源码/`.
- Bank-specific parser rule packages for supported confirmation layouts.
- Single-file HTML build script and generated `ConfirmStruct.html`.
- Browser extension source with a localhost demo target.
- Generic Excel templates under `模板/`.
- ConfirmStruct Template Studio source and synthetic tests.
- Public documentation for architecture, contribution, security, and maintenance boundaries.

## Excluded

- Real bank confirmation PDFs.
- Regression snapshots derived from real PDFs.
- Human acceptance records and internal delivery evidence.
- Release ZIPs, tutorial PDFs, marketing videos, screenshots, and local temporary output.
- Production hostnames, routes, credentials, cookies, tokens, and private workflow instructions.

## Maintainer note

The private project has a broader internal regression corpus. The public repository should use synthetic fixtures only. When describing project maturity, say that the private maintainer workflow has 30 formal regression samples, but do not publish the samples or derived snapshots unless they have been explicitly cleared for open publication.
