import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const buildDir = path.join(root, "build");
const iconSetDir = path.join(buildDir, "icon.iconset");
const sourceSvg = path.join(buildDir, "icon.svg");
const magick = findExecutable(["magick", "convert"]);

if (!magick) {
  throw new Error("ImageMagick is required to generate app icons.");
}

fs.rmSync(iconSetDir, { recursive: true, force: true });
fs.mkdirSync(iconSetDir, { recursive: true });

run(magick, [sourceSvg, "-resize", "1024x1024", path.join(buildDir, "icon.png")]);

const iconSetSizes = [
  [16, "icon_16x16.png"],
  [32, "icon_16x16@2x.png"],
  [32, "icon_32x32.png"],
  [64, "icon_32x32@2x.png"],
  [128, "icon_128x128.png"],
  [256, "icon_128x128@2x.png"],
  [256, "icon_256x256.png"],
  [512, "icon_256x256@2x.png"],
  [512, "icon_512x512.png"],
  [1024, "icon_512x512@2x.png"]
];

for (const [size, fileName] of iconSetSizes) {
  run(magick, [sourceSvg, "-resize", `${size}x${size}`, path.join(iconSetDir, fileName)]);
}

run("iconutil", ["-c", "icns", iconSetDir, "-o", path.join(buildDir, "icon.icns")]);

const icoSizes = [16, 24, 32, 48, 64, 128, 256];
const icoPngs = icoSizes.map((size) => {
  const target = path.join(buildDir, `icon-${size}.png`);
  run(magick, [sourceSvg, "-resize", `${size}x${size}`, target]);
  return target;
});
run(magick, [...icoPngs, path.join(buildDir, "icon.ico")]);

for (const png of icoPngs) {
  fs.rmSync(png, { force: true });
}
fs.rmSync(iconSetDir, { recursive: true, force: true });

function findExecutable(candidates) {
  for (const candidate of candidates) {
    const result = spawnSync("which", [candidate], { encoding: "utf8" });
    if (result.status === 0) return result.stdout.trim();
  }
  return null;
}

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed`);
  }
}
