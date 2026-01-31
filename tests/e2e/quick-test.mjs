import { chromium } from 'playwright';

async function test() {
  console.log('Starting Playwright test...');

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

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
    console.log('Navigating to http://localhost:5173...');
    await page.goto('http://localhost:5173', { waitUntil: 'networkidle', timeout: 30000 });

    console.log('Page loaded!');

    // Check page loaded
    const title = await page.title();
    console.log('Page title:', title);
    if (title !== 'Anywhere Git MCP') {
      console.log('❌ Title mismatch');
      process.exit(1);
    }

    // Check if root element exists and has content
    const root = await page.$('#root');
    console.log('Root element found:', !!root);

    // Check for main heading
    const heading = await page.$('h1');
    if (heading) {
      const headingText = await heading.textContent();
      console.log('Heading text:', headingText);
    }

    // Wait for React to hydrate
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
    // Filter out known non-critical errors
    const criticalErrors = errors.filter(e =>
      !e.includes('favicon') &&
      !e.includes('Failed to load resource: the server responded with a status of 404') &&
      !e.includes('404 (Not Found)')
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
