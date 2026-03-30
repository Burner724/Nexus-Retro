/**
 * SystemQuickView renders the popup system window with browse and setup actions.
 * It surfaces core, BIOS, and library status without making the user dig through the layout.
 */
import { Cpu, FolderOpen, HardDriveDownload, LibraryBig, Shield } from "lucide-react";
import DashboardCard from "./DashboardCard.jsx";
import GameGrid from "./GameGrid.jsx";
import { SYSTEMS } from "../systems/systems.js";
import { statusTone } from "../utils/ui-formatters.js";

export default function SystemQuickView({
  system,
  games,
  onBrowseSystem,
  onInstallCore,
  onOpenCoreSetup,
  onOpenBiosSetup,
  onOpenGame,
  onLaunchGame,
  onResumeGame,
  onToggleFavorite
}) {
  if (!system) {
    return (
      <div className="selection-grid">
        <div className="empty-state">Pick a system tile to open its quick window.</div>
      </div>
    );
  }

  const systemDefinition = SYSTEMS[system.id] || {};
  const biosFiles = systemDefinition.bios?.files || [];
  const extensions = systemDefinition.extensions || [];
  const coreInstalled = Boolean(system.coreInstalled);

  return (
    <div className="selection-grid">
      <div className="quickview-panel">
        <div className="quickview-copy">
          <div className="spotlight-chip-row">
            <span className="chip">{system.shortLabel || system.id.toUpperCase()}</span>
            <span className={`status-chip status-${statusTone(coreInstalled ? "installed" : "missing")}`}>
              <HardDriveDownload size={14} />
              {coreInstalled ? "Core ready" : "Core missing"}
            </span>
            <span className={`status-chip status-${statusTone(system.biosStatus)}`}>
              <Shield size={14} />
              {system.biosStatus || "not required"}
            </span>
          </div>
          <h2>{system.label}</h2>
          <p>
            {system.description ||
              "Browse the library, check setup, and jump into games from one focused window."}
          </p>
        </div>

        <div className="button-row">
          <button className="primary-button" onClick={() => onBrowseSystem(system.id)}>
            <LibraryBig size={16} />
            Open Library
          </button>
          <button className="ghost-button" onClick={() => onInstallCore(system.id)}>
            <HardDriveDownload size={16} />
            {coreInstalled ? "Reinstall Core" : "Install Core"}
          </button>
          <button className="ghost-button" onClick={onOpenCoreSetup}>
            <Cpu size={16} />
            Core Setup
          </button>
          <button className="ghost-button" onClick={onOpenBiosSetup}>
            <Shield size={16} />
            BIOS Setup
          </button>
        </div>

        <div className="quickview-stats">
          <div className="metric-block">
            <strong>{system.gameCount || 0}</strong>
            <span>Games</span>
          </div>
          <div className="metric-block">
            <strong>{system.coreName || systemDefinition.coreName || "Unknown"}</strong>
            <span>Core</span>
          </div>
          <div className="metric-block">
            <strong>{extensions.length ? extensions.join(" ") : "Unknown"}</strong>
            <span>Formats</span>
          </div>
          <div className="metric-block">
            <strong>{biosFiles.length || 0}</strong>
            <span>BIOS files</span>
          </div>
        </div>

        <div className="selection-note">
          <div className="selection-note-grid">
            <div className="selection-kv">
              <strong>Core Package</strong>
              <span>{systemDefinition.coreName || "No core package defined."}</span>
            </div>
            <div className="selection-kv">
              <strong>Supported Files</strong>
              <span>{extensions.length ? extensions.join(", ") : "No file extensions configured."}</span>
            </div>
            <div className="selection-kv">
              <strong>BIOS Guidance</strong>
              <span>
                {biosFiles.length
                  ? `${systemDefinition.bios?.requirement || "optional"}: ${biosFiles.join(", ")}`
                  : systemDefinition.bios?.notes || "No BIOS files required for this system."}
              </span>
            </div>
          </div>
        </div>
      </div>

      <DashboardCard
        eyebrow="System Shelf"
        title={`${system.label} Games`}
        action={
          <button className="ghost-button" onClick={() => onBrowseSystem(system.id)}>
            <FolderOpen size={16} />
            Full Library
          </button>
        }
      >
        <GameGrid
          games={games}
          variant="compact"
          className="selection-shelf-grid"
          emptyMessage="No games found for this system yet."
          onOpenDetails={onOpenGame}
          onLaunch={onLaunchGame}
          onResume={onResumeGame}
          onToggleFavorite={onToggleFavorite}
        />
      </DashboardCard>
    </div>
  );
}
