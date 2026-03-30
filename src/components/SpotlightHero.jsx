/**
 * SpotlightHero renders the large featured banner on the Nexus Retro home screen.
 * It is tuned to feel closer to a Steam-style library hero than a settings dashboard.
 */
import { HardDriveDownload, PlayCircle, Shield, TimerReset } from "lucide-react";
import {
  formatPlayTime,
  formatRelativeDate,
  getSystemLabel
} from "../utils/ui-formatters.js";

function buildCoverStyle(coverPath) {
  if (!coverPath) {
    return undefined;
  }

  const normalizedPath = String(coverPath).replace(/\\/g, "/");
  const source = encodeURI(`file:///${normalizedPath}`);

  return {
    backgroundImage: `linear-gradient(90deg, rgba(8, 8, 8, 0.88) 0%, rgba(8, 8, 8, 0.58) 45%, rgba(8, 8, 8, 0.14) 100%), url("${source}")`
  };
}

export default function SpotlightHero({
  game,
  totalGames,
  installedCoreCount,
  readyBiosCount,
  onLaunch,
  onResume,
  onOpenDetails,
  onInstallAllCores,
  onOpenCoreSetup,
  onOpenBiosSetup
}) {
  const hasGame = Boolean(game);
  const title = hasGame ? game.title : "Console-ready library";
  const systemLabel = hasGame ? getSystemLabel(game.system) : "Nexus Retro";

  return (
    <section className="spotlight-hero steam-spotlight" style={buildCoverStyle(game?.coverPath)}>
      <div className="spotlight-copy">
        <div className="spotlight-head">
          <span className="eyebrow">{hasGame ? "Featured" : "Home"}</span>
          <div className="spotlight-chip-row">
            <span className="chip">{systemLabel}</span>
            <span className="chip">{totalGames} games</span>
          </div>
        </div>

        <div className="spotlight-body">
          <h2>{title}</h2>
          <p>
            {hasGame
              ? "Jump straight back in from the featured slot."
              : "Build the library, then launch everything from one dashboard."}
          </p>
        </div>

        {hasGame ? (
          <div className="spotlight-meta">
            <span>
              <TimerReset size={14} />
              {game.lastPlayed ? formatRelativeDate(game.lastPlayed) : "New session"}
            </span>
            <span>{formatPlayTime(game.totalPlayTimeMs)}</span>
            <span>{game.resumeAvailable ? "Quick resume ready" : "Launch ready"}</span>
          </div>
        ) : null}

        <div className="spotlight-actions">
          {hasGame ? (
            <>
              <button
                className="primary-button"
                onClick={() => (game.resumeAvailable ? onResume(game) : onLaunch(game))}
              >
                <PlayCircle size={16} />
                {game.resumeAvailable ? "Resume" : "Play"}
              </button>
              <button className="ghost-button" onClick={() => onOpenDetails(game.id)}>
                Open Game Window
              </button>
            </>
          ) : (
            <>
              <button className="primary-button" onClick={onInstallAllCores}>
                <HardDriveDownload size={16} />
                Install All Cores
              </button>
              <button className="ghost-button" onClick={onOpenCoreSetup}>
                Core Setup
              </button>
              <button className="ghost-button" onClick={onOpenBiosSetup}>
                <Shield size={16} />
                BIOS Setup
              </button>
            </>
          )}
        </div>

        <div className="spotlight-metrics">
          <div className="spotlight-metric">
            <strong>{installedCoreCount}/4</strong>
            <span>Cores ready</span>
          </div>
          <div className="spotlight-metric">
            <strong>{readyBiosCount}/4</strong>
            <span>BIOS ready</span>
          </div>
          <div className="spotlight-metric">
            <strong>{hasGame && game.stateSlotCount ? game.stateSlotCount : 0}</strong>
            <span>State slots</span>
          </div>
        </div>
      </div>
    </section>
  );
}
