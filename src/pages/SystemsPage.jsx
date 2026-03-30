/**
 * SystemsPage provides a dedicated overview of every supported platform.
 * It reuses the shared system card so install and browse actions stay consistent.
 */
import DashboardCard from "../components/DashboardCard.jsx";
import SystemCard from "../components/SystemCard.jsx";

export default function SystemsPage({ systems, onInstallCore, onOpenSystem }) {
  return (
    <div className="page-grid">
      <DashboardCard eyebrow="Systems" title="All Systems">
        <div className="system-grid">
          {systems.map((system) => (
            <SystemCard
              key={system.id}
              system={system}
              onInstallCore={onInstallCore}
              onOpenSystem={onOpenSystem}
            />
          ))}
        </div>
      </DashboardCard>
    </div>
  );
}
