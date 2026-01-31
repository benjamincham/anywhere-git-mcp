/**
 * URL parsing utilities for Git URLs
 */

/**
 * Parse a Git URL into its components
 * Supports HTTPS and SSH URLs for GitHub, GitLab, etc.
 */
export function parseGitUrl(url: string): {
  owner: string;
  repo: string;
  url: string;
  isGitHub: boolean;
  provider: string;
} {
  // HTTPS URL pattern
  const httpsPattern = /^https?:\/\/[^/]+\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/;
  // SSH URL pattern (git@...)
  const sshPattern = /^git@[^:]+:([^/]+)\/([^/]+?)(?:\.git)?\/?$/;

  let owner = "";
  let repo = "";
  let provider = "unknown";

  // Check for HTTPS URLs
  const httpsMatch = url.match(httpsPattern);
  if (httpsMatch) {
    owner = httpsMatch[1];
    repo = httpsMatch[2].replace(".git", "");
    provider = new URL(url).hostname;
  } else {
    // Check for SSH URLs
    const sshMatch = url.match(sshPattern);
    if (sshMatch) {
      owner = sshMatch[1];
      repo = sshMatch[2].replace(".git", "");
      provider = url.split("@")[1].split(":")[0];
    }
  }

  return {
    owner,
    repo,
    url,
    isGitHub: provider.includes("github"),
    provider,
  };
}

/**
 * Validate if a string is a valid Git URL
 */
export function isValidGitUrl(url: string): boolean {
  if (!url || typeof url !== "string") {
    return false;
  }

  // HTTPS pattern
  const httpsPattern = /^https?:\/\/[\w.-]+\/[\w.-]+\/[\w.-]+(?:\.git)?\/?$/;
  // SSH pattern
  const sshPattern = /^git@[\w.-]+:[\w.-]+\/[\w.-]+(?:\.git)?$/;

  return httpsPattern.test(url) || sshPattern.test(url);
}

/**
 * Generate a unique ID for a repository
 */
export function getRepoId(url: string): string {
  const parsed = parseGitUrl(url);
  return `${parsed.provider}/${parsed.owner}/${parsed.repo}`.toLowerCase();
}
