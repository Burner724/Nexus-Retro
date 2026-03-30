import { motion } from "framer-motion";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button.jsx";
import { cn } from "@/lib/utils.js";

const badgeToneClassNames = {
  neutral: "border-white/10 bg-white/5 text-slate-200",
  accent: "border-red-400/30 bg-red-500/10 text-red-100 shadow-[0_0_24px_rgba(248,68,56,0.12)]",
  success: "border-emerald-400/20 bg-emerald-500/10 text-emerald-100",
  warning: "border-amber-400/20 bg-amber-500/10 text-amber-100",
  danger: "border-red-500/30 bg-red-500/12 text-red-100"
};

export function Surface({ className, children }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "panel-shell flex min-h-0 flex-col overflow-hidden rounded-[24px] border border-white/8 bg-[rgba(8,10,14,0.88)]",
        className
      )}
    >
      {children}
    </motion.section>
  );
}

export function SurfaceHeader({ title, subtitle, actions, icon: Icon }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-white/6 px-4 py-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {Icon ? <Icon className="h-4 w-4 text-red-200" /> : null}
          <p className="truncate text-[11px] uppercase tracking-[0.28em] text-slate-500">{title}</p>
        </div>
        {subtitle ? <p className="mt-1 text-sm text-slate-300">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SidebarTabButton({ label, icon: Icon, active, badge, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        "flex items-center justify-between rounded-2xl border px-3 py-2 text-left text-sm transition",
        active
          ? "border-red-400/35 bg-red-500/10 text-red-50"
          : "border-white/8 bg-white/4 text-slate-300 hover:border-white/14 hover:bg-white/7 hover:text-white"
      )}
      {...props}
    >
      <span className="flex items-center gap-2">
        {Icon ? <Icon className="h-4 w-4" /> : null}
        <span>{label}</span>
      </span>
      {badge ? <span className="text-[11px] text-slate-400">{badge}</span> : null}
    </button>
  );
}

export function StatusBadge({ children, tone = "neutral", pulse = false, className }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium uppercase tracking-[0.24em]",
        badgeToneClassNames[tone] || badgeToneClassNames.neutral,
        pulse ? "animate-pulse" : "",
        className
      )}
    >
      {children}
    </span>
  );
}

export function SectionTitle({ children, className }) {
  return (
    <p className={cn("text-[11px] uppercase tracking-[0.28em] text-slate-500", className)}>
      {children}
    </p>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div
      className={cn(
        "flex h-full min-h-[180px] flex-col items-center justify-center rounded-[22px] border border-dashed border-white/10 bg-black/20 px-6 py-8 text-center",
        className
      )}
    >
      {Icon ? <Icon className="h-8 w-8 text-slate-500" /> : null}
      <h3 className="mt-4 text-lg font-medium text-white">{title}</h3>
      {description ? <p className="mt-2 max-w-md text-sm text-slate-400">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ActionButton({ children, busy = false, className, ...props }) {
  return (
    <Button className={cn("rounded-2xl", className)} {...props}>
      {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
      {children}
    </Button>
  );
}

export function StatMeter({ label, value, percent, tone = "red" }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const barClassName =
    tone === "emerald"
      ? "from-emerald-400 to-emerald-300"
      : tone === "amber"
        ? "from-amber-400 to-orange-300"
        : "from-red-500 to-orange-400";

  return (
    <div className="rounded-2xl border border-white/8 bg-black/20 p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs uppercase tracking-[0.24em] text-slate-500">{label}</p>
        <p className="text-sm text-slate-100">{value}</p>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/8">
        <div
          className={cn("h-full rounded-full bg-gradient-to-r transition-[width]", barClassName)}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
