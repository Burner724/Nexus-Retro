/**
 * SetupPanel gathers the install and firmware actions used during first-run setup.
 * It keeps core, BIOS, and path management reachable from every page.
 */
import DashboardCard from "./DashboardCard.jsx";

export default function SetupPanel({
  installedCoreCount,
  readyBiosCount,
  directories,
  onInstallAllCores,
  onOpenCoreSetup,
  onOpenBiosSetup,
  onImportBiosFiles,
  onChooseBiosDirectory
}) {
  return (
    <DashboardCard eyebrow="Setup" title="Readiness">
      <div className="metric-stack">
        <div className="metric-block">
          <strong>{installedCoreCount}/4</strong>
          <span>Cores</span>
        </div>
        <div className="metric-block">
          <strong>{readyBiosCount}/4</strong>
          <span>BIOS</span>
        </div>
      </div>

      <div className="button-column compact-actions">
        <button className="primary-button" onClick={onInstallAllCores}>
          Install All Cores
        </button>
        <button className="ghost-button" onClick={onOpenCoreSetup}>
          Open Core Setup
        </button>
        <button className="ghost-button" onClick={onOpenBiosSetup}>
          Open BIOS Setup
        </button>
        <button className="ghost-button" onClick={onImportBiosFiles}>
          Import BIOS Files
        </button>
        <button className="ghost-button" onClick={onChooseBiosDirectory}>
          Choose BIOS Folder
        </button>
      </div>

      <div className="path-list compact-list">
        {Object.entries(directories.roms || {})
          .slice(0, 2)
          .map(([systemId, systemPath]) => (
            <div key={systemId} className="path-row">
              <strong>{systemId.toUpperCase()}</strong>
              <span>{systemPath}</span>
            </div>
          ))}
      </div>
    </DashboardCard>
  );
}
