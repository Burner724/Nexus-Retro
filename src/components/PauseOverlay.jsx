import { AnimatePresence, motion } from "framer-motion";
import { Camera, Heart, Play, Save, Upload, XCircle } from "lucide-react";

export default function PauseOverlay({
  visible,
  onResume,
  onSave,
  onLoad,
  onScreenshot,
  onFavorite,
  onExit
}) {
  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          className="pause-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="pause-card"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16 }}
          >
            <span className="eyebrow">Pause Menu</span>
            <h2>Session controls</h2>
            <div className="pause-actions">
              <button className="primary-button" onClick={onResume}>
                <Play size={16} />
                Resume
              </button>
              <button className="ghost-button" onClick={onSave}>
                <Save size={16} />
                Save State
              </button>
              <button className="ghost-button" onClick={onLoad}>
                <Upload size={16} />
                Load State
              </button>
              <button className="ghost-button" onClick={onScreenshot}>
                <Camera size={16} />
                Screenshot
              </button>
              <button className="ghost-button" onClick={onFavorite}>
                <Heart size={16} />
                Toggle Favorite
              </button>
              <button className="ghost-button danger-button" onClick={onExit}>
                <XCircle size={16} />
                Exit Game
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
