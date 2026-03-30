import { Dot, FileCode2, X } from "lucide-react";
import { Button } from "@/components/ui/button.jsx";
import { cn } from "@/lib/utils.js";

export default function EditorTabs({ tabs = [], activePath = "", onSelect, onClose, onSave }) {
  if (!tabs.length) {
    return (
      <div className="flex h-14 items-center border-b border-white/6 px-4 text-sm text-slate-500">
        No files open
      </div>
    );
  }

  return (
    <div className="flex h-14 items-stretch gap-2 overflow-x-auto border-b border-white/6 px-3 py-2">
      {tabs.map((tab) => {
        const isActive = tab.path === activePath;

        return (
          <div
            key={tab.path}
            className={cn(
              "group flex min-w-[220px] items-center gap-3 rounded-2xl border px-3 transition",
              isActive
                ? "border-red-400/35 bg-red-500/10 text-red-50"
                : "border-white/8 bg-white/4 text-slate-300 hover:border-white/14 hover:bg-white/7 hover:text-white"
            )}
          >
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left"
              onClick={() => onSelect(tab.path)}
            >
              <FileCode2 className="h-4 w-4 shrink-0" />
              <span className="truncate text-sm">{tab.name || tab.path}</span>
              {tab.dirty ? <Dot className="h-5 w-5 shrink-0 text-orange-300" /> : null}
            </button>

            <div className="flex shrink-0 items-center gap-1">
              {tab.dirty ? (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 rounded-xl"
                  onClick={() => onSave(tab.path)}
                  title={`Save ${tab.path}`}
                >
                  <span className="text-xs font-semibold">S</span>
                </Button>
              ) : null}
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 rounded-xl opacity-70 transition group-hover:opacity-100"
                onClick={() => onClose(tab.path)}
                title={`Close ${tab.path}`}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
