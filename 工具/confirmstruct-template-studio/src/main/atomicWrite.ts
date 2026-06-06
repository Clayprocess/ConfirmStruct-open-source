import fs from "node:fs/promises";
import path from "node:path";

export interface AtomicWriteOptions {
  encoding?: BufferEncoding;
  overwrite?: boolean;
}

export async function writeFileAtomically(
  filePath: string,
  data: string | Uint8Array,
  options?: BufferEncoding | AtomicWriteOptions
): Promise<void> {
  const tempPath = makeTempPath(filePath);
  const writeOptions = normalizeOptions(options);
  try {
    await fs.writeFile(tempPath, data, { encoding: writeOptions.encoding, flag: "wx" });
    if (writeOptions.overwrite === false) {
      await fs.link(tempPath, filePath);
      await removeTempFile(tempPath);
    } else {
      await fs.rename(tempPath, filePath);
    }
  } catch (error) {
    await removeTempFile(tempPath);
    throw error;
  }
}

function normalizeOptions(options?: BufferEncoding | AtomicWriteOptions): AtomicWriteOptions {
  if (!options) return { overwrite: true };
  if (typeof options === "string") return { encoding: options };
  return { overwrite: true, ...options };
}

function makeTempPath(filePath: string): string {
  const directory = path.dirname(filePath);
  const baseName = path.basename(filePath);
  const suffix = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return path.join(directory, `.${baseName}.tmp-${suffix}`);
}

async function removeTempFile(tempPath: string): Promise<void> {
  await fs.rm(tempPath, { force: true });
}
