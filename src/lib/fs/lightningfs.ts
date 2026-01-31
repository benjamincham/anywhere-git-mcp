/**
 * LightningFS wrapper for browser-based file system operations
 */

import FS from "@isomorphic-git/lightning-fs";

export type {
  FileSystemDirectoryHandle,
  FileSystemFileHandle,
} from "@isomorphic-git/lightning-fs";

export interface LightningFSOptions {
  /** File system name (default: 'git-doc-browser') */
  name?: string;
  /** Store backend (default: 'idb-keyval') */
  store?: string;
}

export interface FSStats {
  type: "file" | "dir";
  size: number;
  mtime: Date;
  ctime: Date;
}

/**
 * Create a LightningFS instance
 */
export function createLightningFS(options: LightningFSOptions = {}): FS {
  const { name = "git-doc-browser", store = "idb-keyval" } = options;

  return new FS(name, store);
}

/**
 * Get the promises API from LightningFS
 */
export function getPfs(fs: FS) {
  return fs.promises;
}

/**
 * Read a file as text
 */
export async function readFileText(
  pfs: ReturnType<typeof FS.prototype.promises>,
  path: string,
): Promise<string> {
  const content = await pfs.readFile(path, "utf8");
  return content as string;
}

/**
 * Read a file as Uint8Array (binary)
 */
export async function readFileBinary(
  pfs: ReturnType<typeof FS.prototype.promises>,
  path: string,
): Promise<Uint8Array> {
  const content = await pfs.readFile(path);
  return content as Uint8Array;
}

/**
 * Write a file from text
 */
export async function writeFileText(
  pfs: ReturnType<typeof FS.prototype.promises>,
  path: string,
  content: string,
): Promise<void> {
  await pfs.writeFile(path, content);
}

/**
 * Write a file from Uint8Array (binary)
 */
export async function writeFileBinary(
  pfs: ReturnType<typeof FS.prototype.promises>,
  path: string,
  content: Uint8Array,
): Promise<void> {
  await pfs.writeFile(path, content);
}

/**
 * Create a directory recursively
 */
export async function mkdir(
  pfs: ReturnType<typeof FS.prototype.promises>,
  path: string,
): Promise<void> {
  await pfs.mkdir(path, { recursive: true });
}

/**
 * Remove a directory recursively
 */
export async function rmdir(
  pfs: ReturnType<typeof FS.prototype.promises>,
  path: string,
): Promise<void> {
  await pfs.rmdir(path);
}

/**
 * Delete a file
 */
export async function unlink(
  pfs: ReturnType<typeof FS.prototype.promises>,
  path: string,
): Promise<void> {
  await pfs.unlink(path);
}

/**
 * Read directory contents
 */
export async function readdir(
  pfs: ReturnType<typeof FS.prototype.promises>,
  path: string,
): Promise<string[]> {
  return pfs.readdir(path);
}

/**
 * Get file/directory stats
 */
export async function stat(
  pfs: ReturnType<typeof FS.prototype.promises>,
  path: string,
): Promise<FSStats> {
  const stats = await pfs.stat(path);
  return {
    type: stats.type as "file" | "dir",
    size: 0, // LightningFS doesn't provide size in stats
    mtime: stats.mtime,
    ctime: stats.mtime,
  };
}

/**
 * Check if a path exists
 */
export async function exists(
  pfs: ReturnType<typeof FS.prototype.promises>,
  path: string,
): Promise<boolean> {
  try {
    await pfs.stat(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Read entire directory tree recursively
 */
export async function readDirRecursive(
  pfs: ReturnType<typeof FS.prototype.promises>,
  dir: string,
  basePath: string = "",
): Promise<Array<{ path: string; type: "file" | "dir" }>> {
  const items: Array<{ path: string; type: "file" | "dir" }> = [];
  const entries = await pfs.readdir(dir);

  for (const entry of entries) {
    const fullPath = basePath ? `${basePath}/${entry}` : entry;
    const itemPath = `${dir}/${entry}`;

    try {
      const stats = await pfs.stat(itemPath);

      if (stats.type === "dir") {
        items.push({ path: fullPath, type: "dir" });
        const subItems = await readDirRecursive(pfs, itemPath, fullPath);
        items.push(...subItems);
      } else {
        items.push({ path: fullPath, type: "file" });
      }
    } catch {
      // Skip files that can't be stat'd
    }
  }

  return items;
}

/**
 * Remove entire directory tree recursively
 */
export async function removeDirRecursive(
  pfs: ReturnType<typeof FS.prototype.promises>,
  dir: string,
): Promise<void> {
  const entries = await pfs.readdir(dir);

  for (const entry of entries) {
    const itemPath = `${dir}/${entry}`;

    try {
      const stats = await pfs.stat(itemPath);

      if (stats.type === "dir") {
        await removeDirRecursive(pfs, itemPath);
      } else {
        await pfs.unlink(itemPath);
      }
    } catch {
      // Skip files that can't be accessed
    }
  }

  await pfs.rmdir(dir);
}

// Export types
export type FS = InstanceType<typeof FS>;
