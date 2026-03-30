/**
 * GameGrid renders a library shelf with one reusable empty state.
 * Pages can swap data in without duplicating the card-mapping logic.
 */
import GameCard from "./GameCard.jsx";

export default function GameGrid({
  games,
  variant = "grid",
  className = "",
  emptyMessage = "No games found.",
  onOpenDetails,
  onLaunch,
  onResume,
  onToggleFavorite
}) {
  return (
    <div className={`game-grid ${variant !== "grid" ? `game-grid-${variant}` : ""} ${className}`.trim()}>
      {games.length ? (
        games.map((game) => (
          <GameCard
            key={game.id}
            game={game}
            variant={variant}
            onOpenDetails={onOpenDetails}
            onLaunch={onLaunch}
            onResume={onResume}
            onToggleFavorite={onToggleFavorite}
          />
        ))
      ) : (
        <div className="empty-state">{emptyMessage}</div>
      )}
    </div>
  );
}
