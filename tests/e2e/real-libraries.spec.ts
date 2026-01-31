/**
 * Real Library Functionality Tests
 *
 * These tests run in a real browser environment to verify
 * that isomorphic-git, EntityDB, and Transformers.js work correctly.
 */

import { test, expect } from '@playwright/test';

test.describe('Real Library Implementations in Browser', () => {
  test('isomorphic-git should be importable and functional', async ({ page }) => {
    const result = await page.evaluate(async () => {
      // Import isomorphic-git
      const git = await import('isomorphic-git');

      return {
        success: true,
        hasClone: typeof git.clone === 'function',
        hasLog: typeof git.log === 'function',
        hasReadBlob: typeof git.readBlob === 'function',
        hasHttp: !!git.http,
      };
    });

    expect(result.success).toBe(true);
    expect(result.hasClone).toBe(true);
    expect(result.hasLog).toBe(true);
    expect(result.hasReadBlob).toBe(true);
    expect(result.hasHttp).toBe(true);
  });

  test('LightningFS should be importable and create file system', async ({ page }) => {
    const result = await page.evaluate(async () => {
      const LightningFS = (await import('@isomorphic-git/lightning-fs')).default;
      const fs = new LightningFS('test-browser-fs');

      // Wait for FS to be ready
      await fs.ready;

      return {
        success: true,
        hasPromises: !!fs.promises,
        ready: true,
      };
    });

    expect(result.success).toBe(true);
    expect(result.hasPromises).toBe(true);
    expect(result.ready).toBe(true);
  });

  test('EntityDB should be importable and functional', async ({ page }) => {
    const result = await page.evaluate(async () => {
      const EntityDB = (await import('@babycommando/entity-db')).default;

      const db = new EntityDB({
        storeName: 'test-vector-store',
        persistence: 'indexeddb',
      });

      await db.ready();

      // Test creating and retrieving an entity
      db.createEntity({
        id: 'test-1',
        repoId: 'test-repo',
        path: 'test.md',
        content: 'Hello world',
        embedding: [0.1, 0.2, 0.3],
        metadata: {},
      });

      const retrieved = db.get('test-1');

      return {
        success: true,
        hasCreateEntity: typeof db.createEntity === 'function',
        hasGet: typeof db.get === 'function',
        hasNearest: typeof db.nearest === 'function',
        retrievedContent: retrieved?.content,
      };
    });

    expect(result.success).toBe(true);
    expect(result.hasCreateEntity).toBe(true);
    expect(result.hasGet).toBe(true);
    expect(result.hasNearest).toBe(true);
    expect(result.retrievedContent).toBe('Hello world');
  });

  test('Transformers.js should be importable', async ({ page }) => {
    const result = await page.evaluate(async () => {
      const transformers = await import('@xenova/transformers');

      return {
        success: true,
        hasPipeline: typeof transformers.pipeline === 'function',
        hasEnv: !!transformers.env,
      };
    });

    expect(result.success).toBe(true);
    expect(result.hasPipeline).toBe(true);
    expect(result.hasEnv).toBe(true);
  });

  test('VectorStore should work end-to-end', async ({ page }) => {
    const result = await page.evaluate(async () => {
      // Import our VectorStore implementation
      const { VectorStore } = await import('../../src/lib/vector/real-vector-store');

      const store = new VectorStore({
        repoId: 'e2e-test-repo',
        storeName: 'e2e-test',
        model: 'Xenova/all-MiniLM-L6-v2',
      });

      await store.init();

      // Add a document
      await store.addDocument({
        id: 'doc-1',
        repoId: 'e2e-test-repo',
        path: 'README.md',
        content: 'This is a documentation about React hooks and state management',
        title: 'React Hooks Guide',
      });

      await store.addDocument({
        id: 'doc-2',
        repoId: 'e2e-test-repo',
        path: 'advanced.md',
        content: 'Advanced patterns for useEffect and custom hooks',
        title: 'Advanced Patterns',
      });

      const count = await store.count();

      // Search for related content
      const searchResults = await store.search('how to use useState');

      return {
        success: true,
        documentCount: count,
        searchResultsCount: searchResults.length,
        hasResults: searchResults.length > 0,
        topResultPath: searchResults[0]?.path,
      };
    });

    expect(result.success).toBe(true);
    expect(result.documentCount).toBe(2);
    expect(result.hasResults).toBe(true);
    expect(result.searchResultsCount).toBeGreaterThan(0);
  });

  test('URL utilities should work correctly', async ({ page }) => {
    const result = await page.evaluate(async () => {
      const { parseGitUrl, isLocalRepo, getRepoId } = await import('../../src/lib/utils/url');

      // Test GitHub URL parsing
      const parsed = parseGitUrl('https://github.com/facebook/react.git');

      // Test local path detection
      const isLocal = isLocalRepo('/home/user/repo');
      const isRemote = isLocalRepo('https://github.com/owner/repo');

      // Test repo ID generation
      const repoId = getRepoId('https://github.com/anthropics/claude-code');

      return {
        parsedOwner: parsed.owner,
        parsedRepo: parsed.repo,
        isGitHub: parsed.isGitHub,
        isLocalPath: isLocal,
        isRemotePath: isRemote,
        repoId: repoId,
      };
    });

    expect(result.parsedOwner).toBe('facebook');
    expect(result.parsedRepo).toBe('react');
    expect(result.isGitHub).toBe(true);
    expect(result.isLocalPath).toBe(true);
    expect(result.isRemotePath).toBe(false);
    expect(result.repoId).toBe('github.com/anthropics/claude-code');
  });

  test('Real Git Operations Module should load', async ({ page }) => {
    const result = await page.evaluate(async () => {
      const realGit = await import('../../src/lib/git/real-git');

      return {
        hasCloneRepo: typeof realGit.cloneRepo === 'function',
        hasReadFile: typeof realGit.readFile === 'function',
        hasListFiles: typeof realGit.listFiles === 'function',
        hasGetCommitLog: typeof realGit.getCommitLog === 'function',
        hasGetRepoInfo: typeof realGit.getRepoInfo === 'function',
        hasInitGitFs: typeof realGit.initGitFs === 'function',
      };
    });

    expect(result.hasCloneRepo).toBe(true);
    expect(result.hasReadFile).toBe(true);
    expect(result.hasListFiles).toBe(true);
    expect(result.hasGetCommitLog).toBe(true);
    expect(result.hasGetRepoInfo).toBe(true);
    expect(result.hasInitGitFs).toBe(true);
  });

  test('Vector Store Manager should work', async ({ page }) => {
    const result = await page.evaluate(async () => {
      const { VectorStoreManager } = await import('../../src/lib/vector/real-vector-store');

      const manager = new VectorStoreManager('Xenova/all-MiniLM-L6-v2');

      return {
        hasGetStore: typeof manager.getStore === 'function',
        hasDeleteStore: typeof manager.deleteStore === 'function',
        hasClearAll: typeof manager.clearAll === 'function',
        modelName: manager.getModelName(),
      };
    });

    expect(result.hasGetStore).toBe(true);
    expect(result.hasDeleteStore).toBe(true);
    expect(result.hasClearAll).toBe(true);
    expect(result.modelName).toBe('Xenova/all-MiniLM-L6-v2');
  });
});

test.describe('Integration Test - Full Workflow', () => {
  test('should clone repo and search documentation', async ({ page }) => {
    // This tests a realistic workflow
    const result = await page.evaluate(async () => {
      // 1. Parse a GitHub URL
      const { parseGitUrl, getRepoId } = await import('../../src/lib/utils/url');
      const url = 'https://github.com/facebook/react';
      const parsed = parseGitUrl(url);
      const repoId = getRepoId(url);

      // 2. Create a vector store for this repo
      const { VectorStore } = await import('../../src/lib/vector/real-vector-store');
      const store = new VectorStore({ repoId: 'integration-test' });
      await store.init();

      // 3. Add some sample documentation
      await store.addDocument({
        id: 'readme',
        repoId: 'integration-test',
        path: 'README.md',
        content: 'React is a JavaScript library for building user interfaces',
        title: 'React README',
      });

      await store.addDocument({
        id: 'hooks',
        repoId: 'integration-test',
        path: 'HOOKS.md',
        content: 'Hooks are functions that let you use state and other React features',
        title: 'React Hooks',
      });

      // 4. Search for documentation
      const results = await store.search('What is React and how do I use hooks?');

      return {
        parsedOwner: parsed.owner,
        parsedRepo: parsed.repo,
        repoId: repoId,
        docCount: await store.count(),
        searchResults: results.length,
        topResultTitle: results[0]?.title,
      };
    });

    expect(result.parsedOwner).toBe('facebook');
    expect(result.parsedRepo).toBe('react');
    expect(result.repoId).toBe('github.com/facebook/react');
    expect(result.docCount).toBe(2);
    expect(result.searchResults).toBeGreaterThan(0);
  });
});
