import { test, expect } from '@playwright/test';

test.describe('Remote Repository', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display remote clone form', async ({ page }) => {
    await expect(page.locator('text=Clone Repository')).toBeVisible();
    await expect(page.locator('input[placeholder*="repository"]')).toBeVisible();
  });

  test('should accept GitHub URL', async ({ page }) => {
    const input = page.locator('input[placeholder*="repository"]');
    await input.fill('https://github.com/facebook/react');

    await page.click('text=Clone');

    // Should start cloning process
    await expect(page.locator('text=Cloning')).toBeVisible();
  });

  test('should validate URL format', async ({ page }) => {
    const input = page.locator('input[placeholder*="repository"]');
    await input.fill('not-a-valid-url');

    await page.click('text=Clone');

    // Should show error message
    await expect(page.locator('text=Invalid URL')).toBeVisible();
  });
});

test.describe('Remote Repository Clone Flow', () => {
  test('should show progress during clone', async ({ page }) => {
    // Navigate with mock repo
    await page.goto('/?clone=https://github.com/test/repo');

    // Progress indicator should be visible
    await expect(page.locator('text=Cloning repository...')).toBeVisible();

    // After clone completes, files should be visible
    await expect(page.locator('text=README.md')).toBeVisible({ timeout: 10000 });
  });

  test('should handle clone errors gracefully', async ({ page }) => {
    await page.goto('/?clone=https://github.com/nonexistent/repo.git');

    // Should show error message
    await expect(page.locator('text=Failed to clone')).toBeVisible({ timeout: 30000 });
  });
});
