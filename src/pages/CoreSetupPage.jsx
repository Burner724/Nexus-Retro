/**
 * CoreSetupPage is the install and verification view for bundled emulator cores.
 * It keeps progress and per-system actions together for first-run setup.
 */
import { CheckCircle2, Download, RefreshCcw } from "lucide-react";
import DashboardCard from "../components/DashboardCard.jsx";
import { statusTone } from "../utils/ui-formatters.js";

export default function CoreSetupPage({
  systems,
  coreStatus,
  coreProgress,
  onInstallCore,
  onInstallAll,
  onUpdateAll,
  onVerifyCore
}) {
  const installedCount = systems.filter((system) => coreStatus[system.id]?.installed).length;

  return (
    <div className="page-grid">
      <DashboardCard
        eyebrow="Core Setup"
        title="All Cores"
        action={
          <div className="button-row">
            <button className="ghost-button" onClick={onInstallAll}>
              <Download size={16} />
              Install all
            </button>
            <button className="ghost-button" onClick={onUpdateAll}>
              <RefreshCcw size={16} />
              Update all
            </button>
          </div>
        }
      >
        <div className="summary-strip">
          <div className="mini-stat">
            <strong>{installedCount}/4</strong>
            <span>Installed</span>
          </div>
          <div className="mini-stat">
            <strong>{coreProgress?.percent ?? "--"}</strong>
            <span>Progress</span>
          </div>
        </div>
        <div className="status-line">{coreProgress?.message || "Idle"}</div>
        <div className="list-grid">
          {systems.map((system) => (
            <div key={system.id} className="list-row">
              <div>
                <strong>{system.label}</strong>
                <span>{system.coreName}</span>
              </div>
              <div className={`status-chip status-${statusTone(coreStatus[system.id]?.installed ? "installed" : "missing")}`}>
                <CheckCircle2 size={14} />
                {coreStatus[system.id]?.installed ? coreStatus[system.id]?.version || "Installed" : "Missing"}
              </div>
              <div className="button-row">
                <button className="ghost-button" onClick={() => onVerifyCore(system.id)}>
                  Verify
                </button>
                <button className="primary-button" onClick={() => onInstallCore(system.id)}>
                  Install
                </button>
              </div>
            </div>
          ))}
        </div>
      </DashboardCard>
    </div>
  );
}
