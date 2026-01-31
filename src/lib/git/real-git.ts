/**
 * Real Git Operations using isomorphic-git
 *
 * This module provides actual git functionality that works in the browser.
 * Uses isomorphic-git for git operations and LightningFS for file storage.
 */

import git from "isomorphic-git";
import FS from "@isomorphic-git/lightning-fs";

// Initialize LightningFS file system
const fs = new FS("git-browser");
let fsReady = false;

/**
 * Initialize the file system (must be called before other operations)
 */
export async function initGitFs(): Promise<void> {
  if (!fsReady) {
    await new Promise<void>((resolve) => {
      fs.ready.then(() => {
        fsReady = true;
        resolve();
      });
    });
  }
}

/**
 * Clone a repository to the browser's file system
 */
export async function cloneRepo(options: {
  url: string;
  dir: string;
  branch?: string;
  depth?: number;
  onProgress?: (event: ProgressEvent) => void;
}): Promise<{
  success: boolean;
  path: string;
  commitSha?: string;
  error?: string;
}> {
  await initGitFs();

  const { url, dir, branch = "main", depth = 100, onProgress } = options;

  try {
    await git.clone({
      fs,
      dir: `/${dir}`,
      url,
      ref: branch,
      singleBranch: true,
      depth,
      onProgress: onProgress ? (event) => onProgress(event) : undefined,
    });

    // Get the current commit SHA
    const sha = await git.resolveRef({
      fs,
      dir: `/${dir}`,
      ref: "HEAD",
    });

    return {
      success: true,
      path: `/${dir}`,
      commitSha: sha,
    };
  } catch (error) {
    return {
      success: false,
      path: "",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Read a file from a cloned repository
 */
export async function readFile(
  repoDir: string,
  filePath: string,
): Promise<{
  success: boolean;
  content?: string;
  error?: string;
}> {
  await initGitFs();

  try {
    const content = await git.readBlob({
      fs,
      dir: repoDir,
      oid: "", // Will be resolved
      filepath: filePath,
    });

    const text = new TextDecoder().decode(content.blob);

    return {
      success: true,
      content: text,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * List files in a repository directory
 */
export async function listFiles(
  repoDir: string,
  dirPath: string = "",
): Promise<{
  success: boolean;
  files?: Array<{ name: string; path: string; type: "file" | "directory" }>;
  error?: string;
}> {
  await initGitFs();

  try {
    const entries = await git.readTree({
      fs,
      dir: repoDir,
      filepath: dirPath,
    });

    const files = entries.map((entry: any) => ({
      name: entry.filename,
      path: dirPath ? `${dirPath}/${entry.filename}` : entry.filename,
      type: entry.type === "tree" ? "directory" : "file",
    }));

    return {
      success: true,
      files,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Get commit log from a repository
 */
export async function getCommitLog(
  repoDir: string,
  limit: number = 10,
): Promise<{
  success: boolean;
  commits?: Array<{
    sha: string;
    message: string;
    author: string;
    date: string;
  }>;
  error?: string;
}> {
  await initGitFs();

  try {
    const commits: Array<{
      sha: string;
      message: string;
      author: string;
      date: string;
    }> = [];

    for await (const commit of git.log({
      fs,
      dir: repoDir,
      depth,
      ref: "HEAD",
    })) {
      commits.push({
        sha: commit.oid,
        message: commit.commit.message,
        author: commit.commit.author.name,
        date: new Date(commit.commit.author.timestamp * 1000).toISOString(),
      });

      if (commits.length >= limit) break;
    }

    return {
      success: true,
      commits,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Get repository information
 */
export async function getRepoInfo(repoDir: string): Promise<{
  success: boolean;
  info?: {
    branch: string;
    remote: string;
    headCommit: string;
  };
  error?: string;
}> {
  await initGitFs();

  try {
    const currentBranch = await git.currentBranch({
      fs,
      dir: repoDir,
    });

    const headCommit = await git.resolveRef({
      fs,
      dir: repoDir,
      ref: "HEAD",
    });

    return {
      success: true,
      info: {
        branch: currentBranch?.[0] || "main",
        remote: "origin",
        headCommit,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Check if a directory is a valid git repository
 */
export async function isGitRepository(dir: string): Promise<boolean> {
  await initGitFs();

  try {
    await git.getConfig({
      fs,
      dir,
      path: "core.repositoryformatversion",
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Fetch updates from remote
 */
export async function fetchRepo(
  repoDir: string,
  url: string,
  onProgress?: (event: ProgressEvent) => void,
): Promise<{ success: boolean; error?: string }> {
  await initGitFs();

  try {
    await git.fetch({
      fs,
      dir: repoDir,
      url,
      onProgress: onProgress ? (event) => onProgress(event) : undefined,
    });

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Get the content of a specific commit
 */
export async function getCommitContent(
  repoDir: string,
  sha: string,
  filePath: string,
): Promise<{
  success: boolean;
  content?: string;
  error?: string;
}> {
  await initGitFs();

  try {
    const blob = await git.readBlob({
      fs,
      dir: repoDir,
      oid: sha,
      filepath: filePath,
    });

    const content = new TextDecoder().decode(blob.blob);

    return {
      success: true,
      content,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

// Type for progress events
interface ProgressEvent {
  phase: string;
  loaded: number;
  total: number;
}
