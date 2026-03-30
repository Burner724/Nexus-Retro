import { Suspense, lazy } from "react";
import { FileWarning, LoaderCircle } from "lucide-react";
import { EmptyState } from "@/components/ide/chrome.jsx";

const MonacoEditor = lazy(() => import("@monaco-editor/react"));

function beforeMount(monaco) {
  monaco.editor.defineTheme("helix-red-night", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "f87171" },
      { token: "string", foreground: "fca5a5" },
      { token: "comment", foreground: "6b7280", fontStyle: "italic" },
      { token: "number", foreground: "fb923c" }
    ],
    colors: {
      "editor.background": "#06080c",
      "editor.lineHighlightBackground": "#11161f",
      "editorCursor.foreground": "#f97316",
      "editorLineNumber.foreground": "#48505f",
      "editorLineNumber.activeForeground": "#f8fafc",
      "editor.selectionBackground": "#5b1414",
      "editor.inactiveSelectionBackground": "#321212",
      "editorIndentGuide.background1": "#171b22",
      "editorIndentGuide.activeBackground1": "#2b3440"
    }
  });
}

function EditorFallback() {
  return (
    <div className="flex h-full items-center justify-center text-sm text-slate-400">
      <LoaderCircle className="mr-3 h-5 w-5 animate-spin text-red-200" />
      Loading editor
    </div>
  );
}

export default function MonacoEditorPane({ file, onChange }) {
  if (!file) {
    return (
      <EmptyState
        icon={FileWarning}
        title="Open a file to start"
        description="Use the file tree to load source files, inspect the project, and hand context to Planner, Builder, and Critic."
        className="m-4"
      />
    );
  }

  if (file.error) {
    return (
      <EmptyState
        icon={FileWarning}
        title="File unavailable"
        description={file.error}
        className="m-4"
      />
    );
  }

  return (
    <div className="min-h-0 flex-1">
      <Suspense fallback={<EditorFallback />}>
        <MonacoEditor
          beforeMount={beforeMount}
          theme="helix-red-night"
          language={file.language || "plaintext"}
          value={file.content}
          onChange={(value) => onChange(value || "")}
          options={{
            automaticLayout: true,
            fontSize: 13.5,
            fontLigatures: true,
            minimap: { enabled: false },
            roundedSelection: true,
            scrollbar: {
              verticalScrollbarSize: 10,
              horizontalScrollbarSize: 10
            },
            lineNumbersMinChars: 3,
            tabSize: 2,
            wordWrap: "on",
            smoothScrolling: true,
            padding: {
              top: 18,
              bottom: 18
            }
          }}
          loading={<EditorFallback />}
        />
      </Suspense>
    </div>
  );
}
