import { test, expect } from '@playwright/test';

test('homepage loads without errors', async ({ page }) => {
  const consoleErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  await page.goto('http://localhost:5174');

  // Wait for page to load
  await page.waitForLoadState('networkidle');

  // Check page loaded
  await expect(page).toHaveTitle(/Anywhere Git MCP|GitMCP/);

  // Report any console errors
  console.log('Console errors:', consoleErrors);

  // Filter out known non-critical errors
  const criticalErrors = consoleErrors.filter(e =>
    !e.includes('Failed to load resource') &&
    !e.includes('favicon')
  );

  expect(criticalErrors).toHaveLength(0);
});

test('homepage has main content', async ({ page }) => {
  await page.goto('http://localhost:5174');
  await page.waitForLoadState('networkidle');

  // Check body exists
  const body = page.locator('body');
  await expect(body).toBeVisible();
});
