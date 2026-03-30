import { AnimatePresence, motion } from "framer-motion";
import { useId } from "react";
import MarkdownContent from "./components/renderers/MarkdownContent.jsx";

const fadeUp = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] }
};

export function Icon({ name, className = "" }) {
  const paths = {
    radar: (
      <>
        <path d="M12 3a9 9 0 1 0 9 9" />
        <path d="M12 8a4 4 0 1 0 4 4" />
        <path d="m12 12 7-7" />
      </>
    ),
    chat: <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H10l-4 4v-4H6.5A2.5 2.5 0 0 1 4 13.5z" />,
    chip: (
      <>
        <rect x="7" y="7" width="10" height="10" rx="2" />
        <path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" />
      </>
    ),
    memory: <path d="M7 5.5A2.5 2.5 0 0 1 9.5 3h5A2.5 2.5 0 0 1 17 5.5V20l-5-3-5 3z" />,
    bolt: <path d="M13 2 5 13h5l-1 9 8-11h-5z" />,
    network: (
      <>
        <circle cx="6" cy="12" r="2.5" />
        <circle cx="18" cy="6" r="2.5" />
        <circle cx="18" cy="18" r="2.5" />
        <path d="M8.4 11.1 15.5 7.1M8.4 12.9l7.1 4" />
      </>
    ),
    terminal: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2.5" />
        <path d="m7 10 3 2-3 2M13 15h4" />
      </>
    ),
    monitor: (
      <>
        <rect x="3" y="4" width="18" height="12" rx="2.5" />
        <path d="M8 20h8M12 16v4" />
      </>
    ),
    launch: (
      <>
        <path d="M7 17 17 7" />
        <path d="M9 7h8v8" />
      </>
    ),
    vision: (
      <>
        <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    note: (
      <>
        <path d="M7 3h7l4 4v14H7z" />
        <path d="M14 3v4h4M10 12h6M10 16h6" />
      </>
    ),
    send: (
      <>
        <path d="M21 3 9 15" />
        <path d="m21 3-7 18-5-6-6-5z" />
      </>
    ),
    chevron: <path d="m9 6 6 6-6 6" />
  };

  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.chat}
    </svg>
  );
}

export function SectionBadge({ children, tone = "default", pulse = false }) {
  const toneClass =
    tone === "hot"
      ? "border-red-400/40 bg-red-500/12 text-red-100"
      : tone === "live"
        ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-100"
        : "border-white/10 bg-white/6 text-slate-200";

  return (
    <motion.span
      layout
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] uppercase tracking-[0.28em] ${toneClass}`}
      animate={pulse ? { boxShadow: ["0 0 0 rgba(248,68,56,0)", "0 0 24px rgba(248,68,56,0.22)", "0 0 0 rgba(248,68,56,0)"] } : undefined}
      transition={pulse ? { duration: 2.4, repeat: Infinity, ease: "easeInOut" } : undefined}
    >
      {pulse ? <span className="h-2 w-2 rounded-full bg-current opacity-90" /> : null}
      {children}
    </motion.span>
  );
}

export function PortalButton({ item, active, onClick }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.96 }}
      className={`portal-button ${active ? "portal-button-active" : ""}`}
      title={item.label}
    >
      <Icon name={item.icon} className="h-4 w-4" />
      <span>{item.label}</span>
    </motion.button>
  );
}

export function SidebarNavButton({ item, active, onClick }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ x: 4 }}
      whileTap={{ scale: 0.98 }}
      className={`nav-item ${active ? "nav-item-active" : ""}`}
    >
      <div className="nav-item-icon">
        <Icon name={item.icon} className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white">{item.label}</p>
        <p className="mt-1 text-xs text-slate-400">{item.description}</p>
      </div>
    </motion.button>
  );
}

export function MetricCard({ label, value, tone = "default" }) {
  return (
    <motion.div layout {...fadeUp} className={`metric-card ${tone === "hot" ? "metric-card-hot" : ""}`}>
      <p className="text-[11px] uppercase tracking-[0.28em] text-slate-500">{label}</p>
      <p className="mt-3 text-sm font-medium leading-6 text-white">{value}</p>
    </motion.div>
  );
}

export function PromptChip({ children, onClick }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/6 px-3 py-2 text-left text-xs text-slate-200 transition hover:border-red-400/35 hover:bg-white/10"
    >
      <Icon name="launch" className="h-3.5 w-3.5 text-red-300" />
      <span>{children}</span>
    </motion.button>
  );
}

export function StatusOrb({ busy }) {
  return (
    <div className={`status-orb ${busy ? "status-orb-busy" : "status-orb-ready"}`}>
      <span />
      <span />
      <span />
    </div>
  );
}

export function ActionButton({ children, onClick, disabled = false, icon, tone = "ghost" }) {
  const toneClass =
    tone === "primary"
      ? "border-red-400/40 bg-gradient-to-r from-red-500 to-orange-400 text-black shadow-[0_14px_40px_rgba(248,68,56,0.28)]"
      : "border-white/10 bg-white/6 text-slate-100 hover:border-red-400/35 hover:bg-white/10";

  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      whileHover={disabled ? undefined : { y: -2 }}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-medium transition ${toneClass} ${
        disabled ? "cursor-not-allowed opacity-50" : ""
      }`}
    >
      {icon ? <Icon name={icon} className="h-4 w-4" /> : null}
      {children}
    </motion.button>
  );
}

export function ChatBubble({ message }) {
  const assistant = message.role === "helix";
  const bubbleClass = assistant
    ? "border border-white/8 bg-[#121317]/90 text-slate-100"
    : "border border-red-400/25 bg-gradient-to-br from-red-500/90 via-red-400/85 to-orange-300/80 text-black";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className={`flex ${assistant ? "justify-start" : "justify-end"}`}
    >
      <article className={`max-w-[88%] rounded-[28px] px-5 py-4 shadow-[0_24px_50px_rgba(0,0,0,0.28)] ${bubbleClass}`}>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[11px] uppercase tracking-[0.28em] opacity-70">
            {assistant ? "Helix AI" : "Operator"}
          </span>
          <span className="text-[11px] opacity-70">{message.meta}</span>
        </div>
        <div className="markdown-shell mt-3 text-sm leading-7">
          <MarkdownContent>{message.text}</MarkdownContent>
        </div>
      </article>
    </motion.div>
  );
}

export function ToggleCard({ label, description, checked, onChange }) {
  return (
    <motion.button
      type="button"
      onClick={onChange}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      className={`rounded-[24px] border px-4 py-4 text-left transition ${
        checked
          ? "border-red-400/50 bg-red-500/10 shadow-[0_16px_38px_rgba(248,68,56,0.16)]"
          : "border-white/10 bg-black/35 hover:border-white/18"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white">{label}</p>
          <p className="mt-2 text-xs leading-5 text-slate-400">{description}</p>
        </div>
        <div className={`toggle-pill ${checked ? "toggle-pill-on" : ""}`}>
          <span />
        </div>
      </div>
    </motion.button>
  );
}

export function ModeButton({ active, onClick, children }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      className={`rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
        active
          ? "border-red-400/45 bg-red-500/12 text-red-100 shadow-[0_12px_30px_rgba(248,68,56,0.14)]"
          : "border-white/10 bg-black/35 text-slate-200 hover:border-white/18"
      }`}
    >
      {children}
    </motion.button>
  );
}

export function ActionTile({ action, active, disabled, onClick }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      whileHover={disabled ? undefined : { y: -3 }}
      whileTap={disabled ? undefined : { scale: 0.985 }}
      className={`rounded-[24px] border p-4 text-left transition ${
        active
          ? "border-red-400/45 bg-red-500/12"
          : "border-white/10 bg-black/35 hover:border-red-400/30 hover:bg-white/7"
      } ${disabled && !active ? "cursor-not-allowed opacity-60" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white">{active ? "Running..." : action.label}</p>
          <p className="mt-2 text-xs leading-5 text-slate-400">{action.summary}</p>
        </div>
        <Icon name="launch" className="h-4 w-4 text-red-300" />
      </div>
      <p className="mt-4 text-[11px] uppercase tracking-[0.28em] text-red-200/65">Module {action.id}</p>
    </motion.button>
  );
}

export function BrainCard({ brain }) {
  return (
    <motion.article layout {...fadeUp} className="rounded-[24px] border border-white/10 bg-black/35 px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white">{brain.label}</p>
          <p className="mt-1 text-xs uppercase tracking-[0.25em] text-slate-500">{brain.role}</p>
        </div>
        <SectionBadge tone={brain.role === "judge" ? "hot" : "default"}>{brain.model}</SectionBadge>
      </div>
      <p className="mt-3 text-sm leading-6 text-slate-300">{brain.persona}</p>
    </motion.article>
  );
}

export function ConsoleLine({ line }) {
  const levelClass =
    line.level === "error" ? "text-red-300" : line.level === "system" ? "text-cyan-200" : "text-slate-200";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      className="rounded-2xl border border-white/8 bg-black/35 px-3 py-2"
    >
      <span className="mr-3 text-red-300/80">{line.timestamp}</span>
      <span className={levelClass}>{line.text}</span>
    </motion.div>
  );
}

export function CollapsiblePanel({ title, subtitle, badge, isOpen, onToggle, children }) {
  return (
    <section className="panel-shell-soft overflow-hidden">
      <button type="button" onClick={onToggle} className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-slate-500">{title}</p>
          <p className="mt-2 text-sm text-slate-200">{subtitle}</p>
        </div>
        <div className="flex items-center gap-3">
          {badge ? <SectionBadge tone="default">{badge}</SectionBadge> : null}
          <motion.span animate={{ rotate: isOpen ? 90 : 0 }} transition={{ duration: 0.2 }}>
            <Icon name="chevron" className="h-4 w-4 text-slate-400" />
          </motion.span>
        </div>
      </button>

      <AnimatePresence initial={false}>
        {isOpen ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-white/8 px-4 pb-4 pt-4">{children}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}

export function VerticalHelix() {
  const uid = useId().replace(/:/g, "");
  const frontRibbon = `${uid}-front-ribbon`;
  const backRibbon = `${uid}-back-ribbon`;
  const bridgeRibbon = `${uid}-bridge-ribbon`;
  const nodeHot = `${uid}-node-hot`;
  const nodeCool = `${uid}-node-cool`;
  const outerGlow = `${uid}-outer-glow`;
  const innerGlow = `${uid}-inner-glow`;
  const rows = [44, 100, 156, 212, 268, 324];
  const frontPath =
    "M64 34C110 68 150 68 196 34C150 98 110 98 64 156C110 212 150 212 196 268C150 324 110 324 64 346";
  const backPath =
    "M196 34C150 68 110 68 64 34C110 98 150 98 196 156C150 212 110 212 64 268C110 324 150 324 196 346";

  return (
    <svg viewBox="0 0 260 380" className="h-full w-full" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={frontRibbon} x1="48" y1="28" x2="208" y2="348" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffe4ea" />
          <stop offset="0.22" stopColor="#fb4b38" />
          <stop offset="0.58" stopColor="#f97316" />
          <stop offset="1" stopColor="#fecdd3" />
        </linearGradient>
        <linearGradient id={backRibbon} x1="208" y1="28" x2="52" y2="348" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5b1822" />
          <stop offset="0.45" stopColor="#18080b" />
          <stop offset="1" stopColor="#a3292d" />
        </linearGradient>
        <linearGradient id={bridgeRibbon} x1="72" y1="44" x2="188" y2="324" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff1f2" stopOpacity="0.95" />
          <stop offset="0.55" stopColor="#fecdd3" stopOpacity="0.78" />
          <stop offset="1" stopColor="#fca5a5" stopOpacity="0.55" />
        </linearGradient>
        <radialGradient id={nodeHot} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#fff8fb" />
          <stop offset="48%" stopColor="#ffd0da" />
          <stop offset="100%" stopColor="#fb4b38" />
        </radialGradient>
        <radialGradient id={nodeCool} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#fff7ed" />
          <stop offset="54%" stopColor="#fdba74" />
          <stop offset="100%" stopColor="#f97316" />
        </radialGradient>
        <filter id={outerGlow} x="-30%" y="-20%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={innerGlow} x="-30%" y="-20%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>

      <ellipse cx="130" cy="356" rx="82" ry="18" fill="#020304" opacity="0.88" />
      <ellipse cx="130" cy="350" rx="72" ry="14" fill="#fb4b38" opacity="0.12" filter={`url(#${innerGlow})`} />
      <path d={backPath} stroke="#12060b" strokeOpacity="0.92" strokeWidth="18" strokeLinecap="round" filter={`url(#${innerGlow})`} />
      <path d={backPath} stroke={`url(#${backRibbon})`} strokeWidth="12" strokeLinecap="round" />
      <path d={backPath} stroke="#fbcfe8" strokeOpacity="0.18" strokeWidth="3.2" strokeLinecap="round" />
      <path d={frontPath} stroke="#1d090f" strokeOpacity="0.96" strokeWidth="22" strokeLinecap="round" filter={`url(#${innerGlow})`} />
      <path d={frontPath} stroke={`url(#${frontRibbon})`} strokeWidth="14" strokeLinecap="round" filter={`url(#${outerGlow})`} />
      <path d={frontPath} stroke="#fff4f7" strokeOpacity="0.42" strokeWidth="3.8" strokeLinecap="round" />
      <path d="M130 28V350" stroke="#fff" strokeOpacity="0.07" strokeWidth="2" />

      {rows.map((y, index) => (
        <g key={y}>
          <line
            x1={index % 2 === 0 ? 72 : 188}
            y1={y}
            x2={index % 2 === 0 ? 188 : 72}
            y2={y}
            stroke={`url(#${bridgeRibbon})`}
            strokeWidth="4.4"
            strokeLinecap="round"
            opacity="0.88"
          />
          <ellipse cx={index % 2 === 0 ? 72 : 188} cy={y + 8} rx="17" ry="7" fill="#12060b" opacity="0.56" />
          <ellipse cx={index % 2 === 0 ? 188 : 72} cy={y + 8} rx="15" ry="6" fill="#12060b" opacity="0.4" />
          <circle cx={index % 2 === 0 ? 72 : 188} cy={y} r="13" fill={`url(#${nodeHot})`} opacity="0.32" filter={`url(#${outerGlow})`} />
          <circle cx={index % 2 === 0 ? 188 : 72} cy={y} r="12" fill={`url(#${nodeCool})`} opacity="0.28" filter={`url(#${outerGlow})`} />
          <circle cx={index % 2 === 0 ? 72 : 188} cy={y} r="10.5" fill={`url(#${nodeHot})`} />
          <circle cx={index % 2 === 0 ? 188 : 72} cy={y} r="8.5" fill={`url(#${nodeCool})`} />
          <circle cx={index % 2 === 0 ? 68.5 : 184.5} cy={y - 3.2} r="3" fill="#fff7fb" opacity="0.8" />
          <circle cx={index % 2 === 0 ? 185.5 : 69.5} cy={y - 2.6} r="2.4" fill="#fff7ed" opacity="0.7" />
        </g>
      ))}
    </svg>
  );
}

export function CompactHelix() {
  return (
    <div className="compact-helix-shell">
      <div className="compact-helix-aura" />
      <div className="compact-helix-spin">
        <VerticalHelix />
      </div>
    </div>
  );
}

export function joinPair(left, right) {
  if (!left && !right) return "";
  if (!left) return right;
  if (!right) return left;
  return `${left} / ${right}`;
}
