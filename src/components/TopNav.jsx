/**
 * TopNav owns the command ribbon and quick actions at the top of the app shell.
 * It keeps navigation, scan actions, and launch actions together in one place.
 */
import { FolderOpen, PlayCircle, RefreshCcw } from "lucide-react";

export default function TopNav({
  productName,
  pageTitle,
  statusMessage,
  commandTabs,
  currentPage,
  onNavigate,
  onOpenRom,
  onRescan,
  selectedGame,
  onLaunchSelected
}) {
  return (
    <header className="topbar-shell">
      <div className="topbar-banner">
        <div className="topbar-copy">
          <div>
            <span className="eyebrow">{productName}</span>
            <h2>{pageTitle}</h2>
            <span className="topbar-status">{statusMessage}</span>
          </div>
          <div className="topbar-meta">
            <span className="chip">Console mode</span>
            <span className="chip">{selectedGame?.resumeAvailable ? "Resume ready" : "Browse ready"}</span>
          </div>
        </div>

        <div className="topbar-focus">
          <span className="eyebrow">Focus</span>
          <strong>{selectedGame?.title || "Library Ready"}</strong>
          <span>
            {selectedGame
              ? selectedGame.resumeAvailable
                ? "Resume from the command bar"
                : "Launch from the command bar"
              : "Import a ROM or browse your systems"}
          </span>
        </div>
      </div>

      <div className="topbar-command-row">
        <div className="command-ribbon" role="tablist" aria-label="Sections">
          {commandTabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`command-tab ${currentPage === item.id ? "command-tab-active" : ""}`.trim()}
                onClick={() => onNavigate(item.id)}
              >
                <span className="command-tab-icon">
                  <Icon size={16} />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="topbar-actions">
          <button className="ghost-button" onClick={onOpenRom}>
            <FolderOpen size={16} />
            Import ROM
          </button>
          <button className="ghost-button" onClick={onRescan}>
            <RefreshCcw size={16} />
            Refresh Library
          </button>
          {selectedGame ? (
            <button className="primary-button" onClick={onLaunchSelected}>
              <PlayCircle size={16} />
              {selectedGame.resumeAvailable ? "Quick Resume" : "Launch"}
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
