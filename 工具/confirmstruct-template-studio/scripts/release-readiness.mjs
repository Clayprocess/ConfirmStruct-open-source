import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const strict = args.has("--strict");
const json = args.has("--json");

const requiredFiles = [
  "build/icon.icns",
  "build/icon.ico",
  "build/icon.png",
  "scripts/smoke-real-pdf.mjs",
  "scripts/smoke-production-export.mjs",
  "scripts/smoke-electron.mjs",
  "scripts/smoke-electron-production-flow.mjs",
  "scripts/smoke-packaged-mac.mjs",
  "scripts/smoke-packaged-win.mjs",
  "scripts/smoke-packaged-contents.mjs",
  "scripts/release-audit.mjs",
  "scripts/release-manifest.mjs"
];

const macNotarizationCredentialOptions = [
  {
    label: "Apple ID notarization credentials",
    names: ["APPLE_ID", "APPLE_APP_SPECIFIC_PASSWORD", "APPLE_TEAM_ID"]
  },
  {
    label: "Apple API key notarization credentials",
    names: ["APPLE_API_KEY", "APPLE_API_KEY_ID", "APPLE_API_ISSUER"]
  },
  {
    label: "Apple keychain notarization credentials",
    names: ["APPLE_KEYCHAIN_PROFILE"]
  }
];

const signingRequirements = [
  ["CSC_LINK", "CSC_LINK is required for macOS code signing."],
  ["CSC_KEY_PASSWORD", "CSC_KEY_PASSWORD is required for macOS code signing."],
  ["WIN_CSC_LINK", "WIN_CSC_LINK is required for Windows code signing."],
  ["WIN_CSC_KEY_PASSWORD", "WIN_CSC_KEY_PASSWORD is required for Windows code signing."]
];

const blockers = [];
const warnings = [];
const checks = [];

for (const file of requiredFiles) {
  const filePath = path.join(root, file);
  if (fs.existsSync(filePath) && fs.statSync(filePath).size > 0) {
    checks.push(`${file} exists`);
  } else {
    blockers.push(`${file} is missing or empty.`);
  }
}

checkMacNotarizationCredentials();

for (const [name, message] of signingRequirements) {
  if (process.env[name]) {
    checks.push(`${name} is set`);
  } else if (strict) {
    blockers.push(message);
  } else {
    warnings.push(message);
  }
}

const result = {
  ready: blockers.length === 0,
  strict,
  checks,
  warnings,
  blockers
};

if (json) {
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
} else {
  printHumanResult(result);
}

process.exit(result.ready ? 0 : 1);

function printHumanResult(result) {
  const mode = result.strict ? "strict production release" : "local release readiness";
  console.log(`ConfirmStruct Template Studio ${mode} check`);
  for (const check of result.checks) {
    console.log(`OK  ${check}`);
  }
  for (const warning of result.warnings) {
    console.log(`WARN ${warning}`);
  }
  for (const blocker of result.blockers) {
    console.log(`FAIL ${blocker}`);
  }
  console.log(result.ready ? "Release readiness passed." : "Release readiness failed.");
}

function checkMacNotarizationCredentials() {
  const completeOption = macNotarizationCredentialOptions.find((option) => {
    return option.names.every((name) => Boolean(process.env[name]));
  });
  if (completeOption) {
    checks.push(`${completeOption.label} are set`);
    return;
  }

  const startedOptions = macNotarizationCredentialOptions.filter((option) => {
    return option.names.some((name) => Boolean(process.env[name]));
  });
  const messages = startedOptions.length
    ? startedOptions.flatMap((option) => {
      return option.names
        .filter((name) => !process.env[name])
        .map((name) => `${name} is required when using ${option.label}.`);
    })
    : [
      "macOS notarization credentials are required: set APPLE_ID + APPLE_APP_SPECIFIC_PASSWORD + APPLE_TEAM_ID, or APPLE_API_KEY + APPLE_API_KEY_ID + APPLE_API_ISSUER, or APPLE_KEYCHAIN_PROFILE."
    ];

  if (strict) {
    blockers.push(...messages);
  } else {
    warnings.push(...messages);
  }
}
