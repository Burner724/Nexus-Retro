/**
 * GameDetailsPage handles metadata edits, art imports, and screenshots for one title.
 * It stays focused on a single game so management tasks do not clutter the library view.
 */
import { useEffect, useState } from "react";
import { Camera, Heart, Play, Save } from "lucide-react";
import DashboardCard from "../components/DashboardCard.jsx";
import {
  formatBytes,
  formatPlayTime,
  formatRelativeDate
} from "../utils/ui-formatters.js";

export default function GameDetailsPage({
  game,
  screenshots,
  onSaveMetadata,
  onLaunch,
  onResume,
  onImportCoverArt,
  onImportScreenshot,
  onToggleFavorite
}) {
  const [formState, setFormState] = useState({
    title: "",
    description: "",
    releaseYear: "",
    genre: ""
  });

  useEffect(() => {
    setFormState({
      title: game?.title || "",
      description: game?.description || "",
      releaseYear: game?.releaseYear || "",
      genre: game?.genre || ""
    });
  }, [game]);

  if (!game) {
    return (
      <div className="page-grid">
        <DashboardCard eyebrow="Game" title="Pick a game">
          <div className="empty-state">Pick a game.</div>
        </DashboardCard>
      </div>
    );
  }

  return (
    <div className="page-grid page-grid-details">
      <DashboardCard eyebrow={game.system.toUpperCase()} title={game.title}>
        <div className="details-hero">
          <div className="details-art">
            {game.coverPath ? (
              <img src={`file:///${game.coverPath.replace(/\\/g, "/")}`} alt={game.title} />
            ) : (
              <div className="fallback-art fallback-art-large">
                <span>{game.system.toUpperCase()}</span>
                <strong>{game.title}</strong>
              </div>
            )}
          </div>
          <div className="details-summary">
            <div className="details-stat-grid">
              <div className="metric-block">
                <strong>{formatBytes(game.fileSize)}</strong>
                <span>ROM</span>
              </div>
              <div className="metric-block">
                <strong>{game.playCount}</strong>
                <span>Starts</span>
              </div>
              <div className="metric-block">
                <strong>{formatPlayTime(game.totalPlayTimeMs)}</strong>
                <span>Time</span>
              </div>
              <div className="metric-block">
                <strong>{formatRelativeDate(game.lastPlayed)}</strong>
                <span>Last played</span>
              </div>
              <div className="metric-block">
                <strong>{game.resumeAvailable ? "Ready" : "No"}</strong>
                <span>Resume</span>
              </div>
            </div>
            <div className="details-actions">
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
                {game.favorite ? "Unfavorite" : "Favorite"}
              </button>
              <button className="ghost-button" onClick={() => onImportCoverArt(game.id)}>
                Import cover
              </button>
              <button className="ghost-button" onClick={() => onImportScreenshot(game.id)}>
                <Camera size={16} />
                Import shot
              </button>
            </div>
          </div>
        </div>
      </DashboardCard>

      <DashboardCard eyebrow="Metadata" title="Edit">
        <div className="form-grid">
          <label className="form-field">
            <span>Title</span>
            <input
              value={formState.title}
              onChange={(event) => setFormState((current) => ({ ...current, title: event.target.value }))}
            />
          </label>
          <label className="form-field">
            <span>Release year</span>
            <input
              value={formState.releaseYear}
              onChange={(event) =>
                setFormState((current) => ({ ...current, releaseYear: event.target.value }))
              }
            />
          </label>
          <label className="form-field">
            <span>Genre</span>
            <input
              value={formState.genre}
              onChange={(event) => setFormState((current) => ({ ...current, genre: event.target.value }))}
            />
          </label>
          <label className="form-field form-field-wide">
            <span>Description</span>
            <textarea
              rows="5"
              value={formState.description}
              onChange={(event) =>
                setFormState((current) => ({ ...current, description: event.target.value }))
              }
            />
          </label>
        </div>
        <div className="button-row">
          <button className="primary-button" onClick={() => onSaveMetadata(game.id, formState)}>
            <Save size={16} />
            Save
          </button>
        </div>
      </DashboardCard>

      <DashboardCard eyebrow="Screenshots" title="Shots">
        <div className="screenshot-strip">
          {screenshots.length ? (
            screenshots.map((screenshotPath) => (
              <img
                key={screenshotPath}
                className="screenshot-thumb"
                src={`file:///${screenshotPath.replace(/\\/g, "/")}`}
                alt={game.title}
              />
            ))
          ) : (
            <div className="empty-state">No screenshots yet.</div>
          )}
        </div>
      </DashboardCard>
    </div>
  );
}
