/**
 * GameCard is the reusable tile used across home, library, and resume shelves.
 * It only renders game-facing actions so browsing pages stay consistent.
 */
import { Heart, Play, TimerReset } from "lucide-react";
import {
  formatBytes,
  formatPlayTime,
  formatRelativeDate,
  getSystemLabel
} from "../utils/ui-formatters.js";

export default function GameCard({
  game,
  variant = "grid",
  onOpenDetails,
  onLaunch,
  onResume,
  onToggleFavorite
}) {
  const title = game?.title || "Unknown Game";
  const systemId = game?.system || "unknown";
  const isCompact = variant === "compact";
  const openGame = () => onOpenDetails(game.id);
  const stopPropagation = (event, action) => {
    event.stopPropagation();
    action();
  };

  return (
    <article
      className={`game-card ${isCompact ? "game-card-compact" : ""}`.trim()}
      onClick={openGame}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openGame();
        }
      }}
    >
      <button
        className={`artwork-tile ${isCompact ? "artwork-tile-compact" : ""}`.trim()}
        onClick={(event) => stopPropagation(event, openGame)}
        title={title}
      >
        {game?.coverPath ? (
          <img src={`file:///${String(game.coverPath).replace(/\\/g, "/")}`} alt={title} />
        ) : (
          <div className={`fallback-art ${isCompact ? "fallback-art-compact" : ""}`.trim()}>
            <span>{getSystemLabel(systemId)}</span>
            <strong>{title.slice(0, 24)}</strong>
          </div>
        )}
      </button>

      <div className="game-card-copy">
        <div className="game-card-header">
          <div>
            <span className="chip">{systemId.toUpperCase()}</span>
            <h3>{title}</h3>
          </div>
          <button className="icon-button" onClick={(event) => stopPropagation(event, () => onToggleFavorite(game))}>
            <Heart size={16} fill={game?.favorite ? "currentColor" : "none"} />
          </button>
        </div>

        <div className="game-card-meta">
          {game?.fileSize ? <span>{formatBytes(game.fileSize)}</span> : null}
          {game?.releaseYear ? <span>{game.releaseYear}</span> : null}
          {game?.resumeAvailable ? <span>Resume ready</span> : null}
        </div>

        <div className="game-card-stats">
          <span>
            <TimerReset size={14} />
            {game?.lastPlayed ? formatRelativeDate(game.lastPlayed) : "New"}
          </span>
          <span>{formatPlayTime(game?.totalPlayTimeMs)}</span>
          {game?.stateSlotCount ? <span>{game.stateSlotCount} states</span> : null}
        </div>

        <div className="game-card-actions">
          <button className="ghost-button" onClick={(event) => stopPropagation(event, openGame)}>
            View
          </button>
          {game?.resumeAvailable ? (
            <button className="ghost-button" onClick={(event) => stopPropagation(event, () => onResume?.(game))}>
              Resume
            </button>
          ) : null}
          <button className="primary-button" onClick={(event) => stopPropagation(event, () => onLaunch(game))}>
            <Play size={16} />
            Play
          </button>
        </div>
      </div>
    </article>
  );
}
