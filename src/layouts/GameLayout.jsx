/**
 * GameLayout keeps the active session page readable by separating the play surface,
 * controls, and overlays into stable areas that are easy to expand later.
 */
export default function GameLayout({ surface, controls, overlay }) {
  return (
    <div className="page-grid page-grid-play">
      {surface}
      {controls}
      {overlay}
    </div>
  );
}
