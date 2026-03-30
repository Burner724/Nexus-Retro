import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

function CodeRenderer({ inline, className, children, ...props }) {
  const [syntaxModule, setSyntaxModule] = useState(null);
  const match = /language-(\w+)/.exec(className || "");
  const code = String(children).replace(/\n$/, "");

  useEffect(() => {
    let active = true;

    if (!match) {
      return undefined;
    }

    Promise.all([
      import("react-syntax-highlighter"),
      import("react-syntax-highlighter/dist/esm/styles/prism")
    ])
      .then(([syntax, styles]) => {
        if (!active) return;
        setSyntaxModule({
          SyntaxHighlighter: syntax.Prism,
          style: styles.oneDark
        });
      })
      .catch(() => {
        if (!active) return;
        setSyntaxModule({ SyntaxHighlighter: null, style: null });
      });

    return () => {
      active = false;
    };
  }, [className]);

  if (inline || !match) {
    return (
      <code
        className="rounded-md bg-black/30 px-1.5 py-0.5 text-[0.92em] text-red-100"
        {...props}
      >
        {children}
      </code>
    );
  }

  if (!syntaxModule?.SyntaxHighlighter) {
    return (
      <pre className="overflow-x-auto rounded-2xl border border-white/8 bg-[#030712d1] p-4">
        <code {...props}>{code}</code>
      </pre>
    );
  }

  const { SyntaxHighlighter, style } = syntaxModule;

  return (
    <SyntaxHighlighter
      style={style}
      language={match[1]}
      PreTag="div"
      customStyle={{
        margin: 0,
        borderRadius: "16px",
        background: "rgba(3, 7, 18, 0.82)",
        border: "1px solid rgba(255,255,255,0.08)"
      }}
      {...props}
    >
      {code}
    </SyntaxHighlighter>
  );
}

export default function MarkdownContent({ children }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        code: CodeRenderer,
        p({ children }) {
          return <p className="mb-3 last:mb-0">{children}</p>;
        },
        ul({ children }) {
          return <ul className="mb-3 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>;
        },
        ol({ children }) {
          return <ol className="mb-3 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>;
        },
        a({ href, children }) {
          return (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-red-200 underline decoration-red-400/50 underline-offset-4"
            >
              {children}
            </a>
          );
        }
      }}
    >
      {children}
    </ReactMarkdown>
  );
}
