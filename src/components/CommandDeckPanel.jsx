/**
 * CommandDeckPanel keeps the currently relevant game actions pinned to the right rail.
 * It mirrors console-style quick access without taking over the main page layout.
 */
import { PlayCircle } from "lucide-react";
import DashboardCard from "./DashboardCard.jsx";

export default function CommandDeckPanel({
  game,
  runtime,
  onLaunchGame,
  onOpenDetails,
  onOpenNowPlaying
}) {
  const title = game?.title || "Unknown Game";
  const systemLabel = String(game?.system || "unknown").toUpperCase();

  return (
    <DashboardCard eyebrow="Play Next" title="Launch Queue">
      {game ? (
        <div className="command-deck">
          <div className="command-deck-head">
            <span className="chip">{systemLabel}</span>
            <strong>{title}</strong>
            <span>{game.resumeAvailable ? "Quick resume ready" : "Ready to launch"}</span>
          </div>
          <div className="button-column compact-actions">
            <button className="primary-button" onClick={() => onLaunchGame(game)}>
              <PlayCircle size={16} />
              {game.resumeAvailable ? "Resume" : "Play"}
            </button>
            <button className="ghost-button" onClick={() => onOpenDetails(game.id)}>
              Open Window
            </button>
            {runtime?.game ? (
              <button className="ghost-button" onClick={onOpenNowPlaying}>
                Session
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="empty-state">Pick a game and the quick menu will anchor it here.</div>
      )}
    </DashboardCard>
  );
}
