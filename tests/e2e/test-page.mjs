/**
 * Simple Playwright test script
 */
import { chromium } from 'playwright';

async function test() {
  console.log('Starting Playwright test...');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const consoleMessages = [];
  const errors = [];

  page.on('console', msg => {
    consoleMessages.push(`[${msg.type()}] ${msg.text()}`);
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  page.on('pageerror', error => {
    errors.push(`Page error: ${error.message}`);
  });

  try {
    console.log('Navigating to http://localhost:3000...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle', timeout: 30000 });

    console.log('Page loaded!');

    // Get title
    const title = await page.title();
    console.log('Page title:', title);

    // Check if root element exists
    const root = await page.$('#root');
    console.log('Root element found:', !!root);

    // Wait a bit for React to hydrate
    await page.waitForTimeout(2000);

    console.log('\n--- Console Messages ---');
    consoleMessages.forEach(msg => console.log(msg));

    console.log('\n--- Errors ---');
    if (errors.length === 0) {
      console.log('No errors! ✅');
    } else {
      errors.forEach(err => console.log(err));
    }

    console.log('\n--- Test Result ---');
    const criticalErrors = errors.filter(e =>
      !e.includes('favicon') &&
      !e.includes('Failed to load resource')
    );

    if (criticalErrors.length === 0) {
      console.log('✅ Test PASSED - Page loads without errors');
    } else {
      console.log('❌ Test FAILED - Errors found');
      process.exit(1);
    }

  } catch (error) {
    console.error('Test error:', error);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

test();
