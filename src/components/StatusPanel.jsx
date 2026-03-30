/**
 * StatusPanel shows the live runtime metrics that help track app health.
 * It stays separate from page content so the right rail remains predictable.
 */
import DashboardCard from "./DashboardCard.jsx";
import { formatRelativeDate } from "../utils/ui-formatters.js";

export default function StatusPanel({ runtime, libraryData, controllers }) {
  return (
    <DashboardCard eyebrow="Machine" title="Status">
      <div className="metric-stack">
        <div className="metric-block">
          <strong>{runtime?.bridgeMode || "js-fallback"}</strong>
          <span>Engine</span>
        </div>
        <div className="metric-block">
          <strong>{libraryData.games.length}</strong>
          <span>Indexed games</span>
        </div>
        <div className="metric-block">
          <strong>{controllers.length}</strong>
          <span>Controllers</span>
        </div>
        <div className="metric-block">
          <strong>{formatRelativeDate(libraryData.scannedAt)}</strong>
          <span>Last scan</span>
        </div>
      </div>
    </DashboardCard>
  );
}
