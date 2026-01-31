# Anywhere Git MCP

A local-first Model Context Protocol (MCP) server for browsing and searching GitHub repositories and local git repositories.

## Features

- **Local Repository Support**: Add local git directories and search them directly
- **Remote Repository Cloning**: Clone GitHub repos for offline access
- **Built-in MCP Server**: MCP endpoint served alongside the web UI
- **Browser UI**: Simple web interface for managing repositories
- **Privacy First**: All data stays on your machine

## Quick Start

### 1. Start the Server

```bash
npx anywhere-git-mcp
```

This starts the web UI and MCP server at `http://localhost:5173/mcp`.

### 2. Add Repositories

In the web UI at `http://localhost:5173`, you can:
- **Remote**: Enter a GitHub URL like `github.com/facebook/react`
- **Local**: Enter a path like `/Users/yourname/projects/my-repo`

### 3. Connect Your AI Assistant

Add to your MCP configuration file:

#### Cursor (`~/.cursor/mcp.json`)
```json
{
  "mcpServers": {
    "anywhere-git": {
      "url": "http://localhost:5173/mcp",
      "type": "sse"
    }
  }
}
```

#### Claude Desktop (`~/.claude.json`)
```json
{
  "mcpServers": {
    "anywhere-git": {
      "url": "http://localhost:5173/mcp",
      "type": "sse"
    }
  }
}
```

#### Windsurf (`~/.codeium/windsurf/mcp_config.json`)
```json
{
  "mcpServers": {
    "anywhere-git": {
      "url": "http://localhost:5173/mcp",
      "type": "sse"
    }
  }
}
```

#### VSCode (`.vscode/mcp.json`)
```json
{
  "servers": {
    "anywhere-git": {
      "type": "sse",
      "url": "http://localhost:5173/mcp"
    }
  }
}
```

## Available MCP Tools

| Tool | Description |
|------|-------------|
| `list_repositories` | List all configured repositories |
| `search_code` | Search for code/text in repositories |
| `read_file` | Read a file from a repository |
| `list_files` | List files in a directory |
| `clone_repository` | Clone a GitHub repository |

## Development

```bash
# Install dependencies
pnpm install

# Start dev server (web UI + MCP SSE endpoint)
pnpm dev

# Build for production
pnpm build

# Run production build
pnpm start
```

## Architecture

- **Web UI**: Built with React + Vite (SPA mode)
- **MCP Server**: SSE endpoint integrated into Vite dev server
- **Storage**: localStorage for repository metadata, local filesystem for cloned repos

## Repositories Directory

Cloned repositories are stored in:
```
~/.anywhere-git/repos/
```

You can customize this with the `ANYWHERE_GIT_REPOS_DIR` environment variable.

## License

MIT
