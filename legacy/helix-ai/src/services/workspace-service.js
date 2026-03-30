import fs from "node:fs";
import path from "node:path";

const IGNORED_DIRECTORIES = new Set([
  ".git",
  ".idea",
  ".next",
  ".turbo",
  "coverage",
  "dist",
  "dist-electron",
  "node_modules",
  "packages",
  "vendor"
]);

const TEXT_EXTENSIONS = new Set([
  ".bat",
  ".c",
  ".cc",
  ".cmd",
  ".conf",
  ".cpp",
  ".cs",
  ".css",
  ".csv",
  ".env",
  ".gitignore",
  ".graphql",
  ".h",
  ".html",
  ".ini",
  ".java",
  ".js",
  ".json",
  ".jsx",
  ".log",
  ".lua",
  ".md",
  ".mjs",
  ".ps1",
  ".py",
  ".rb",
  ".rs",
  ".scss",
  ".sh",
  ".sql",
  ".svg",
  ".toml",
  ".tsx",
  ".ts",
  ".txt",
  ".xml",
  ".yaml",
  ".yml"
]);

const LANGUAGE_BY_EXTENSION = {
  ".bat": "bat",
  ".cmd": "bat",
  ".css": "css",
  ".cs": "csharp",
  ".html": "html",
  ".java": "java",
  ".js": "javascript",
  ".json": "json",
  ".jsx": "javascript",
  ".md": "markdown",
  ".mjs": "javascript",
  ".ps1": "powershell",
  ".py": "python",
  ".rs": "rust",
  ".scss": "scss",
  ".sh": "shell",
  ".sql": "sql",
  ".svg": "xml",
  ".toml": "toml",
  ".tsx": "typescript",
  ".ts": "typescript",
  ".xml": "xml",
  ".yaml": "yaml",
  ".yml": "yaml"
};

const PREFERRED_INITIAL_FILES = [
  "README.md",
  "app/src/App.jsx",
  "app/src/main.jsx",
  "src/cli.js",
  "package.json"
];

function isInsideWorkspace(root, targetPath) {
  const relative = path.relative(root, targetPath);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function readDirectoryEntries(directoryPath) {
  return fs
    .readdirSync(directoryPath, { withFileTypes: true })
    .filter((entry) => !shouldIgnoreWorkspaceName(entry.name))
    .sort((left, right) => {
      if (left.isDirectory() && !right.isDirectory()) return -1;
      if (!left.isDirectory() && right.isDirectory()) return 1;
      return left.name.localeCompare(right.name);
    });
}

function createDirectoryNode(root, absolutePath, depth, state, maxDepth) {
  const relativePath = toWorkspaceRelativePath(root, absolutePath);
  const node = {
    name: path.basename(absolutePath),
    path: relativePath,
    type: "directory",
    children: []
  };

  if (depth >= maxDepth || state.count >= state.maxEntries) {
    return node;
  }

  for (const entry of readDirectoryEntries(absolutePath)) {
    if (state.count >= state.maxEntries) break;

    const childAbsolute = path.join(absolutePath, entry.name);
    if (entry.isDirectory()) {
      state.count += 1;
      node.children.push(createDirectoryNode(root, childAbsolute, depth + 1, state, maxDepth));
      continue;
    }

    if (!isTextFilePath(childAbsolute)) {
      continue;
    }

    state.count += 1;
    node.children.push({
      name: entry.name,
      path: toWorkspaceRelativePath(root, childAbsolute),
      type: "file",
      language: guessLanguageId(entry.name)
    });
  }

  return node;
}

export function shouldIgnoreWorkspaceName(name) {
  return IGNORED_DIRECTORIES.has(name);
}

export function resolveWorkspaceRoot(basePath = process.cwd()) {
  return path.resolve(basePath);
}

export function resolveWorkspacePath(workspaceRoot, relativePath = ".") {
  const root = resolveWorkspaceRoot(workspaceRoot);
  const resolved = path.resolve(root, relativePath);

  if (!isInsideWorkspace(root, resolved)) {
    throw new Error(`Path is outside the workspace: ${relativePath}`);
  }

  return resolved;
}

export function toWorkspaceRelativePath(workspaceRoot, targetPath) {
  const root = resolveWorkspaceRoot(workspaceRoot);
  const resolved = path.resolve(targetPath);
  const relative = path.relative(root, resolved);
  return relative ? relative.split(path.sep).join("/") : ".";
}

export function guessLanguageId(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  return LANGUAGE_BY_EXTENSION[extension] || "plaintext";
}

export function isTextFilePath(filePath) {
  const extension = path.extname(filePath).toLowerCase();

  if (TEXT_EXTENSIONS.has(extension)) {
    return true;
  }

  if (!extension) {
    return true;
  }

  return false;
}

export function readWorkspaceFile(workspaceRoot, relativePath, { maxBytes = 400_000 } = {}) {
  const absolutePath = resolveWorkspacePath(workspaceRoot, relativePath);

  if (!fs.existsSync(absolutePath)) {
    throw new Error(`File not found: ${relativePath}`);
  }

  const stat = fs.statSync(absolutePath);
  if (!stat.isFile()) {
    throw new Error(`Not a file: ${relativePath}`);
  }

  if (stat.size > maxBytes) {
    throw new Error(`File is too large to open safely (${stat.size} bytes).`);
  }

  const buffer = fs.readFileSync(absolutePath);
  if (buffer.includes(0)) {
    throw new Error(`Binary files are not supported in the editor: ${relativePath}`);
  }

  return {
    path: toWorkspaceRelativePath(workspaceRoot, absolutePath),
    absolutePath,
    content: buffer.toString("utf8"),
    size: stat.size,
    modifiedAt: stat.mtime.toISOString(),
    language: guessLanguageId(relativePath)
  };
}

export function writeWorkspaceFile(workspaceRoot, relativePath, content) {
  const absolutePath = resolveWorkspacePath(workspaceRoot, relativePath);
  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
  fs.writeFileSync(absolutePath, String(content ?? ""), "utf8");
  const stat = fs.statSync(absolutePath);

  return {
    path: toWorkspaceRelativePath(workspaceRoot, absolutePath),
    absolutePath,
    size: stat.size,
    modifiedAt: stat.mtime.toISOString(),
    language: guessLanguageId(relativePath)
  };
}

export function listWorkspaceTree(
  workspaceRoot,
  { maxDepth = 4, maxEntries = 500 } = {}
) {
  const root = resolveWorkspaceRoot(workspaceRoot);
  const state = { count: 0, maxEntries };
  return readDirectoryEntries(root)
    .map((entry) => {
      const absolutePath = path.join(root, entry.name);

      if (entry.isDirectory()) {
        state.count += 1;
        return createDirectoryNode(root, absolutePath, 1, state, maxDepth);
      }

      if (!isTextFilePath(absolutePath)) {
        return null;
      }

      state.count += 1;
      return {
        name: entry.name,
        path: toWorkspaceRelativePath(root, absolutePath),
        type: "file",
        language: guessLanguageId(entry.name)
      };
    })
    .filter(Boolean);
}

export function collectWorkspaceFiles(
  workspaceRoot,
  { maxFiles = 1000 } = {}
) {
  const root = resolveWorkspaceRoot(workspaceRoot);
  const files = [];

  function walk(directoryPath) {
    if (files.length >= maxFiles) return;

    for (const entry of readDirectoryEntries(directoryPath)) {
      if (files.length >= maxFiles) break;

      const absolutePath = path.join(directoryPath, entry.name);
      if (entry.isDirectory()) {
        walk(absolutePath);
        continue;
      }

      if (!isTextFilePath(absolutePath)) {
        continue;
      }

      files.push(toWorkspaceRelativePath(root, absolutePath));
    }
  }

  walk(root);
  return files;
}

export function getWorkspaceSnapshot(workspaceRoot) {
  const root = resolveWorkspaceRoot(workspaceRoot);
  const files = collectWorkspaceFiles(root, { maxFiles: 1200 });

  return {
    rootPath: root,
    rootName: path.basename(root),
    totalFiles: files.length,
    sampleFiles: files.slice(0, 24)
  };
}

export function findInitialWorkspaceFile(workspaceRoot) {
  const root = resolveWorkspaceRoot(workspaceRoot);

  for (const relativePath of PREFERRED_INITIAL_FILES) {
    const absolutePath = path.join(root, relativePath);
    if (fs.existsSync(absolutePath)) {
      return relativePath;
    }
  }

  return collectWorkspaceFiles(root, { maxFiles: 300 }).find(Boolean) || "";
}
