import { describe, it, expect } from 'vitest';
import { parseGitUrl, isValidGitUrl, getRepoId } from '../../../../src/lib/utils/url';

describe('URL Utilities', () => {
  describe('parseGitUrl', () => {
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

    it('should parse GitHub URLs without .git', () => {
      const result = parseGitUrl('https://github.com/owner/repo');

      expect(result).toEqual({
        owner: 'owner',
        repo: 'repo',
        url: 'https://github.com/owner/repo',
        isGitHub: true,
        provider: 'github.com',
      });
    });

    it('should handle non-GitHub URLs', () => {
      const result = parseGitUrl('https://gitlab.com/owner/repo.git');

      expect(result).toEqual({
        owner: 'owner',
        repo: 'repo',
        url: 'https://gitlab.com/owner/repo.git',
        isGitHub: false,
        provider: 'gitlab.com',
      });
    });

    it('should handle SSH URLs', () => {
      const result = parseGitUrl('git@github.com:owner/repo.git');

      expect(result).toEqual({
        owner: 'owner',
        repo: 'repo',
        url: 'git@github.com:owner/repo.git',
        isGitHub: true,
        provider: 'github.com',
      });
    });

    it('should handle Bitbucket URLs', () => {
      const result = parseGitUrl('https://bitbucket.org/owner/repo.git');

      expect(result).toEqual({
        owner: 'owner',
        repo: 'repo',
        url: 'https://bitbucket.org/owner/repo.git',
        isGitHub: false,
        provider: 'bitbucket.org',
      });
    });
  });

  describe('isValidGitUrl', () => {
    it('should validate HTTPS URLs', () => {
      expect(isValidGitUrl('https://github.com/owner/repo.git')).toBe(true);
      expect(isValidGitUrl('https://gitlab.com/owner/repo.git')).toBe(true);
    });

    it('should validate SSH URLs', () => {
      expect(isValidGitUrl('git@github.com:owner/repo.git')).toBe(true);
      expect(isValidGitUrl('git@gitlab.com:owner/repo.git')).toBe(true);
    });

    it('should reject invalid URLs', () => {
      expect(isValidGitUrl('not-a-url')).toBe(false);
      expect(isValidGitUrl('')).toBe(false);
      expect(isValidGitUrl('https://invalid')).toBe(false);
    });
  });

  describe('getRepoId', () => {
    it('should generate consistent repo ID', () => {
      const id1 = getRepoId('https://github.com/owner/repo.git');
      const id2 = getRepoId('https://github.com/owner/repo');

      expect(id1).toBe('github.com/owner/repo');
      expect(id2).toBe('github.com/owner/repo');
    });

    it('should handle different providers', () => {
      const githubId = getRepoId('https://github.com/owner/repo.git');
      const gitlabId = getRepoId('https://gitlab.com/owner/repo.git');

      expect(githubId).toContain('github.com');
      expect(gitlabId).toContain('gitlab.com');
    });
  });
});
