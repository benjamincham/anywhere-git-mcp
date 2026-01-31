import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock isomorphic-git at module level
const mockClone = vi.fn();
const mockReadBlob = vi.fn();
const mockLog = vi.fn();
const mockListFiles = vi.fn();
const mockInit = vi.fn();
const mockResolveRef = vi.fn();

vi.mock('isomorphic-git', async (importOriginal) => {
  const actual = await importOriginal<typeof import('isomorphic-git')>();
  return {
    ...actual,
    default: {
      ...actual,
      clone: mockClone,
      readBlob: mockReadBlob,
      log: mockLog,
      listFiles: mockListFiles,
      init: mockInit,
      resolveRef: mockResolveRef,
    },
    clone: mockClone,
    readBlob: mockReadBlob,
    log: mockLog,
    listFiles: mockListFiles,
    init: mockInit,
    resolveRef: mockResolveRef,
  };
});

// Mock lightning-fs
vi.mock('@isomorphic-git/lightning-fs', async (importOriginal) => {
  const actual = await importOriginal();
  return actual;
});

describe('Git Operations - readFile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('readFile', () => {
    it('should read file content from repository', async () => {
      const encoder = new TextEncoder();
      const content = 'file content here';
      const encoded = encoder.encode(content);

      mockReadBlob.mockResolvedValue({
        blob: encoded,
      });

      const { readFile } = await import('../../../../src/lib/git');

      const mockFs = {
        promises: {
          readFile: vi.fn(),
          writeFile: vi.fn(),
          mkdir: vi.fn(),
          rmdir: vi.fn(),
          unlink: vi.fn(),
          readdir: vi.fn(),
          stat: vi.fn(),
        },
      };

      const result = await readFile(mockFs as any, {
        dir: '/test/repo',
        oid: 'abc123def456',
        filepath: 'README.md',
      });

      expect(result).toBe(content);
      expect(mockReadBlob).toHaveBeenCalledWith(
        expect.objectContaining({
          dir: '/test/repo',
          oid: 'abc123def456',
          filepath: 'README.md',
        })
      );
    });

    it('should return empty string for empty file', async () => {
      mockReadBlob.mockResolvedValue({
        blob: new TextEncoder().encode(''),
      });

      const { readFile } = await import('../../../../src/lib/git');

      const mockFs = {
        promises: {
          readFile: vi.fn(),
          writeFile: vi.fn(),
          mkdir: vi.fn(),
          rmdir: vi.fn(),
          unlink: vi.fn(),
          readdir: vi.fn(),
          stat: vi.fn(),
        },
      };

      const result = await readFile(mockFs as any, {
        dir: '/test/repo',
        oid: 'abc123',
        filepath: 'empty.md',
      });

      expect(result).toBe('');
    });
  });

  describe('getCommitHistory', () => {
    it('should return list of commits', async () => {
      const mockCommits = [
        {
          oid: 'abc123',
          message: 'Initial commit',
          commit: {
            author: { name: 'Test', email: 'test@test.com', timestamp: 1234567890 },
            parent: [],
          },
        },
        {
          oid: 'def456',
          message: 'Second commit',
          commit: {
            author: { name: 'Test', email: 'test@test.com', timestamp: 1234567891 },
            parent: ['abc123'],
          },
        },
      ];

      mockLog.mockResolvedValue(mockCommits);

      const { getCommitHistory } = await import('../../../../src/lib/git');

      const mockFs = {
        promises: {
          readFile: vi.fn(),
          writeFile: vi.fn(),
          mkdir: vi.fn(),
          rmdir: vi.fn(),
          unlink: vi.fn(),
          readdir: vi.fn(),
          stat: vi.fn(),
        },
      };

      const commits = await getCommitHistory(mockFs as any, {
        dir: '/test/repo',
        depth: 10,
      });

      expect(commits).toHaveLength(2);
      expect(commits[0].oid).toBe('abc123');
      expect(commits[1].message).toBe('Second commit');
    });

    it('should handle empty repository', async () => {
      mockLog.mockResolvedValue([]);

      const { getCommitHistory } = await import('../../../../src/lib/git');

      const mockFs = {
        promises: {
          readFile: vi.fn(),
          writeFile: vi.fn(),
          mkdir: vi.fn(),
          rmdir: vi.fn(),
          unlink: vi.fn(),
          readdir: vi.fn(),
          stat: vi.fn(),
        },
      };

      const commits = await getCommitHistory(mockFs as any, {
        dir: '/test/repo',
        depth: 10,
      });

      expect(commits).toEqual([]);
    });
  });
});
