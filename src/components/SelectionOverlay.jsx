/**
 * SelectionOverlay renders the centered popup windows used for system and game selection.
 * It keeps the current page visible underneath while surfacing the selected content in front.
 */
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import GameQuickView from "./GameQuickView.jsx";
import SystemQuickView from "./SystemQuickView.jsx";

export default function SelectionOverlay({
  overlay,
  game,
  system,
  systemGames,
  screenshots,
  onClose,
  onBrowseSystem,
  onInstallCore,
  onOpenCoreSetup,
  onOpenBiosSetup,
  onOpenGame,
  onLaunchGame,
  onResumeGame,
  onToggleFavorite,
  onManageGame
}) {
  useEffect(() => {
    if (!overlay) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [overlay, onClose]);

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <AnimatePresence>
      {overlay ? (
        <motion.div
          className="selection-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="selection-window"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="selection-window-head">
              <div className="selection-window-copy">
                <span className="eyebrow">{overlay.type === "system" ? "System Window" : "Game Window"}</span>
                <h2>{overlay.type === "system" ? system?.label || "System" : game?.title || "Game"}</h2>
                <p>
                  {overlay.type === "system"
                    ? "System setup and library actions in one place."
                    : "Play and manage the selected game here."}
                </p>
              </div>
              <button className="icon-button selection-window-close" onClick={onClose} title="Close window">
                <X size={18} />
              </button>
            </header>

            <div className="selection-window-body">
              {overlay.type === "system" ? (
                <SystemQuickView
                  system={system}
                  games={systemGames}
                  onBrowseSystem={onBrowseSystem}
                  onInstallCore={onInstallCore}
                  onOpenCoreSetup={onOpenCoreSetup}
                  onOpenBiosSetup={onOpenBiosSetup}
                  onOpenGame={onOpenGame}
                  onLaunchGame={onLaunchGame}
                  onResumeGame={onResumeGame}
                  onToggleFavorite={onToggleFavorite}
                />
              ) : (
                <GameQuickView
                  game={game}
                  screenshots={screenshots}
                  onLaunch={onLaunchGame}
                  onResume={onResumeGame}
                  onToggleFavorite={onToggleFavorite}
                  onManageGame={onManageGame}
                />
              )}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
