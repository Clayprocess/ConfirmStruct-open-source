import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = parseArgs(process.argv.slice(2));
const mode = args.local ? "local" : "strict";
const steps = args.commands.length > 0 ? args.commands.map((command, index) => ({
  name: `custom-${index + 1}`,
  command
})) : getDefaultSteps(mode);

const result = {
  ready: true,
  mode,
  dryRun: args.dryRun,
  failedStep: null,
  steps: steps.map((step) => ({
    ...step,
    status: args.dryRun ? "dry-run" : "pending",
    exitCode: null
  }))
};

if (!args.dryRun) {
  for (let index = 0; index < result.steps.length; index += 1) {
    const step = result.steps[index];
    printHuman(`RUN ${step.name}: ${step.command}`);
    const commandResult = spawnSync(step.command, {
      cwd: root,
      encoding: "utf8",
      shell: true,
      stdio: args.json ? "pipe" : "inherit"
    });
    step.exitCode = commandResult.status ?? 1;
    step.status = step.exitCode === 0 ? "passed" : "failed";
    if (step.status === "failed") {
      result.ready = false;
      result.failedStep = step.name;
      markRemainingSkipped(index + 1);
      writeResultAndExit(step.exitCode || 1);
    }
  }
}

writeResultAndExit(0);

function parseArgs(values) {
  const parsed = {
    dryRun: false,
    json: false,
    local: false,
    commands: []
  };
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (value === "--dry-run") {
      parsed.dryRun = true;
    } else if (value === "--json") {
      parsed.json = true;
    } else if (value === "--local") {
      parsed.local = true;
    } else if (value === "--command") {
      parsed.commands.push(values[index + 1] || "");
      index += 1;
    }
  }
  return parsed;
}

function getDefaultSteps(currentMode) {
  if (currentMode === "local") {
    return [
      { name: "release:check:local", command: "pnpm release:check:local" },
      { name: "test", command: "pnpm test" },
      { name: "smoke", command: "pnpm smoke" },
      { name: "smoke:packaged", command: "pnpm smoke:packaged" }
    ];
  }
  return [
    { name: "release:check", command: "pnpm release:check" },
    { name: "test", command: "pnpm test" },
    { name: "smoke", command: "pnpm smoke" },
    { name: "smoke:packaged", command: "pnpm smoke:packaged" },
    { name: "release:manifest:check", command: "pnpm release:manifest:check" }
  ];
}

function markRemainingSkipped(startIndex) {
  for (let index = startIndex; index < result.steps.length; index += 1) {
    result.steps[index].status = "skipped";
  }
}

function writeResultAndExit(exitCode) {
  if (args.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    printHumanResult();
  }
  process.exit(exitCode);
}

function printHumanResult() {
  console.log(`ConfirmStruct Template Studio ${mode} release audit`);
  for (const step of result.steps) {
    const exitSuffix = step.exitCode == null ? "" : ` exit=${step.exitCode}`;
    console.log(`${step.status.toUpperCase()} ${step.name}: ${step.command}${exitSuffix}`);
  }
  console.log(result.ready ? "Release audit passed." : `Release audit failed at ${result.failedStep}.`);
}

function printHuman(message) {
  if (!args.json) {
    console.log(message);
  }
}
