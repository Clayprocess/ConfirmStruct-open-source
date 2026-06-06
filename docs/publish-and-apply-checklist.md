# Publish and Apply Checklist

This checklist is for the maintainer before making the sanitized public edition visible on GitHub and applying to Codex for Open Source.

## Current Local State

- Local repository path: the sanitized public repository root on the maintainer machine
- Current branch: `main`
- Planned public GitHub repository: `https://github.com/Clayprocess/ConfirmStruct-open-source`
- The private repository `https://github.com/Clayprocess/ConfirmStruct` should remain private unless the maintainer explicitly decides otherwise.

## Pre-Publish Checks

Run from the public repository root:

```bash
npm run scan:public
npm run build
git status --short
```

Expected:

- `scan:public` prints `Public scan passed.`
- `build` regenerates `ConfirmStruct.html` and extension core without errors.
- `git status --short` is empty after build.

## Publish Commands

Only run these after the maintainer confirms the repository should become public.

```bash
gh repo create Clayprocess/ConfirmStruct-open-source \
  --public \
  --source=. \
  --remote=origin \
  --description "Browser-only bank confirmation PDF parser, Excel exporter, and extension workflow prototype." \
  --push
```

After publishing:

```bash
gh repo view Clayprocess/ConfirmStruct-open-source --json nameWithOwner,visibility,isPrivate,url,description
```

Expected:

- `visibility` is `PUBLIC`
- `isPrivate` is `false`
- `url` is `https://github.com/Clayprocess/ConfirmStruct-open-source`

## Application Form

Official form:

```text
https://openai.com/form/codex-for-oss/
```

Draft responses are in:

```text
docs/codex-for-oss-application.md
```

Fields that require the maintainer directly:

- First name
- Last name
- Email associated with the ChatGPT account
- GitHub username
- OpenAI Organization ID
- Optional checkboxes for Codex Security or API credits

Recommended repository field after publication:

```text
https://github.com/Clayprocess/ConfirmStruct-open-source
```

## Final Verification After Application

Capture or save:

- Public GitHub repository URL
- OpenAI application submitted state or confirmation email when received
- Any follow-up request from OpenAI
