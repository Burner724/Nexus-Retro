/**
 * GameQuickView renders the popup game window with launch, resume, and management actions.
 * It keeps the most important game information visible without forcing a full page change.
 */
import { Camera, FolderOpen, Heart, Play } from "lucide-react";
import DashboardCard from "./DashboardCard.jsx";
import {
  formatBytes,
  formatPlayTime,
  formatRelativeDate,
  getSystemLabel
} from "../utils/ui-formatters.js";

export default function GameQuickView({
  game,
  screenshots,
  onLaunch,
  onResume,
  onToggleFavorite,
  onManageGame
}) {
  if (!game) {
    return (
      <div className="selection-grid">
        <div className="empty-state">Pick a game tile to open its quick window.</div>
      </div>
    );
  }

  return (
    <div className="selection-grid">
      <div className="quickview-grid">
        <div className="quickview-art">
          {game.coverPath ? (
            <img src={`file:///${String(game.coverPath).replace(/\\/g, "/")}`} alt={game.title} />
          ) : (
            <div className="fallback-art fallback-art-large">
              <span>{getSystemLabel(game.system)}</span>
              <strong>{game.title}</strong>
            </div>
          )}
        </div>

        <div className="quickview-panel">
          <div className="quickview-copy">
            <div className="spotlight-chip-row">
              <span className="chip">{getSystemLabel(game.system)}</span>
              {game.resumeAvailable ? <span className="chip">Resume ready</span> : null}
              {game.favorite ? <span className="chip">Pinned</span> : null}
            </div>
            <h2>{game.title}</h2>
            <p>
              {game.description ||
                "Play now, resume, or open the full management page."}
            </p>
          </div>

          <div className="button-row">
            {game.resumeAvailable ? (
              <button className="ghost-button" onClick={() => onResume(game)}>
                <Play size={16} />
                Resume
              </button>
            ) : null}
            <button className="primary-button" onClick={() => onLaunch(game)}>
              <Play size={16} />
              Play
            </button>
            <button className="ghost-button" onClick={() => onToggleFavorite(game)}>
              <Heart size={16} fill={game.favorite ? "currentColor" : "none"} />
              {game.favorite ? "Unpin" : "Pin"}
            </button>
            <button className="ghost-button" onClick={() => onManageGame(game.id)}>
              <FolderOpen size={16} />
              Full Details
            </button>
          </div>

          <div className="quickview-stats">
            <div className="metric-block">
              <strong>{formatBytes(game.fileSize)}</strong>
              <span>ROM size</span>
            </div>
            <div className="metric-block">
              <strong>{game.playCount}</strong>
              <span>Starts</span>
            </div>
            <div className="metric-block">
              <strong>{formatPlayTime(game.totalPlayTimeMs)}</strong>
              <span>Play time</span>
            </div>
            <div className="metric-block">
              <strong>{formatRelativeDate(game.lastPlayed)}</strong>
              <span>Last played</span>
            </div>
            <div className="metric-block">
              <strong>{game.stateSlotCount || 0}</strong>
              <span>State slots</span>
            </div>
            <div className="metric-block">
              <strong>{game.releaseYear || "Unknown"}</strong>
              <span>Release</span>
            </div>
          </div>

          <div className="selection-note">
            <div className="selection-note-grid">
              <div className="selection-kv">
                <strong>ROM Path</strong>
                <span>{game.romPath || "No ROM path recorded."}</span>
              </div>
              <div className="selection-kv">
                <strong>Save Snapshot</strong>
                <span>
                  {game.resumeAvailable
                    ? `Resume state ready${game.resumeUpdatedAt ? ` from ${formatRelativeDate(game.resumeUpdatedAt)}` : "."}`
                    : "No resume snapshot available yet."}
                </span>
              </div>
              <div className="selection-kv">
                <strong>Manual Slots</strong>
                <span>
                  {game.availableStateSlots?.length
                    ? `Available slots: ${game.availableStateSlots.join(", ")}`
                    : "No manual save states recorded yet."}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <DashboardCard eyebrow="Screenshots" title="Shots">
        <div className="screenshot-strip">
          {screenshots.length ? (
            screenshots.map((screenshotPath) => (
              <img
                key={screenshotPath}
                className="screenshot-thumb"
                src={`file:///${String(screenshotPath).replace(/\\/g, "/")}`}
                alt={game.title}
              />
            ))
          ) : (
            <div className="empty-state">
              <Camera size={18} />
              No screenshots yet.
            </div>
          )}
        </div>
      </DashboardCard>
    </div>
  );
}
