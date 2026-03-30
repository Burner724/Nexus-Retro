/**
 * NowPlayingPage hosts the active emulation session UI.
 * It keeps rendering, save-state controls, and pause actions separated through GameLayout.
 */
import { Camera, Pause, Play, Save, Upload, XCircle } from "lucide-react";
import DashboardCard from "../components/DashboardCard.jsx";
import FrameCanvas from "../components/FrameCanvas.jsx";
import PauseOverlay from "../components/PauseOverlay.jsx";
import GameLayout from "../layouts/GameLayout.jsx";

export default function NowPlayingPage({
  game,
  runtime,
  inputMappings,
  pauseVisible,
  onPauseToggle,
  onResume,
  onSaveState,
  onLoadState,
  onScreenshot,
  onFavorite,
  onExit
}) {
  if (!game) {
    return (
      <div className="page-grid">
        <DashboardCard eyebrow="Now Playing" title="No active session">
          <div className="empty-state">Launch a game.</div>
        </DashboardCard>
      </div>
    );
  }

  const manualSlots = ["0", "1", "2", "3"];
  const availableSlots = new Set(game.availableStateSlots || []);

  return (
    <GameLayout
      surface={
        <DashboardCard eyebrow={game.system.toUpperCase()} title={game.title}>
          <div className="play-surface">
            <FrameCanvas
              active={Boolean(game)}
              runtime={runtime}
              inputMappings={inputMappings}
              onPauseRequest={onPauseToggle}
              onQuickSave={() => onSaveState("0")}
              onQuickLoad={() => onLoadState("0")}
              onScreenshot={onScreenshot}
              onExitGame={onExit}
            />
          </div>
        </DashboardCard>
      }
      controls={
        <DashboardCard eyebrow="Session" title="Controls">
          <div className="button-column">
            <button className="primary-button" onClick={onPauseToggle}>
              {runtime?.paused ? <Play size={16} /> : <Pause size={16} />}
              {runtime?.paused ? "Resume" : "Pause"}
            </button>
            <button className="ghost-button" onClick={onScreenshot}>
              <Camera size={16} />
              Screenshot
            </button>
            <button className="ghost-button" onClick={onFavorite}>
              Toggle favorite
            </button>
            <button className="ghost-button danger-button" onClick={onExit}>
              <XCircle size={16} />
              Exit
            </button>
          </div>
          <div className="runtime-grid">
            <div className="metric-block">
              <strong>{runtime?.bridgeMode || "js-fallback"}</strong>
              <span>Engine</span>
            </div>
            <div className="metric-block">
              <strong>{runtime?.frameCount ?? 0}</strong>
              <span>Frames</span>
            </div>
            <div className="metric-block">
              <strong>{runtime?.coreInstalled ? "Installed" : "Preview"}</strong>
              <span>Core</span>
            </div>
          </div>
          <div className="slot-grid">
            {manualSlots.map((slot) => (
              <div key={slot} className={`slot-card ${availableSlots.has(slot) ? "slot-ready" : ""}`.trim()}>
                <strong>{slot === "0" ? "Quick" : `Slot ${slot}`}</strong>
                <div className="button-row">
                  <button className="ghost-button" onClick={() => onSaveState(slot)}>
                    <Save size={16} />
                    Save
                  </button>
                  <button
                    className="ghost-button"
                    disabled={!availableSlots.has(slot)}
                    onClick={() => onLoadState(slot)}
                  >
                    <Upload size={16} />
                    Load
                  </button>
                </div>
              </div>
            ))}
          </div>
        </DashboardCard>
      }
      overlay={
        <PauseOverlay
          visible={pauseVisible}
          onResume={onResume}
          onSave={() => onSaveState("0")}
          onLoad={() => onLoadState("0")}
          onScreenshot={onScreenshot}
          onFavorite={onFavorite}
          onExit={onExit}
        />
      }
    />
  );
}
