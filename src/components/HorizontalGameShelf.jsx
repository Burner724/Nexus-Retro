/**
 * HorizontalGameShelf renders a controller-friendly row of compact game tiles.
 * Home uses it to feel more like a console dashboard than a desktop grid.
 */
import DashboardCard from "./DashboardCard.jsx";
import GameGrid from "./GameGrid.jsx";

export default function HorizontalGameShelf({
  eyebrow,
  title,
  games,
  emptyMessage,
  onOpenDetails,
  onLaunch,
  onResume,
  onToggleFavorite,
  action
}) {
  return (
    <DashboardCard eyebrow={eyebrow} title={title} action={action} className="home-shelf">
      <GameGrid
        games={games}
        variant="compact"
        className="game-grid-shelf"
        emptyMessage={emptyMessage}
        onOpenDetails={onOpenDetails}
        onLaunch={onLaunch}
        onResume={onResume}
        onToggleFavorite={onToggleFavorite}
      />
    </DashboardCard>
  );
}
