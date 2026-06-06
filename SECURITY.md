# Security Policy

Please do not open public issues with private PDFs, account numbers, customer names, credentials, production URLs, screenshots of internal systems, or other confidential data.

To report a security issue, contact the maintainer through GitHub profile contact information or open a minimal public issue that does not include sensitive details.

## Data handling

- The single-file HTML tool parses PDFs locally in the browser.
- The extension parses PDFs locally in the browser extension context.
- The public extension target is a localhost demo target. Production systems should use a downstream fork with explicit host permissions and review.
- The repository intentionally excludes real regression PDFs, production snapshots, private acceptance records, release packages, and internal project dashboards.
