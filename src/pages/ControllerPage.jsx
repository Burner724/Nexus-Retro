/**
 * ControllerPage edits keyboard and controller mappings for each system.
 * The layout keeps device detection and remapping visible at the same time.
 */
import DashboardCard from "../components/DashboardCard.jsx";

export default function ControllerPage({
  controllers,
  mappings,
  selectedSystem,
  onChangeSystem,
  onChangeMapping,
  onResetMappings,
  onRefreshControllers
}) {
  const systemMappings = mappings?.systems?.[selectedSystem] || {};

  return (
    <div className="page-grid">
      <DashboardCard
        eyebrow="Controller Setup"
        title="Keyboard and controller mapping"
        action={
          <button className="ghost-button" onClick={onRefreshControllers}>
            Refresh controllers
          </button>
        }
      >
        <div className="controller-grid">
          <div className="controller-column">
            <span className="eyebrow">Detected controllers</span>
            {controllers.length ? (
              controllers.map((controller) => (
                <div key={`${controller.id}-${controller.index}`} className="list-row">
                  <div>
                    <strong>{controller.id}</strong>
                    <span>{controller.mapping || "standard"} mapping</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-state">No controller detected. Keyboard mappings still work.</div>
            )}
          </div>

          <div className="controller-column">
            <label className="form-field">
              <span>System mapping</span>
              <select value={selectedSystem} onChange={(event) => onChangeSystem(event.target.value)}>
                <option value="gbc">Game Boy / GBC</option>
                <option value="gba">GBA</option>
                <option value="snes">SNES</option>
                <option value="n64">N64</option>
              </select>
            </label>

            <div className="mapping-grid">
              {Object.entries(systemMappings).map(([buttonName, keyCode]) => (
                <label key={buttonName} className="form-field">
                  <span>{buttonName}</span>
                  <input
                    value={keyCode}
                    onChange={(event) =>
                      onChangeMapping(selectedSystem, {
                        [buttonName]: event.target.value
                      })
                    }
                  />
                </label>
              ))}
            </div>

            <div className="button-row">
              <button className="ghost-button" onClick={() => onResetMappings(selectedSystem)}>
                Reset selected system
              </button>
              <button className="ghost-button" onClick={() => onResetMappings("global")}>
                Reset hotkeys
              </button>
            </div>
          </div>
        </div>
      </DashboardCard>
    </div>
  );
}
