/**
 * BIOSSetupPage explains firmware expectations and shows exact file status per system.
 * It keeps legal BIOS handling user-supplied and easy to audit.
 */
import DashboardCard from "../components/DashboardCard.jsx";
import { statusTone } from "../utils/ui-formatters.js";

export default function BIOSSetupPage({ biosStatus, directory, onChooseDirectory, onImportBios }) {
  const readyCount = Object.values(biosStatus).filter((entry) =>
    ["installed", "not required"].includes(String(entry?.status || "").toLowerCase())
  ).length;

  return (
    <div className="page-grid">
      <DashboardCard
        eyebrow="BIOS Setup"
        title="BIOS"
        action={
          <div className="button-row">
            <button className="primary-button" onClick={onImportBios}>
              Import BIOS files
            </button>
            <button className="ghost-button" onClick={onChooseDirectory}>
              Choose BIOS folder
            </button>
          </div>
        }
      >
        <div className="summary-strip">
          <div className="mini-stat">
            <strong>{readyCount}/4</strong>
            <span>Ready</span>
          </div>
          <div className="mini-stat">
            <strong>BYO</strong>
            <span>Firmware</span>
          </div>
          <div className="mini-stat">
            <strong>Exact</strong>
            <span>Filenames</span>
          </div>
        </div>
        <div className="path-pill">{directory || "Using the default Nexus Retro BIOS folder."}</div>
        <div className="bios-note">
          Nexus Retro validates and imports your own BIOS files here. It does not download firmware.
        </div>
        <div className="list-grid bios-grid">
          {Object.values(biosStatus).map((entry) => (
            <div key={entry.system} className="list-row bios-row">
              <div className="bios-row-head">
                <div>
                  <strong>{entry.system.toUpperCase()}</strong>
                  <span>{entry.requirement.replace("_", " ")}</span>
                </div>
                <div className={`status-chip status-${statusTone(entry.status)}`}>{entry.status}</div>
              </div>
              <div className="bios-files">
                <span className="bios-label">Expected</span>
                <div className="expected-files">
                  {entry.expectedFiles.length ? entry.expectedFiles.join(", ") : "None"}
                </div>
              </div>
              <div className="bios-files">
                <span className="bios-label">Installed</span>
                <div className="expected-files">
                  {entry.installedFiles.length ? entry.installedFiles.join(", ") : "None"}
                </div>
              </div>
              <div className="bios-files">
                <span className="bios-label">Missing</span>
                <div className="expected-files">
                  {entry.missingFiles.length ? entry.missingFiles.join(", ") : "None"}
                </div>
              </div>
            </div>
          ))}
        </div>
      </DashboardCard>
    </div>
  );
}
