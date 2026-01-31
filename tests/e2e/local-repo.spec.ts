import { test, expect } from '@playwright/test';

test.describe('Local Repository', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display empty state when no repository is loaded', async ({ page }) => {
    await expect(page.locator('text=No repository loaded')).toBeVisible();
  });

  test('should allow selecting a local repository', async ({ page }) => {
    // Click on "Open Local Repository" button
    await page.click('text=Open Local Repository');

    // Should show directory picker (we can't test actual file picker)
    // Instead verify the dialog would open
    await expect(page.locator('text=Select Directory')).toBeVisible();
  });
});

test.describe('Local Repository with Mock Data', () => {
  test('should display file tree after loading repository', async ({ page }) => {
    // This test would use mocked file system in production
    await page.goto('/?repo=test-repo');

    await expect(page.locator('text=test-repo')).toBeVisible();
    await expect(page.locator('text=README.md')).toBeVisible();
  });
});
