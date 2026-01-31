/**
 * File Tree Component
 * Displays file hierarchy from the Git repository
 */

import { useState, useMemo } from "react";

export interface FileNode {
  name: string;
  path: string;
  type: "file" | "dir";
  children?: FileNode[];
}

export interface FileTreeProps {
  files: FileNode[];
  onSelectFile: (path: string) => void;
  selectedFile?: string;
  className?: string;
}

/**
 * Build file tree from flat list of file paths
 */
function buildFileTree(filePaths: string[]): FileNode[] {
  const root: FileNode[] = [];
  const nodeMap = new Map<string, FileNode>();

  // Sort paths for consistent ordering
  const sortedPaths = filePaths.sort();

  for (const path of sortedPaths) {
    const parts = path.split("/");
    let currentPath = "";
    let currentChildren = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      currentPath = currentPath ? `${currentPath}/${part}` : part;

      let node = nodeMap.get(currentPath);

      if (!node) {
        const isDir = i < parts.length - 1;
        node = {
          name: part,
          path: currentPath,
          type: isDir ? "dir" : "file",
          children: isDir ? [] : undefined,
        };
        nodeMap.set(currentPath, node);
        currentChildren.push(node);
      }

      if (node.type === "dir" && node.children) {
        currentChildren = node.children;
      }
    }
  }

  return root;
}

/**
 * Sort file tree: directories first, then files alphabetically
 */
function sortFileTree(nodes: FileNode[]): FileNode[] {
  return nodes.sort((a, b) => {
    // Directories come before files
    if (a.type !== b.type) {
      return a.type === "dir" ? -1 : 1;
    }
    // Same type, sort alphabetically
    return a.name.localeCompare(b.name);
  });
}

interface FileTreeNodeProps {
  node: FileNode;
  onSelectFile: (path: string) => void;
  selectedFile?: string;
  depth?: number;
}

function FileTreeNode({
  node,
  onSelectFile,
  selectedFile,
  depth = 0,
}: FileTreeNodeProps) {
  const [isExpanded, setIsExpanded] = useState(depth < 2); // Auto-expand first 2 levels
  const isSelected = node.path === selectedFile;

  const handleClick = () => {
    if (node.type === "dir") {
      setIsExpanded(!isExpanded);
    } else {
      onSelectFile(node.path);
    }
  };

  const hasChildren = node.children && node.children.length > 0;

  return (
    <div className="select-none">
      <div
        className={`
          flex items-center gap-1 px-2 py-1 cursor-pointer
          ${isSelected ? "bg-blue-100 text-blue-700" : "hover:bg-gray-100"}
          ${depth > 0 ? "ml-4" : ""}
        `}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={handleClick}
      >
        {hasChildren && (
          <span className="text-gray-400 text-xs">
            {isExpanded ? "▼" : "▶"}
          </span>
        )}
        {!hasChildren && <span className="w-3" />}
        <span className="text-sm">
          {node.type === "dir" ? "📁 " : "📄 "}
          {node.name}
        </span>
      </div>

      {isExpanded && hasChildren && node.children && (
        <div>
          {sortFileTree(node.children).map((child) => (
            <FileTreeNode
              key={child.path}
              node={child}
              onSelectFile={onSelectFile}
              selectedFile={selectedFile}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function FileTree({
  files,
  onSelectFile,
  selectedFile,
  className = "",
}: FileTreeProps) {
  const tree = useMemo(() => {
    const paths = files.filter((f) => f.type === "file").map((f) => f.path);
    const built = buildFileTree(paths);
    return sortFileTree(built);
  }, [files]);

  if (files.length === 0) {
    return (
      <div className={`p-4 text-gray-500 text-sm ${className}`}>
        No files loaded
      </div>
    );
  }

  return (
    <div className={`border rounded-lg bg-white overflow-auto ${className}`}>
      <div className="p-2 border-b bg-gray-50">
        <span className="text-xs font-medium text-gray-600">Files</span>
      </div>
      <div className="py-1">
        {tree.map((node) => (
          <FileTreeNode
            key={node.path}
            node={node}
            onSelectFile={onSelectFile}
            selectedFile={selectedFile}
          />
        ))}
      </div>
    </div>
  );
}
