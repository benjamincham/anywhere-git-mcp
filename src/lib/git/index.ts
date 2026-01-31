/**
 * Git operations using isomorphic-git
 * Runs entirely in the browser with LightningFS
 */

import git from "isomorphic-git";
import type { LightningFS } from "@isomorphic-git/lightning-fs";
import type { HTTPClient } from "isomorphic-git";

// Type for the file system - uses LightningFS promises
export type GitFileSystem = {
  promises: {
    readFile: (path: string, encoding?: string) => Promise<string | Uint8Array>;
    writeFile: (path: string, data: string | Uint8Array) => Promise<void>;
    mkdir: (path: string, options?: { recursive?: boolean }) => Promise<void>;
    rmdir: (path: string) => Promise<void>;
    unlink: (path: string) => Promise<void>;
    readdir: (path: string) => Promise<string[]>;
    stat: (path: string) => Promise<{ type: "file" | "dir"; mtime: Date }>;
  };
};

export interface CloneOptions {
  url: string;
  dir: string;
  onProgress?: (progress: CloneProgress) => void;
  singleBranch?: boolean;
  depth?: number;
}

export interface CloneProgress {
  phase: "cloning" | "indexing" | "resolving" | "done";
  loaded: number;
  total: number;
  message?: string;
}

export interface ReadFileOptions {
  dir: string;
  oid: string;
  filepath: string;
}

export interface LogOptions {
  dir: string;
  depth?: number;
  oid?: string;
}

export interface CommitInfo {
  oid: string;
  message: string;
  author: {
    name: string;
    email: string;
    timestamp: number;
  };
  parent: string[];
}

/**
 * Clone a repository using isomorphic-git
 */
export async function cloneRepository(
  fs: GitFileSystem,
  http: HTTPClient,
  options: CloneOptions,
): Promise<void> {
  const { url, dir, onProgress, singleBranch = true, depth = 10 } = options;

  // Progress callback wrapper
  const progressCallback = (event: {
    phase: string;
    loaded: number;
    total: number;
  }) => {
    if (onProgress) {
      onProgress({
        phase: event.phase as CloneProgress["phase"],
        loaded: event.loaded,
        total: event.total,
      });
    }
  };

  await git.clone({
    fs,
    http,
    dir,
    url,
    singleBranch,
    depth,
    onProgress: progressCallback,
  });
}

/**
 * Read a file from the repository at a specific commit
 */
export async function readFile(
  fs: GitFileSystem,
  options: ReadFileOptions,
): Promise<string> {
  const { dir, oid, filepath } = options;

  const { blob } = await git.readBlob({
    fs,
    dir,
    oid,
    filepath,
  });

  // Convert Uint8Array to string
  const decoder = new TextDecoder("utf-8");
  return decoder.decode(blob);
}

/**
 * Read a file from the current HEAD
 */
export async function readFileHead(
  fs: GitFileSystem,
  dir: string,
  filepath: string,
): Promise<string> {
  const { blob } = await git.readBlob({
    fs,
    dir,
    oid: "HEAD",
    filepath,
  });

  const decoder = new TextDecoder("utf-8");
  return decoder.decode(blob);
}

/**
 * Get commit history
 */
export async function getCommitHistory(
  fs: GitFileSystem,
  options: LogOptions,
): Promise<CommitInfo[]> {
  const { dir, depth = 50, oid } = options;

  const commits = await git.log({
    fs,
    dir,
    depth,
    oid,
  });

  return commits.map((c) => ({
    oid: c.oid,
    message: c.commit.message,
    author: {
      name: c.commit.author.name,
      email: c.commit.author.email,
      timestamp: c.commit.author.timestamp,
    },
    parent: c.commit.parent,
  }));
}

/**
 * List all files in the repository
 */
export async function listFiles(
  fs: GitFileSystem,
  dir: string,
): Promise<string[]> {
  return git.listFiles({
    fs,
    dir,
  });
}

/**
 * Initialize a new repository
 */
export async function initRepository(
  fs: GitFileSystem,
  dir: string,
): Promise<void> {
  await git.init({
    fs,
    dir,
  });
}

/**
 * Get the current HEAD commit OID
 */
export async function getHeadOid(
  fs: GitFileSystem,
  dir: string,
): Promise<string> {
  return git.resolveRef({
    fs,
    dir,
    ref: "HEAD",
  });
}

/**
 * Read directory contents at a specific commit
 */
export async function readDirectory(
  fs: GitFileSystem,
  dir: string,
  commitOid: string,
  subdir: string = "",
): Promise<string[]> {
  const fullPath = subdir ? `${dir}/${subdir}` : dir;
  const files = await listFiles(fs, fullPath);

  // Filter to only files in the subdir
  if (subdir) {
    return files.filter((f) => f.startsWith(subdir + "/"));
  }

  return files;
}
