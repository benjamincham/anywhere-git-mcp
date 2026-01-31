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

describe('Git Operations - cloneRepository', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('cloneRepository', () => {
    it('should clone a remote repository', async () => {
      mockClone.mockResolvedValue({});

      const { cloneRepository } = await import('../../../../src/lib/git');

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

      const mockHttp = {};

      await cloneRepository(mockFs as any, mockHttp, {
        url: 'https://github.com/example/repo.git',
        dir: '/test/repo',
      });

      expect(mockClone).toHaveBeenCalledWith(
        expect.objectContaining({
          url: 'https://github.com/example/repo.git',
          dir: '/test/repo',
        })
      );
    });

    it('should throw error on clone failure', async () => {
      mockClone.mockRejectedValue(new Error('Clone failed'));

      const { cloneRepository } = await import('../../../../src/lib/git');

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

      const mockHttp = {};

      await expect(
        cloneRepository(mockFs as any, mockHttp, {
          url: 'https://github.com/example/repo.git',
          dir: '/test/repo',
        })
      ).rejects.toThrow('Clone failed');
    });
  });
});
