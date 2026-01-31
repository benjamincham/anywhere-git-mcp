import { test, expect } from '@playwright/test';

test.describe('Chat Interface', () => {
  test.beforeEach(async ({ page }) => {
    // Load a test repository first
    await page.goto('/?repo=test-repo');
    // Wait for repository to load
    await expect(page.locator('text=README.md')).toBeVisible();
  });

  test('should display chat input', async ({ page }) => {
    await expect(page.locator('input[placeholder*="Ask about"]')).toBeVisible();
    await expect(page.locator('text=Send')).toBeVisible();
  });

  test('should send message and show response', async ({ page }) => {
    const input = page.locator('input[placeholder*="Ask about"]');
    await input.fill('What is this project about?');

    await page.click('text=Send');

    // User message should appear
    await expect(page.locator('text=What is this project about?')).toBeVisible();

    // AI response should appear (mocked in tests)
    await expect(page.locator('text=The project is a')).toBeVisible({ timeout: 5000 });
  });

  test('should show loading state while generating response', async ({ page }) => {
    const input = page.locator('input[placeholder*="Ask about"]');
    await input.fill('Explain the architecture');

    await page.click('text=Send');

    // Should show typing indicator
    await expect(page.locator('text=Thinking...')).toBeVisible();

    // Should eventually show response
    await expect(page.locator('text=The architecture')).toBeVisible({ timeout: 10000 });
  });

  test('should display chat history', async ({ page }) => {
    // Send first message
    const input = page.locator('input[placeholder*="Ask about"]');
    await input.fill('What is this project?');
    await page.click('text=Send');

    // Send second message
    await input.fill('How does it work?');
    await page.click('text=Send');

    // Both messages should be in history
    await expect(page.locator('text=What is this project?')).toBeVisible();
    await expect(page.locator('text=How does it work?')).toBeVisible();
  });
});

test.describe('Search', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?repo=test-repo');
    await expect(page.locator('text=README.md')).toBeVisible();
  });

  test('should display search bar', async ({ page }) => {
    await expect(page.locator('input[placeholder*="Search"]')).toBeVisible();
  });

  test('should show search results', async ({ page }) => {
    const searchInput = page.locator('input[placeholder*="Search"]');
    await searchInput.fill('installation');

    // Should show search results
    await expect(page.locator('text=installation.md')).toBeVisible();
    await expect(page.locator('text=setup.md')).toBeVisible();
  });
});
