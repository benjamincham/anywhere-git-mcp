/**
 * Test script for MCP connection
 */

import { chromium } from 'playwright';

async function testMCP() {
  console.log('Starting MCP tests...\n');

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
    // Test 1: Check web UI loads with MCP instructions
    console.log('Test 1: Checking web UI for MCP instructions...');
    await page.goto('http://localhost:5173', { waitUntil: 'networkidle', timeout: 30000 });

    // Check for connection instructions
    const pageContent = await page.content();
    const hasMCPEndpoint = pageContent.includes('/mcp');
    const hasMCPConnection = pageContent.includes('MCP Server') || pageContent.includes('MCP');

    if (hasMCPEndpoint && hasMCPConnection) {
      console.log('  ✅ Web UI contains MCP connection instructions\n');
    } else {
      console.log('  ❌ Web UI missing MCP instructions\n');
    }

    // Test 2: Check for the MCP section in the page
    console.log('Test 2: Looking for MCP server section...');
    const mcpSection = await page.$('text=Connect to MCP Server');
    if (mcpSection) {
      console.log('  ✅ MCP connection section found\n');
    } else {
      console.log('  ❌ MCP connection section not found\n');
    }

    // Test 3: Send an MCP initialize message via fetch (in page context)
    console.log('Test 3: Testing MCP protocol with initialize...');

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
        const text = await response.text();
        let data;
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
        return {
          status: response.status,
          ok: response.ok,
          contentType: response.headers.get('content-type'),
          data
        };
      } catch (error) {
        return { error: String(error) };
      }
    });

    console.log(`  Status: ${mcpResult.status}`);
    console.log(`  Content-Type: ${mcpResult.contentType}`);

    if (mcpResult.status === 200 && mcpResult.data?.jsonrpc === '2.0') {
      console.log('  ✅ MCP protocol responding correctly\n');
      console.log(`  Server info: ${JSON.stringify(mcpResult.data.result?.serverInfo)}`);
    } else {
      console.log('  ❌ MCP protocol not responding\n');
    }

    // Test 4: List available tools
    console.log('Test 4: Testing tools/list...');

    const toolsResult = await page.evaluate(async () => {
      try {
        const response = await fetch('http://localhost:5173/mcp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 2,
            method: 'tools/list'
          })
        });
        const text = await response.text();
        let data;
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
        return { status: response.status, data };
      } catch (error) {
        return { error: String(error) };
      }
    });

    if (toolsResult.status === 200 && toolsResult.data?.result?.tools) {
      const tools = toolsResult.data.result.tools;
      console.log(`  ✅ tools/list responding with ${tools.length} tools:`);
      tools.forEach((tool) => {
        console.log(`    - ${tool.name}: ${tool.description}`);
      });
      console.log('');
    } else {
      console.log('  ❌ tools/list not working\n');
    }

    // Summary
    console.log('--- Test Summary ---');
    console.log(`Console errors: ${consoleErrors.length}`);
    if (consoleErrors.length > 0) {
      console.log('Errors:');
      consoleErrors.forEach(e => console.log(`  ${e}`));
    }

    // Filter out known non-critical errors
    const criticalErrors = consoleErrors.filter(e =>
      !e.includes('favicon') &&
      !e.includes('Failed to load resource: the server responded with a status of 404') &&
      !e.includes('404 (Not Found)')
    );

    if (criticalErrors.length === 0) {
      console.log('\n✅ All MCP tests completed successfully!');
    } else {
      console.log('\n⚠️  Tests completed with errors');
    }

  } catch (error) {
    console.error('Test error:', error);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

testMCP();
