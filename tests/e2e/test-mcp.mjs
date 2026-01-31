/**
 * Test script for MCP SSE connection
 */

import { chromium } from 'playwright';

async function testMCP() {
  console.log('Starting MCP SSE test...\n');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  // Collect console messages from the page
  const consoleMessages = [];
  const consoleErrors = [];

  page.on('console', msg => {
    const text = `[${msg.type()}] ${msg.text()}`;
    consoleMessages.push(text);
    if (msg.type() === 'error') {
      consoleErrors.push(text);
    }
  });

  try {
    // Test 1: Check if MCP SSE endpoint is accessible
    console.log('Test 1: Checking MCP SSE endpoint...');

    // SSE endpoint - don't wait for networkidle as it keeps connection open
    const response = await page.goto('http://localhost:5173/mcp', { waitUntil: 'commit', timeout: 5000 });

    // SSE should keep connection open, so we just check it loaded
    console.log(`  Response status: ${response?.status()}`);
    console.log(`  Content-Type: ${response?.headers()?.['content-type']}`);

    if (response?.status() === 200 && response?.headers()?.['content-type']?.includes('text/event-stream')) {
      console.log('  ✅ SSE endpoint is accessible\n');
    } else {
      console.log('  ❌ SSE endpoint not working correctly\n');
    }

    // Test 2: Check web UI loads with MCP instructions
    console.log('Test 2: Checking web UI for MCP instructions...');
    await page.goto('http://localhost:5173', { waitUntil: 'networkidle', timeout: 30000 });

    // Check for connection instructions
    const pageContent = await page.content();
    const hasMCPInstructions = pageContent.includes('/mcp') && pageContent.includes('sse');

    if (hasMCPInstructions) {
      console.log('  ✅ Web UI contains MCP connection instructions\n');
    } else {
      console.log('  ❌ Web UI missing MCP instructions\n');
    }

    // Test 3: Check for the MCP section in the page
    console.log('Test 3: Looking for MCP server section...');
    const mcpSection = await page.$('text=Connect to MCP Server');
    if (mcpSection) {
      console.log('  ✅ MCP connection section found\n');
    } else {
      console.log('  ❌ MCP connection section not found\n');
    }

    // Test 4: Send an MCP initialize message via fetch
    console.log('Test 4: Testing MCP protocol with initialize...');

    // Use page.evaluate to make an SSE request with a message
    const mcpResult = await page.evaluate(async () => {
      try {
        const response = await fetch('http://localhost:5173/mcp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'initialize',
            params: {
              protocolVersion: '2024-11-05',
              capabilities: {},
              clientInfo: { name: 'test', version: '1.0.0' }
            }
          })
        });
        return {
          status: response.status,
          ok: response.ok,
          contentType: response.headers.get('content-type')
        };
      } catch (error) {
        return { error: String(error) };
      }
    });

    console.log(`  Status: ${mcpResult.status}`);
    console.log(`  Content-Type: ${mcpResult.contentType}`);

    if (mcpResult.status === 200 || mcpResult.ok) {
      console.log('  ✅ MCP protocol responding correctly\n');
    } else {
      console.log('  ❌ MCP protocol not responding\n');
    }

    // Summary
    console.log('--- Test Summary ---');
    console.log(`Console errors: ${consoleErrors.length}`);
    if (consoleErrors.length > 0) {
      console.log('Errors:');
      consoleErrors.forEach(e => console.log(`  ${e}`));
    }
    console.log('\n✅ All MCP SSE tests completed!');

  } catch (error) {
    console.error('Test error:', error);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

testMCP();
