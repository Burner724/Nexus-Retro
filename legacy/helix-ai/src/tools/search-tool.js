import fs from "node:fs";
import { collectWorkspaceFiles, guessLanguageId, resolveWorkspacePath } from "../services/workspace-service.js";

function tokenize(value) {
  return String(value || "")
    .toLowerCase()
    .split(/[^a-z0-9_./-]+/)
    .filter(Boolean);
}

export function searchWorkspaceTool(workspaceRoot, query, { maxResults = 40 } = {}) {
  const terms = tokenize(query).slice(0, 8);
  if (!terms.length) {
    return [];
  }

  const results = [];
  const files = collectWorkspaceFiles(workspaceRoot, { maxFiles: 800 });

  for (const relativePath of files) {
    if (results.length >= maxResults) break;

    const pathScore = terms.reduce(
      (score, term) => score + (relativePath.toLowerCase().includes(term) ? 3 : 0),
      0
    );

    if (pathScore > 0) {
      results.push({
        type: "path",
        path: relativePath,
        language: guessLanguageId(relativePath),
        line: 0,
        excerpt: relativePath,
        score: pathScore
      });
    }

    const absolutePath = resolveWorkspacePath(workspaceRoot, relativePath);
    const stat = fs.statSync(absolutePath);
    if (stat.size > 180_000) {
      continue;
    }

    const content = fs.readFileSync(absolutePath, "utf8");
    const lines = content.split(/\r?\n/);

    for (let index = 0; index < lines.length; index += 1) {
      if (results.length >= maxResults) break;

      const line = lines[index];
      const lowered = line.toLowerCase();
      let lineScore = 0;

      for (const term of terms) {
        if (lowered.includes(term)) {
          lineScore += 1;
        }
      }

      if (lineScore > 0) {
        results.push({
          type: "content",
          path: relativePath,
          language: guessLanguageId(relativePath),
          line: index + 1,
          excerpt: line.trim().slice(0, 180),
          score: lineScore
        });
      }
    }
  }

  return results
    .sort((left, right) => right.score - left.score || left.path.localeCompare(right.path))
    .slice(0, maxResults);
}
