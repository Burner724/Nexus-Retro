/**
 * SystemCard keeps per-system browsing and install actions in one reusable tile.
 * It is used by both the home dashboard and the dedicated systems page.
 */
import { Download, LibraryBig, Shield } from "lucide-react";
import { statusTone } from "../utils/ui-formatters.js";

export default function SystemCard({ system, onInstallCore, onOpenSystem }) {
  const systemLabel = system?.label || "Unknown System";
  const systemId = system?.id || "unknown";
  const systemShortLabel = system?.shortLabel || systemId.toUpperCase();
  const biosStatus = system?.biosStatus || "not required";
  const coreInstalled = Boolean(system?.coreInstalled);
  const gameCount = Number(system?.gameCount || 0);
  const description = system?.description || "Console profile ready for browsing and setup.";
  const openSystem = () => onOpenSystem(systemId);
  const stopPropagation = (event, action) => {
    event.stopPropagation();
    action();
  };

  return (
    <article
      className="system-card"
      style={{ "--system-accent": system?.accent || "var(--accent)" }}
      onClick={openSystem}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openSystem();
        }
      }}
    >
      <div className="system-card-head">
        <div>
          <span className="eyebrow">{systemShortLabel}</span>
          <h3>{systemLabel}</h3>
        </div>
      </div>

      <div className="system-facts">
        <span className={`status-chip status-${statusTone(coreInstalled ? "installed" : "missing")}`}>
          <Download size={14} />
          {coreInstalled ? "Core ready" : "Core missing"}
        </span>
        <span className={`status-chip status-${statusTone(biosStatus)}`}>
          <Shield size={14} />
          {biosStatus}
        </span>
        <span className="status-chip status-neutral">
          <LibraryBig size={14} />
          {gameCount} games
        </span>
      </div>

      <p>{description}</p>

      <div className="system-card-footer">
        <div className="system-card-summary">
          <strong>{coreInstalled ? system?.coreName : "Core missing"}</strong>
          <span>
            {coreInstalled
              ? "Browse the shelf or refresh the core install."
              : "Install the core to unlock this system."}
          </span>
        </div>
        <div className="button-row">
          <button className="ghost-button" onClick={(event) => stopPropagation(event, openSystem)}>
            View
          </button>
          <button className="primary-button" onClick={(event) => stopPropagation(event, () => onInstallCore(systemId))}>
            {coreInstalled ? "Reinstall Core" : "Install Core"}
          </button>
        </div>
      </div>
    </article>
  );
}
