/**
 * SettingsPage owns the editable runtime configuration used by the desktop shell.
 * The form groups match the JSON settings structure to keep changes easy to trace.
 */
import { useEffect, useState } from "react";
import DashboardCard from "../components/DashboardCard.jsx";

export default function SettingsPage({
  settings,
  onSaveSettings,
  onResetSettings,
  onExportSettings,
  onImportSettings,
  onAddRomPath
}) {
  const [draft, setDraft] = useState(settings);
  const romPathEntries = Object.entries(draft?.paths?.roms || {
    gbc: [],
    gba: [],
    snes: [],
    n64: []
  });

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  if (!draft) {
    return null;
  }

  return (
    <div className="page-grid">
      <DashboardCard eyebrow="General" title="Runtime behavior">
        <div className="form-grid">
          <label className="form-field">
            <span>Performance preset</span>
            <select
              value={draft.general.performancePreset}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  general: {
                    ...current.general,
                    performancePreset: event.target.value
                  }
                }))
              }
            >
              <option value="performance">Performance</option>
              <option value="balanced">Balanced</option>
              <option value="quality">Quality</option>
            </select>
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={draft.general.showSplashOnLaunch}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  general: {
                    ...current.general,
                    showSplashOnLaunch: event.target.checked
                  }
                }))
              }
            />
            Show splash on launch
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={draft.general.fullscreenOnLaunch}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  general: {
                    ...current.general,
                    fullscreenOnLaunch: event.target.checked
                  }
                }))
              }
            />
            Fullscreen on launch
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={draft.general.lowMemoryMode}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  general: {
                    ...current.general,
                    lowMemoryMode: event.target.checked
                  }
                }))
              }
            />
            Low memory mode
          </label>
        </div>
      </DashboardCard>

      <DashboardCard eyebrow="Display" title="Window and video preferences">
        <div className="form-grid">
          <label className="form-field">
            <span>Retro window scale</span>
            <input
              type="number"
              min="1"
              max="6"
              value={draft.display.retroWindowScale}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  display: {
                    ...current.display,
                    retroWindowScale: Number(event.target.value)
                  }
                }))
              }
            />
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={draft.display.vsync}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  display: {
                    ...current.display,
                    vsync: event.target.checked
                  }
                }))
              }
            />
            Vsync
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={draft.display.uiAnimations}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  display: {
                    ...current.display,
                    uiAnimations: event.target.checked
                  }
                }))
              }
            />
            UI animations
          </label>
        </div>
      </DashboardCard>

      <DashboardCard eyebrow="Audio" title="Volume and latency">
        <div className="form-grid">
          <label className="form-field">
            <span>Master volume</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={draft.audio.volume}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  audio: {
                    ...current.audio,
                    volume: Number(event.target.value)
                  }
                }))
              }
            />
          </label>
          <label className="form-field">
            <span>Latency (ms)</span>
            <input
              type="number"
              min="20"
              max="200"
              value={draft.audio.latencyMs}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  audio: {
                    ...current.audio,
                    latencyMs: Number(event.target.value)
                  }
                }))
              }
            />
          </label>
        </div>
      </DashboardCard>

      <DashboardCard eyebrow="ROM Paths" title="Custom library folders">
        <div className="list-grid">
          {romPathEntries.map(([systemId, romPaths]) => (
            <div key={systemId} className="list-row">
              <div>
                <strong>{systemId.toUpperCase()}</strong>
                <span>{romPaths.length ? romPaths.join(" | ") : "Using default project folder only."}</span>
              </div>
              <button className="ghost-button" onClick={() => onAddRomPath(systemId)}>
                Add path
              </button>
            </div>
          ))}
        </div>
      </DashboardCard>

      <DashboardCard eyebrow="Actions" title="Settings file tools">
        <div className="button-row">
          <button className="primary-button" onClick={() => onSaveSettings(draft)}>
            Save settings
          </button>
          <button className="ghost-button" onClick={onResetSettings}>
            Reset defaults
          </button>
          <button className="ghost-button" onClick={onExportSettings}>
            Export
          </button>
          <button className="ghost-button" onClick={onImportSettings}>
            Import
          </button>
        </div>
      </DashboardCard>
    </div>
  );
}
