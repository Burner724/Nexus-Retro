/**
 * LibraryPage focuses on browsing and filtering the indexed ROM library.
 * The page stays small by delegating the repeated tile rendering to GameGrid.
 */
import { RefreshCw, Search } from "lucide-react";
import DashboardCard from "../components/DashboardCard.jsx";
import GameGrid from "../components/GameGrid.jsx";

export default function LibraryPage({
  games,
  systemFilter,
  query,
  onChangeFilter,
  onChangeQuery,
  onRescan,
  onOpenDetails,
  onLaunch,
  onResume,
  onToggleFavorite
}) {
  return (
    <div className="page-grid">
      <DashboardCard
        eyebrow="Library"
        title="ROM Shelf"
        action={
          <button className="ghost-button" onClick={onRescan}>
            <RefreshCw size={16} />
            Rescan
          </button>
        }
      >
        <div className="toolbar-row">
          <label className="input-shell search-shell">
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => onChangeQuery(event.target.value)}
              placeholder="Search"
            />
          </label>
          <select value={systemFilter} onChange={(event) => onChangeFilter(event.target.value)}>
            <option value="all">All systems</option>
            <option value="gbc">Game Boy / GBC</option>
            <option value="gba">GBA</option>
            <option value="snes">SNES</option>
            <option value="n64">N64</option>
          </select>
        </div>

        <GameGrid
          games={games}
          onOpenDetails={onOpenDetails}
          onLaunch={onLaunch}
          onResume={onResume}
          onToggleFavorite={onToggleFavorite}
        />
      </DashboardCard>
    </div>
  );
}
