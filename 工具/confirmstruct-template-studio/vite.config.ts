import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import type { Plugin } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const pdfjsStandardFontsSource = path.join(root, "node_modules/pdfjs-dist/standard_fonts");
const pdfjsStandardFontsOutput = path.join(root, "dist/renderer/pdfjs-standard-fonts");

export default defineConfig({
  root: ".",
  base: "./",
  plugins: [pdfjsStandardFontsPlugin()],
  build: {
    outDir: "dist/renderer",
    emptyOutDir: true
  },
  server: {
    host: "127.0.0.1",
    port: 5173
  }
});

function pdfjsStandardFontsPlugin(): Plugin {
  return {
    name: "confirmstruct-pdfjs-standard-fonts",
    configureServer(server) {
      server.middlewares.use("/pdfjs-standard-fonts", (request, response, next) => {
        const requestPath = decodeURIComponent((request.url || "").split("?")[0] || "");
        const fileName = path.basename(requestPath);
        const filePath = path.join(pdfjsStandardFontsSource, fileName);
        if (!fileName || !isPathInside(pdfjsStandardFontsSource, filePath) || !isReadableFile(filePath)) {
          next();
          return;
        }
        response.setHeader("Content-Type", getFontContentType(filePath));
        fs.createReadStream(filePath).pipe(response);
      });
    },
    writeBundle() {
      fs.rmSync(pdfjsStandardFontsOutput, { recursive: true, force: true });
      fs.cpSync(pdfjsStandardFontsSource, pdfjsStandardFontsOutput, { recursive: true });
    }
  };
}

function isReadableFile(filePath: string): boolean {
  return fs.existsSync(filePath) && fs.statSync(filePath).isFile();
}

function isPathInside(parentDir: string, childPath: string): boolean {
  const relativePath = path.relative(parentDir, childPath);
  return relativePath === "" || (!relativePath.startsWith("..") && !path.isAbsolute(relativePath));
}

function getFontContentType(filePath: string): string {
  if (filePath.endsWith(".ttf")) return "font/ttf";
  if (filePath.endsWith(".pfb")) return "application/octet-stream";
  return "text/plain; charset=utf-8";
}
