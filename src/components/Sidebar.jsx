/**
 * Sidebar holds the persistent app-level navigation for Nexus Retro.
 * The grouped sections mirror emulator front-end navigation without hiding core actions.
 */
import { Radio } from "lucide-react";
import { SIDEBAR_SECTIONS } from "../utils/navigation.js";

export default function Sidebar({ page, onNavigate, runtime, coreProgress }) {
  return (
    <aside className="sidebar-shell">
      <div className="sidebar-hero">
        <div className="brand-mark">
          <span>N</span>
        </div>
        <div className="sidebar-brand-copy">
          <span className="eyebrow">Nexus</span>
          <h1>Retro</h1>
          <p>Guide rail</p>
        </div>
      </div>

      <div className="runtime-banner">
        <span className="eyebrow">Session</span>
        <div className="runtime-pill">
          <Radio size={16} />
          <div>
            <strong>{runtime?.bridgeMode === "native" ? "Native" : "Preview"}</strong>
            <span>{runtime?.game?.title || "No active game"}</span>
          </div>
        </div>
      </div>

      <nav className="nav-stack" aria-label="Primary">
        {SIDEBAR_SECTIONS.map((section) => (
          <div key={section.label} className="guide-section">
            <div className="guide-section-head">
              <span className="guide-section-label">{section.label}</span>
            </div>
            <div className="nav-section-grid">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    className={`nav-button ${page === item.id ? "nav-button-active" : ""}`.trim()}
                    onClick={() => onNavigate(item.id)}
                  >
                    <span className="nav-button-icon">
                      <Icon size={18} />
                    </span>
                    <span className="nav-button-copy">
                      <strong>{item.label}</strong>
                      <small>{page === item.id ? "Active" : "Open"}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="sidebar-footer-card">
        <span className="eyebrow">Core</span>
        <Radio size={16} />
        <p>{coreProgress?.message || "Idle"}</p>
      </div>
    </aside>
  );
}
