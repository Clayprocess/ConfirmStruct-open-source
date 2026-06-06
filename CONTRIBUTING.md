# Contributing

ConfirmStruct is maintained as a conservative parser project. Changes should be small, testable, and tied to a real parsing or workflow need.

## Development workflow

1. Keep parser behavior changes in `开发源码/通用引擎/` or `开发源码/银行规则/<bank>/`.
2. Rebuild generated artifacts after source changes:

```bash
npm run build
```

3. Do not add real bank confirmation PDFs, customer data, account numbers, internal screenshots, or production URLs to this repository.
4. Use synthetic fixtures when adding tests or examples.
5. Keep browser-extension target-system integration behind local configuration or a downstream fork.

## Pull request checklist

- The change is scoped to parser, template, extension, or Template Studio behavior.
- Generated bundles are rebuilt when source changes require them.
- No private samples, snapshots, credentials, production URLs, or local absolute paths are included.
- Documentation explains any new parser rule, including why it belongs in a bank-specific rule package or shared runtime.
