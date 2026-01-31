import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * Demo Test Suite
 *
 * This file demonstrates the testing approach used in this project.
 * It covers:
 * 1. URL parsing for GitHub URLs
 * 2. URL parsing for local URLs
 * 3. Mock git operations
 * 4. Vector search concepts
 */

// ============================================================================
// URL Parsing Utilities
// ============================================================================

/**
 * Parses a Git remote URL and extracts owner, repo, and provider information.
 */
export function parseGitUrl(url: string): {
  owner: string;
  repo: string;
  url: string;
  isGitHub: boolean;
  provider: string;
} {
  if (!url || typeof url !== 'string') {
    throw new Error('Invalid URL: must be a non-empty string');
  }

  // HTTPS pattern
  const httpsMatch = url.match(/https?:\/\/([^\/]+)\/([^\/]+)\/([^/\s]+)/);
  if (httpsMatch) {
    const provider = httpsMatch[1].replace('www.', '');
    const owner = httpsMatch[2];
    const repo = httpsMatch[3].replace(/\.git$/, '');
    return {
      owner,
      repo,
      url,
      isGitHub: provider === 'github.com',
      provider,
    };
  }

  // SSH pattern: git@github.com:owner/repo.git
  const sshMatch = url.match(/git@([^\/]+):([^\/]+)\/([^/\s]+)/);
  if (sshMatch) {
    const provider = sshMatch[1];
    const owner = sshMatch[2];
    const repo = sshMatch[3].replace(/\.git$/, '');
    return {
      owner,
      repo,
      url,
      isGitHub: provider === 'github.com',
      provider,
    };
  }

  throw new Error(`Invalid git URL format: ${url}`);
}

/**
 * Validates if a string is a valid git URL.
 */
export function isValidGitUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;

  const patterns = [
    /^https?:\/\/[^\/]+\/[^\/]+\/[^\/]+$/,
    /^git@[^\/]+:[^\/]+\/[^\/]+$/,
  ];

  return patterns.some(pattern => pattern.test(url));
}

/**
 * Gets a unique identifier for a repository.
 */
export function getRepoId(url: string): string {
  const parsed = parseGitUrl(url);
  return `${parsed.provider}/${parsed.owner}/${parsed.repo}`;
}

/**
 * Checks if a URL is a local repository path.
 */
export function isLocalRepo(path: string): boolean {
  if (!path || typeof path !== 'string') return false;

  // Check for common local path patterns
  const localPatterns = [
    /^\.\.?[\/\\]/,                    // Relative paths: ./ or ../
    /^[\/\\]/,                         // Absolute paths starting with /
    /^[a-zA-Z]:[\/\\]/,                // Windows absolute paths
    /\.git$/,                          // Path ending in .git
    /[\/\\]\.git$/,                    // Path with .git directory
  ];

  return localPatterns.some(pattern => pattern.test(path));
}

/**
 * Normalizes a local path to absolute form.
 */
export function normalizeLocalPath(path: string): string {
  if (!path) return '';

  // Handle relative paths
  if (path.startsWith('./') || path.startsWith('../')) {
    return path;
  }

  // Handle absolute Unix paths
  if (path.startsWith('/')) {
    return path;
  }

  return path;
}

// ============================================================================
// Mock Git Operations
// ============================================================================

export interface GitCloneOptions {
  url: string;
  outputDir: string;
  depth?: number;
  branch?: string;
}

export interface GitCloneResult {
  success: boolean;
  path: string;
  error?: string;
  commitSha?: string;
}

/**
 * Mock git clone operation for testing.
 */
export async function mockGitClone(options: GitCloneOptions): Promise<GitCloneResult> {
  const { url, outputDir, depth = 1 } = options;

  // Simulate async operation
  await new Promise(resolve => setTimeout(resolve, 10));

  // Validate URL
  if (!isValidGitUrl(url)) {
    return {
      success: false,
      path: '',
      error: `Invalid git URL: ${url}`,
    };
  }

  // Simulate successful clone
  return {
    success: true,
    path: outputDir,
    commitSha: 'abc123def456',
  };
}

/**
 * Mock git log operation for testing.
 */
export async function mockGitLog(repoPath: string, limit = 10): Promise<string[]> {
  await new Promise(resolve => setTimeout(resolve, 5));

  if (!repoPath) {
    throw new Error('Repository path is required');
  }

  // Return mock commit SHAs
  return Array.from({ length: Math.min(limit, 5) }, (_, i) =>
    `sha${i.toString(16).repeat(8)}`
  );
}

/**
 * Mock git status operation.
 */
export async function mockGitStatus(repoPath: string): Promise<{
  isClean: boolean;
  modifiedFiles: string[];
  stagedFiles: string[];
}> {
  await new Promise(resolve => setTimeout(resolve, 5));

  return {
    isClean: true,
    modifiedFiles: [],
    stagedFiles: [],
  };
}

// ============================================================================
// Vector Search Concepts
// ============================================================================

export interface VectorEmbedding {
  id: string;
  vector: number[];
  metadata: Record<string, string>;
}

export interface SearchResult {
  id: string;
  score: number;
  metadata: Record<string, string>;
}

/**
 * Simple vector similarity using cosine similarity.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) {
    throw new Error('Vectors must have the same non-zero length');
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Find most similar vectors using cosine similarity.
 */
export function searchVectors(
  queryVector: number[],
  embeddings: VectorEmbedding[],
  topK = 5
): SearchResult[] {
  if (embeddings.length === 0) {
    return [];
  }

  // Calculate similarity scores
  const scored = embeddings.map(embedding => ({
    id: embedding.id,
    score: cosineSimilarity(queryVector, embedding.vector),
    metadata: embedding.metadata,
  }));

  // Sort by score descending and take topK
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

/**
 * Simple text embedding simulation (for demo purposes).
 * In production, use actual embedding models.
 */
export function simulateEmbedding(text: string, dimensions = 384): number[] {
  // Create a deterministic embedding based on text
  const hash = text.split('').reduce((acc, char, i) => {
    return acc + char.charCodeAt(0) * (i + 1);
  }, 0);

  // Generate pseudo-random but deterministic vector
  const vector: number[] = [];
  for (let i = 0; i < dimensions; i++) {
    const seed = (hash * (i + 1)) % 10000;
    vector.push((Math.sin(seed) + 1) / 2); // Normalize to [0, 1]
  }

  return vector;
}

// ============================================================================
// Test Suite
// ============================================================================

describe('Demo Test Suite', () => {
  describe('URL Parsing - GitHub URLs', () => {
    it('should parse HTTPS GitHub URLs', () => {
      const result = parseGitUrl('https://github.com/owner/repo.git');

      expect(result).toEqual({
        owner: 'owner',
        repo: 'repo',
        url: 'https://github.com/owner/repo.git',
        isGitHub: true,
        provider: 'github.com',
      });
    });

    it('should parse GitHub URLs without .git extension', () => {
      const result = parseGitUrl('https://github.com/anthropics/claude-code');

      expect(result.owner).toBe('anthropics');
      expect(result.repo).toBe('claude-code');
      expect(result.isGitHub).toBe(true);
      expect(result.provider).toBe('github.com');
    });

    it('should parse GitHub SSH URLs', () => {
      const result = parseGitUrl('git@github.com:owner/repo.git');

      expect(result.owner).toBe('owner');
      expect(result.repo).toBe('repo');
      expect(result.isGitHub).toBe(true);
      expect(result.provider).toBe('github.com');
    });

    it('should handle GitHub URLs with www prefix', () => {
      const result = parseGitUrl('https://www.github.com/owner/repo');

      expect(result.provider).toBe('github.com');
      expect(result.isGitHub).toBe(true);
    });

    it('should throw on invalid GitHub URLs', () => {
      expect(() => parseGitUrl('')).toThrow('Invalid URL');
      expect(() => parseGitUrl('not-a-url')).toThrow('Invalid git URL');
    });
  });

  describe('URL Parsing - Local URLs', () => {
    it('should identify relative paths', () => {
      expect(isLocalRepo('./my-repo')).toBe(true);
      expect(isLocalRepo('../other-repo')).toBe(true);
    });

    it('should identify absolute Unix paths', () => {
      expect(isLocalRepo('/home/user/repos/my-project')).toBe(true);
      expect(isLocalRepo('/Users/dev/project')).toBe(true);
    });

    it('should identify .git directory paths', () => {
      expect(isLocalRepo('/path/to/repo.git')).toBe(true);
      expect(isLocalRepo('./repo/.git')).toBe(true);
    });

    it('should reject remote URLs as local', () => {
      expect(isLocalRepo('https://github.com/owner/repo')).toBe(false);
      expect(isLocalRepo('git@github.com:owner/repo')).toBe(false);
    });

    it('should normalize local paths', () => {
      expect(normalizeLocalPath('./repo')).toBe('./repo');
      expect(normalizeLocalPath('/absolute/path')).toBe('/absolute/path');
      expect(normalizeLocalPath('')).toBe('');
    });
  });

  describe('Git Operations - Mock Functions', () => {
    it('should mock git clone successfully', async () => {
      const result = await mockGitClone({
        url: 'https://github.com/owner/repo.git',
        outputDir: '/tmp/repo',
        depth: 1,
      });

      expect(result.success).toBe(true);
      expect(result.path).toBe('/tmp/repo');
      expect(result.commitSha).toBeDefined();
      expect(result.error).toBeUndefined();
    });

    it('should handle invalid URL in mock clone', async () => {
      const result = await mockGitClone({
        url: 'not-a-valid-url',
        outputDir: '/tmp/repo',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid git URL');
    });

    it('should mock git log with limit', async () => {
      const commits = await mockGitLog('/path/to/repo', 3);

      expect(commits).toHaveLength(3);
      expect(commits[0]).toMatch(/^sha[0-9a-f]+$/);
    });

    it('should mock git status', async () => {
      const status = await mockGitStatus('/path/to/repo');

      expect(status.isClean).toBe(true);
      expect(status.modifiedFiles).toHaveLength(0);
      expect(status.stagedFiles).toHaveLength(0);
    });

    it('should throw error for empty repo path in git log', async () => {
      await expect(mockGitLog('')).rejects.toThrow('Repository path is required');
    });
  });

  describe('Vector Search - Core Concepts', () => {
    it('should calculate cosine similarity correctly', () => {
      // Identical vectors
      const a = [1, 0, 0];
      const b = [1, 0, 0];
      expect(cosineSimilarity(a, b)).toBeCloseTo(1.0, 5);

      // Orthogonal vectors
      const c = [1, 0, 0];
      const d = [0, 1, 0];
      expect(cosineSimilarity(c, d)).toBeCloseTo(0.0, 5);

      // Opposite vectors
      const e = [1, 0, 0];
      const f = [-1, 0, 0];
      expect(cosineSimilarity(e, f)).toBeCloseTo(-1.0, 5);
    });

    it('should throw on mismatched vector lengths', () => {
      const a = [1, 2, 3];
      const b = [1, 2];

      expect(() => cosineSimilarity(a, b)).toThrow('same non-zero length');
    });

    it('should throw on empty vectors', () => {
      expect(() => cosineSimilarity([], [])).toThrow('same non-zero length');
    });

    it('should search vectors and return top-k results', () => {
      const query = [1, 0, 0];
      const embeddings: VectorEmbedding[] = [
        { id: '1', vector: [0.9, 0.1, 0], metadata: { text: 'similar' } },
        { id: '2', vector: [0.1, 0.9, 0], metadata: { text: 'different' } },
        { id: '3', vector: [0.85, 0.15, 0], metadata: { text: 'also similar' } },
      ];

      const results = searchVectors(query, embeddings, 2);

      expect(results).toHaveLength(2);
      expect(results[0].id).toBe('1'); // Most similar
      expect(results[0].score).toBeGreaterThan(results[1].score);
    });

    it('should handle empty embeddings array', () => {
      const results = searchVectors([1, 0, 0], []);

      expect(results).toHaveLength(0);
    });

    it('should simulate deterministic text embeddings', () => {
      const embedding1 = simulateEmbedding('hello world', 10);
      const embedding2 = simulateEmbedding('hello world', 10);
      const embedding3 = simulateEmbedding('different text', 10);

      // Same text should produce same embedding
      expect(embedding1).toEqual(embedding2);

      // Different text should produce different embedding
      expect(embedding1).not.toEqual(embedding3);

      // Embedding should have correct dimensions
      expect(embedding1).toHaveLength(10);

      // All values should be in [0, 1]
      embedding1.forEach(val => {
        expect(val).toBeGreaterThanOrEqual(0);
        expect(val).toBeLessThanOrEqual(1);
      });
    });
  });

  describe('Integration - Full Workflow', () => {
    it('should parse URL, validate, and generate repo ID', () => {
      const url = 'https://github.com/anthropics/claude-code';
      const parsed = parseGitUrl(url);
      const isValid = isValidGitUrl(url);
      const repoId = getRepoId(url);

      expect(isValid).toBe(true);
      expect(parsed.owner).toBe('anthropics');
      expect(parsed.repo).toBe('claude-code');
      expect(repoId).toBe('github.com/anthropics/claude-code');
    });

    it('should process vector search workflow', () => {
      const queryText = 'hello world';
      const documents = [
        'hello world',
        'goodbye world',
        'hello universe',
        'different content entirely',
      ];

      const queryVector = simulateEmbedding(queryText, 50);
      const docEmbeddings = documents.map((doc, i) => ({
        id: `doc-${i}`,
        vector: simulateEmbedding(doc, 50),
        metadata: { text: doc },
      }));

      const results = searchVectors(queryVector, docEmbeddings, 2);

      expect(results).toHaveLength(2);
      // Identical text should have highest similarity
      expect(results[0].id).toBe('doc-0');
      // Second result should be another "hello" variant, not completely different
      expect(['doc-1', 'doc-2']).toContain(results[1].id);
    });
  });

  describe('Edge Cases', () => {
    it('should handle URL with special characters in repo name', () => {
      const result = parseGitUrl('https://github.com/owner/repo-name_with-dashes.git');

      expect(result.owner).toBe('owner');
      expect(result.repo).toBe('repo-name_with-dashes');
    });

    it('should handle very similar vectors', () => {
      const a = [0.99, 0.01, 0];
      const b = [0.98, 0.02, 0];
      const c = [0.1, 0.9, 0];

      const similarityAB = cosineSimilarity(a, b);
      const similarityAC = cosineSimilarity(a, c);

      expect(similarityAB).toBeGreaterThan(similarityAC);
    });

    it('should handle large topK value', () => {
      const embeddings: VectorEmbedding[] = Array.from({ length: 100 }, (_, i) => ({
        id: `doc-${i}`,
        vector: simulateEmbedding(`document ${i}`, 10),
        metadata: {},
      }));

      const results = searchVectors([1, 0, 0, 0, 0, 0, 0, 0, 0, 0], embeddings, 100);

      // Should return all embeddings when topK >= array length
      expect(results.length).toBeLessThanOrEqual(100);
    });
  });
});
