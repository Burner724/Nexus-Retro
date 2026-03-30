/**
 * HomePage is the Steam-style landing view for Nexus Retro.
 * It keeps one featured banner on top, compact action tiles on the side, and art-first shelves underneath.
 */
import { Cpu, HardDriveDownload, LibraryBig, Shield } from "lucide-react";
import DashboardCard from "../components/DashboardCard.jsx";
import HorizontalGameShelf from "../components/HorizontalGameShelf.jsx";
import SpotlightHero from "../components/SpotlightHero.jsx";
import SystemCard from "../components/SystemCard.jsx";

export default function HomePage({
  systems,
  recentGames,
  favoriteGames,
  continueGames,
  installedCoreCount,
  readyBiosCount,
  onOpenDetails,
  onLaunch,
  onResume,
  onToggleFavorite,
  onInstallCore,
  onInstallAllCores,
  onOpenSystem,
  onOpenCoreSetup,
  onOpenBiosSetup,
  onOpenLibrary,
  onOpenSystems
}) {
  const totalGames = systems.reduce((sum, system) => sum + system.gameCount, 0);
  const featuredGame = continueGames[0] || recentGames[0] || favoriteGames[0] || null;

  return (
    <div className="page-grid page-grid-home steam-home-grid">
      <div className="steam-hero-row">
        <SpotlightHero
          game={featuredGame}
          totalGames={totalGames}
          installedCoreCount={installedCoreCount}
          readyBiosCount={readyBiosCount}
          onLaunch={onLaunch}
          onResume={onResume}
          onOpenDetails={onOpenDetails}
          onInstallAllCores={onInstallAllCores}
          onOpenCoreSetup={onOpenCoreSetup}
          onOpenBiosSetup={onOpenBiosSetup}
        />

        <div className="steam-side-stack">
          <DashboardCard eyebrow="Play Next" title={featuredGame ? featuredGame.title : "Library"} className="steam-side-card">
            <div className="summary-strip steam-kpi-strip">
              <div className="mini-stat">
                <strong>{continueGames.length}</strong>
                <span>Continue</span>
              </div>
              <div className="mini-stat">
                <strong>{recentGames.length}</strong>
                <span>Recent</span>
              </div>
              <div className="mini-stat">
                <strong>{favoriteGames.length}</strong>
                <span>Pinned</span>
              </div>
              <div className="mini-stat">
                <strong>{totalGames}</strong>
                <span>Games</span>
              </div>
            </div>

            <div className="button-column compact-actions">
              <button className="primary-button" onClick={onOpenLibrary}>
                <LibraryBig size={16} />
                Open Library
              </button>
              <button className="ghost-button" onClick={onOpenSystems}>
                <Cpu size={16} />
                Browse Systems
              </button>
              <button
                className="ghost-button"
                onClick={() => featuredGame && onOpenDetails(featuredGame.id)}
                disabled={!featuredGame}
              >
                Open Game Window
              </button>
            </div>
          </DashboardCard>

          <DashboardCard eyebrow="Setup" title="Ready" className="steam-side-card">
            <div className="summary-strip steam-kpi-strip">
              <div className="mini-stat">
                <strong>{installedCoreCount}/4</strong>
                <span>Cores</span>
              </div>
              <div className="mini-stat">
                <strong>{readyBiosCount}/4</strong>
                <span>BIOS</span>
              </div>
            </div>

            <div className="button-column compact-actions">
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
            </div>

            <div className="system-shortcuts steam-system-strip">
              {systems.map((system) => (
                <button
                  key={system.id}
                  className="system-shortcut"
                  style={{ "--system-accent": system.accent }}
                  onClick={() => onOpenSystem(system.id)}
                >
                  <span>{system.shortLabel}</span>
                  <strong>{system.gameCount}</strong>
                </button>
              ))}
            </div>
          </DashboardCard>
        </div>
      </div>

      <HorizontalGameShelf
        eyebrow="Continue"
        title="Jump Back In"
        games={continueGames}
        emptyMessage="Play a game once to pin it here."
        onOpenDetails={onOpenDetails}
        onLaunch={onLaunch}
        onResume={onResume}
        onToggleFavorite={onToggleFavorite}
      />

      <HorizontalGameShelf
        eyebrow="Recent"
        title="Recently Played"
        games={recentGames}
        emptyMessage="Fresh launches and recent starts show up here."
        onOpenDetails={onOpenDetails}
        onLaunch={onLaunch}
        onResume={onResume}
        onToggleFavorite={onToggleFavorite}
        action={
          <button className="ghost-button" onClick={onOpenLibrary}>
            Open Library
          </button>
        }
      />

      <HorizontalGameShelf
        eyebrow="Pinned"
        title="Favorites"
        games={favoriteGames}
        emptyMessage="Favorite a game to keep it close."
        onOpenDetails={onOpenDetails}
        onLaunch={onLaunch}
        onResume={onResume}
        onToggleFavorite={onToggleFavorite}
      />

      <DashboardCard eyebrow="Platforms" title="Systems" className="steam-systems-panel">
        <div className="system-grid system-grid-console">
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
