/**
 * SPA Entry Point for Anywhere Git MCP
 *
 * Simple SPA entry point for managing local and remote git repositories.
 * Pure static/WASM application - no Node.js server required.
 *
 * The MCP server runs as a Service Worker for browser-based MCP protocol.
 */

import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";

interface Repository {
  id: string;
  name: string;
  url: string;
  type: "local" | "remote";
  path?: string;
  addedAt: Date;
}

function App() {
  const [repos, setRepos] = useState<Repository[]>([]);
  const [inputUrl, setInputUrl] = useState("");
  const [inputPath, setInputPath] = useState("");
  const [activeTab, setActiveTab] = useState<"remote" | "local">("remote");
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState<string>("");
  const [swRegistered, setSwRegistered] = useState(false);

  // Register Service Worker for MCP server
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((registration) => {
          console.log("Service Worker registered:", registration.scope);
          setSwRegistered(true);
        })
        .catch((error) => {
          console.error("Service Worker registration failed:", error);
        });
    }
  }, []);

  // Load repos from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("anywhere-git-repos");
    if (saved) {
      try {
        setRepos(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load saved repos:", e);
      }
    }
  }, []);

  // Save repos to localStorage when they change
  useEffect(() => {
    localStorage.setItem("anywhere-git-repos", JSON.stringify(repos));
  }, [repos]);

  const addRemoteRepo = () => {
    const url = inputUrl.trim();
    if (!url) return;

    // Parse GitHub URL
    let owner = "";
    let repo = "";

    try {
      const urlObj = new URL(url);
      if (urlObj.hostname === "github.com") {
        const parts = urlObj.pathname.split("/").filter(Boolean);
        if (parts.length >= 2) {
          owner = parts[0];
          repo = parts[1];
        }
      }
    } catch (e) {
      setStatus("Invalid URL format");
      return;
    }

    if (!owner || !repo) {
      setStatus("Invalid GitHub URL. Use format: github.com/owner/repo");
      return;
    }

    const newRepo: Repository = {
      id: Date.now().toString(),
      name: `${owner}/${repo}`,
      url: `https://github.com/${owner}/${repo}`,
      type: "remote",
      addedAt: new Date(),
    };

    setRepos((prev) => [...prev, newRepo]);
    setInputUrl("");
    setStatus(`Added ${newRepo.name}`);
    setTimeout(() => setStatus(""), 3000);
  };

  const addLocalRepo = () => {
    const path = inputPath.trim();
    if (!path) return;

    const name = path.split("/").pop() || path;

    const newRepo: Repository = {
      id: Date.now().toString(),
      name,
      url: path,
      type: "local",
      path,
      addedAt: new Date(),
    };

    setRepos((prev) => [...prev, newRepo]);
    setInputPath("");
    setStatus(`Added ${name}`);
    setTimeout(() => setStatus(""), 3000);
  };

  const removeRepo = (id: string) => {
    setRepos((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#111827",
        color: "#f3f4f6",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      {/* Header */}
      <header
        style={{
          backgroundColor: "#1f2937",
          borderBottom: "1px solid #374151",
          padding: "1rem 2rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <h1
          style={{
            fontSize: "1.5rem",
            fontWeight: "bold",
            background: "linear-gradient(to right, #10b981, #3b82f6)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          Anywhere Git MCP
        </h1>
        <div style={{ color: "#9ca3af", fontSize: "0.875rem" }}>
          Local-first Git Repository Manager
        </div>
      </header>

      <main
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          padding: "2rem",
        }}
      >
        {/* Status Message */}
        {status && (
          <div
            style={{
              backgroundColor: "#065f46",
              color: "#a7f3d0",
              padding: "0.75rem 1rem",
              borderRadius: "0.5rem",
              marginBottom: "1.5rem",
              fontSize: "0.875rem",
            }}
          >
            {status}
          </div>
        )}

        {/* Add Repository Section */}
        <section
          style={{
            backgroundColor: "#1f2937",
            borderRadius: "0.75rem",
            padding: "1.5rem",
            border: "1px solid #374151",
            marginBottom: "2rem",
          }}
        >
          <h2
            style={{
              fontSize: "1.125rem",
              fontWeight: "600",
              marginBottom: "1rem",
            }}
          >
            Add Repository
          </h2>

          {/* Tabs */}
          <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
            <button
              onClick={() => setActiveTab("remote")}
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "0.375rem",
                fontSize: "0.875rem",
                fontWeight: "500",
                border: "none",
                cursor: "pointer",
                backgroundColor: activeTab === "remote" ? "#3b82f6" : "#374151",
                color: activeTab === "remote" ? "white" : "#9ca3af",
              }}
            >
              Remote (GitHub)
            </button>
            <button
              onClick={() => setActiveTab("local")}
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "0.375rem",
                fontSize: "0.875rem",
                fontWeight: "500",
                border: "none",
                cursor: "pointer",
                backgroundColor: activeTab === "local" ? "#3b82f6" : "#374151",
                color: activeTab === "local" ? "white" : "#9ca3af",
              }}
            >
              Local Directory
            </button>
          </div>

          {/* Remote URL Input */}
          {activeTab === "remote" && (
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <input
                type="text"
                placeholder="github.com/owner/repo"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addRemoteRepo()}
                style={{
                  flex: 1,
                  padding: "0.75rem 1rem",
                  borderRadius: "0.5rem",
                  border: "1px solid #4b5563",
                  backgroundColor: "#374151",
                  color: "white",
                  fontSize: "0.875rem",
                }}
              />
              <button
                onClick={addRemoteRepo}
                disabled={isLoading || !inputUrl.trim()}
                style={{
                  padding: "0.75rem 1.5rem",
                  borderRadius: "0.5rem",
                  border: "none",
                  cursor: "pointer",
                  fontWeight: "500",
                  fontSize: "0.875rem",
                  backgroundColor: inputUrl.trim() ? "#10b981" : "#374151",
                  color: inputUrl.trim() ? "white" : "#6b7280",
                }}
              >
                Add Remote
              </button>
            </div>
          )}

          {/* Local Path Input */}
          {activeTab === "local" && (
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <input
                type="text"
                placeholder="/path/to/local/repo"
                value={inputPath}
                onChange={(e) => setInputPath(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addLocalRepo()}
                style={{
                  flex: 1,
                  padding: "0.75rem 1rem",
                  borderRadius: "0.5rem",
                  border: "1px solid #4b5563",
                  backgroundColor: "#374151",
                  color: "white",
                  fontSize: "0.875rem",
                }}
              />
              <button
                onClick={addLocalRepo}
                disabled={isLoading || !inputPath.trim()}
                style={{
                  padding: "0.75rem 1.5rem",
                  borderRadius: "0.5rem",
                  border: "none",
                  cursor: "pointer",
                  fontWeight: "500",
                  fontSize: "0.875rem",
                  backgroundColor: inputPath.trim() ? "#10b981" : "#374151",
                  color: inputPath.trim() ? "white" : "#6b7280",
                }}
              >
                Add Local
              </button>
            </div>
          )}

          <p
            style={{
              marginTop: "0.75rem",
              fontSize: "0.75rem",
              color: "#6b7280",
            }}
          >
            {activeTab === "remote"
              ? "Enter a GitHub repository URL (e.g., github.com/facebook/react)"
              : "Enter the absolute path to a local git repository"}
          </p>
        </section>

        {/* Repositories List */}
        <section>
          <h2
            style={{
              fontSize: "1.125rem",
              fontWeight: "600",
              marginBottom: "1rem",
            }}
          >
            Your Repositories ({repos.length})
          </h2>

          {repos.length === 0 ? (
            <div
              style={{
                backgroundColor: "#1f2937",
                borderRadius: "0.75rem",
                padding: "3rem",
                border: "1px solid #374151",
                textAlign: "center",
                color: "#6b7280",
              }}
            >
              <p>No repositories added yet.</p>
              <p style={{ marginTop: "0.5rem", fontSize: "0.875rem" }}>
                Add a GitHub URL or local directory above to get started.
              </p>
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.75rem",
              }}
            >
              {repos.map((repo) => (
                <div
                  key={repo.id}
                  style={{
                    backgroundColor: "#1f2937",
                    borderRadius: "0.75rem",
                    padding: "1rem 1.25rem",
                    border: "1px solid #374151",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "1rem",
                    }}
                  >
                    <span
                      style={{
                        padding: "0.25rem 0.5rem",
                        borderRadius: "0.25rem",
                        fontSize: "0.75rem",
                        fontWeight: "500",
                        backgroundColor:
                          repo.type === "remote" ? "#1e40af" : "#065f46",
                        color: repo.type === "remote" ? "#93c5fd" : "#a7f3d0",
                      }}
                    >
                      {repo.type === "remote" ? "REMOTE" : "LOCAL"}
                    </span>
                    <div>
                      <div style={{ fontWeight: "500" }}>{repo.name}</div>
                      <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>
                        {repo.type === "remote" ? repo.url : repo.path}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button
                      onClick={() => {
                        setStatus(`Opening ${repo.name}...`);
                        setTimeout(() => setStatus(""), 2000);
                      }}
                      style={{
                        padding: "0.5rem 1rem",
                        borderRadius: "0.375rem",
                        border: "1px solid #4b5563",
                        cursor: "pointer",
                        fontSize: "0.75rem",
                        backgroundColor: "transparent",
                        color: "#d1d5db",
                      }}
                    >
                      Open
                    </button>
                    <button
                      onClick={() => removeRepo(repo.id)}
                      style={{
                        padding: "0.5rem 1rem",
                        borderRadius: "0.375rem",
                        border: "none",
                        cursor: "pointer",
                        fontSize: "0.75rem",
                        backgroundColor: "#dc2626",
                        color: "white",
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* MCP Connection Instructions */}
        <section
          style={{
            backgroundColor: "#1f2937",
            borderRadius: "0.75rem",
            padding: "1.5rem",
            border: "1px solid #374151",
            marginTop: "2rem",
          }}
        >
          <h2
            style={{
              fontSize: "1.125rem",
              fontWeight: "600",
              marginBottom: "1rem",
            }}
          >
            Connect to MCP Server
          </h2>
          <p
            style={{
              color: "#9ca3af",
              marginBottom: "1rem",
              fontSize: "0.875rem",
            }}
          >
            This web app is also an MCP server running as a Service Worker.
            Connect your AI tool (VS Code, Cursor, Kiro, etc.) to use it:
          </p>

          <div
            style={{
              marginTop: "1rem",
              padding: "0.75rem",
              backgroundColor: swRegistered ? "#065f46" : "#991b1b",
              borderRadius: "0.5rem",
            }}
          >
            <div
              style={{
                color: swRegistered ? "#a7f3d0" : "#fecaca",
                fontSize: "0.875rem",
              }}
            >
              <strong>MCP Server:</strong>{" "}
              {swRegistered
                ? "Running (Service Worker active)"
                : "Registering..."}
            </div>
          </div>

          <p
            style={{
              color: "#9ca3af",
              marginTop: "1rem",
              marginBottom: "0.5rem",
              fontSize: "0.875rem",
            }}
          >
            Add to your MCP configuration:
          </p>

          <div
            style={{
              backgroundColor: "#111827",
              borderRadius: "0.5rem",
              padding: "1rem",
              fontFamily: "monospace",
              fontSize: "0.8rem",
              marginBottom: "1rem",
            }}
          >
            <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>
              {`{
  "mcpServers": {
    "anywhere-git": {
      "url": "${window.location.origin}/mcp"
    }
  }
}`}
            </pre>
          </div>

          <div
            style={{
              marginTop: "1rem",
              padding: "0.75rem",
              backgroundColor: "#1e40af",
              borderRadius: "0.5rem",
            }}
          >
            <div style={{ color: "#93c5fd", fontSize: "0.875rem" }}>
              <strong>MCP Endpoint:</strong>{" "}
              <code>{window.location.origin}/mcp</code>
            </div>
          </div>

          <div
            style={{
              marginTop: "0.75rem",
              padding: "0.75rem",
              backgroundColor: "#065f46",
              borderRadius: "0.5rem",
            }}
          >
            <div style={{ color: "#a7f3d0", fontSize: "0.875rem" }}>
              <strong>Available Tools:</strong> list_repositories, search_code,
              read_file, list_files, clone_repository
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer
          style={{
            marginTop: "3rem",
            paddingTop: "2rem",
            borderTop: "1px solid #374151",
            textAlign: "center",
            color: "#6b7280",
            fontSize: "0.875rem",
          }}
        >
          <p>
            Anywhere Git MCP - Browse and chat with documentation from any
            repository
          </p>
          <p style={{ marginTop: "0.5rem", fontSize: "0.75rem" }}>
            Pure static/WASM application - no server required
          </p>
        </footer>

        {/* MCP Debug Panel */}
        <DebugPanel />
      </main>
    </div>
  );
}

// Debug Panel Component for MCP debugging
function DebugPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [logs, setLogs] = useState<
    Array<{ timestamp: string; type: string; direction: string; data: string }>
  >([]);
  const [connectionStatus, setConnectionStatus] = useState<
    "connected" | "disconnected" | "error"
  >("disconnected");
  const logsEndRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (isOpen && !eventSourceRef.current) {
      // Connect to MCP SSE endpoint for debug info
      const eventSource = new EventSource("/mcp");
      eventSourceRef.current = eventSource;

      eventSource.onopen = () => {
        setConnectionStatus("connected");
        addLog("system", "outbound", "SSE connection opened");
      };

      eventSource.onmessage = (event) => {
        addLog("message", "inbound", event.data);
      };

      eventSource.onerror = (error) => {
        setConnectionStatus("error");
        addLog("error", "outbound", "SSE connection error");
      };

      eventSource.addEventListener("connection", (event) => {
        addLog("system", "inbound", "Connection event received");
      });

      eventSource.addEventListener("capabilities", (event) => {
        addLog("system", "inbound", "Capabilities received");
      });
    }

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };
  }, [isOpen]);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const addLog = (type: string, direction: string, data: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [
      ...prev.slice(-99),
      { timestamp, type, direction, data },
    ]);
  };

  const clearLogs = () => {
    setLogs([]);
  };

  const togglePanel = () => {
    setIsOpen(!isOpen);
  };

  return (
    <>
      {/* Toggle Button */}
      <button
        onClick={togglePanel}
        style={{
          position: "fixed",
          bottom: "1rem",
          right: "1rem",
          padding: "0.75rem",
          borderRadius: "0.5rem",
          border: "none",
          cursor: "pointer",
          backgroundColor: isOpen ? "#3b82f6" : "#374151",
          color: "white",
          fontSize: "0.875rem",
          boxShadow: "0 4px 6px rgba(0, 0, 0, 0.3)",
          zIndex: 1000,
        }}
      >
        {isOpen ? "Hide Debug" : "Debug MCP"}
      </button>

      {/* Debug Panel */}
      {isOpen && (
        <div
          style={{
            position: "fixed",
            bottom: "5rem",
            right: "1rem",
            width: "500px",
            maxHeight: "70vh",
            backgroundColor: "#1f2937",
            borderRadius: "0.75rem",
            border: "1px solid #374151",
            boxShadow: "0 10px 15px rgba(0, 0, 0, 0.3)",
            zIndex: 1000,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: "1rem",
              borderBottom: "1px solid #374151",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              backgroundColor: "#111827",
            }}
          >
            <div
              style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}
            >
              <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: "600" }}>
                MCP Debug Panel
              </h3>
              <ConnectionBadge status={connectionStatus} />
            </div>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                onClick={clearLogs}
                style={{
                  padding: "0.5rem 0.75rem",
                  borderRadius: "0.375rem",
                  border: "1px solid #4b5563",
                  cursor: "pointer",
                  backgroundColor: "transparent",
                  color: "#9ca3af",
                  fontSize: "0.75rem",
                }}
              >
                Clear
              </button>
              <button
                onClick={() => {
                  addLog(
                    "test",
                    "outbound",
                    JSON.stringify({
                      jsonrpc: "2.0",
                      id: Date.now(),
                      method: "tools/list",
                      params: {},
                    }),
                  );
                }}
                style={{
                  padding: "0.5rem 0.75rem",
                  borderRadius: "0.375rem",
                  border: "none",
                  cursor: "pointer",
                  backgroundColor: "#10b981",
                  color: "white",
                  fontSize: "0.75rem",
                }}
              >
                Send List
              </button>
            </div>
          </div>

          {/* Connection Info */}
          <div
            style={{
              padding: "0.75rem 1rem",
              backgroundColor: "#111827",
              borderBottom: "1px solid #374151",
              fontSize: "0.75rem",
              color: "#9ca3af",
            }}
          >
            <div>
              <strong>Endpoint:</strong> http://localhost:5173/mcp
            </div>
            <div>
              <strong>Type:</strong> SSE (Server-Sent Events)
            </div>
            <div
              style={{
                marginTop: "0.5rem",
                padding: "0.5rem",
                backgroundColor: "#1f2937",
                borderRadius: "0.25rem",
                fontFamily: "monospace",
              }}
            >
              {JSON.stringify(
                {
                  mcpServers: {
                    "anywhere-git": {
                      url: "http://localhost:5173/mcp",
                      type: "sse",
                    },
                  },
                },
                null,
                2,
              )}
            </div>
          </div>

          {/* Logs */}
          <div
            style={{
              flex: 1,
              overflow: "auto",
              padding: "0.5rem",
              backgroundColor: "#0d1117",
            }}
          >
            {logs.length === 0 ? (
              <div
                style={{
                  color: "#6b7280",
                  textAlign: "center",
                  padding: "2rem",
                }}
              >
                Waiting for MCP activity...
                <br />
                <br />
                Make sure your IDE is connected to:
                <br />
                <code style={{ color: "#10b981" }}>
                  http://localhost:5173/mcp
                </code>
              </div>
            ) : (
              logs.map((log, i) => (
                <div
                  key={i}
                  style={{
                    marginBottom: "0.25rem",
                    padding: "0.25rem 0.5rem",
                    borderRadius: "0.25rem",
                    backgroundColor:
                      log.type === "error"
                        ? "#7f1d1d"
                        : log.type === "message"
                          ? "#1e3a5f"
                          : "#1f2937",
                    fontFamily: "monospace",
                    fontSize: "0.7rem",
                  }}
                >
                  <span style={{ color: "#6b7280" }}>[{log.timestamp}]</span>
                  <span
                    style={{
                      color:
                        log.direction === "inbound" ? "#10b981" : "#f59e0b",
                      marginLeft: "0.5rem",
                    }}
                  >
                    {log.direction === "inbound" ? "←" : "→"}
                  </span>
                  <span
                    style={{
                      color:
                        log.type === "error"
                          ? "#ef4444"
                          : log.type === "system"
                            ? "#3b82f6"
                            : "#d1d5db",
                      marginLeft: "0.5rem",
                    }}
                  >
                    {log.data.length > 150
                      ? log.data.substring(0, 150) + "..."
                      : log.data}
                  </span>
                </div>
              ))
            )}
            <div ref={logsEndRef} />
          </div>

          {/* Stats Footer */}
          <div
            style={{
              padding: "0.5rem 1rem",
              borderTop: "1px solid #374151",
              display: "flex",
              justifyContent: "space-between",
              fontSize: "0.75rem",
              color: "#6b7280",
              backgroundColor: "#111827",
            }}
          >
            <span>{logs.length} messages</span>
            <span>
              {connectionStatus === "connected"
                ? "● Connected"
                : "○ Disconnected"}
            </span>
          </div>
        </div>
      )}
    </>
  );
}

// Connection Status Badge Component
function ConnectionBadge({
  status,
}: {
  status: "connected" | "disconnected" | "error";
}) {
  const colors = {
    connected: "#10b981",
    disconnected: "#6b7280",
    error: "#ef4444",
  };

  const labels = {
    connected: "Connected",
    disconnected: "Disconnected",
    error: "Error",
  };

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.5rem",
        padding: "0.25rem 0.75rem",
        borderRadius: "9999px",
        fontSize: "0.75rem",
        fontWeight: "500",
        backgroundColor: colors[status] + "20",
        color: colors[status],
      }}
    >
      <span
        style={{
          width: "6px",
          height: "6px",
          borderRadius: "50%",
          backgroundColor: colors[status],
        }}
      />
      {labels[status]}
    </span>
  );
}

// Mount the app
const container = document.getElementById("root");
if (container) {
  const root = createRoot(container);
  root.render(<App />);
}

export { App };
