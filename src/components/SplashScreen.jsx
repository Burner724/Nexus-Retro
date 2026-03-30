import { AnimatePresence, motion } from "framer-motion";

export default function SplashScreen({ visible, statusText }) {
  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          className="splash-shell"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="splash-card"
            initial={{ opacity: 0, scale: 0.96, y: 22 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.45 }}
          >
            <div className="splash-mark">
              <span>H</span>
            </div>
            <div className="splash-copy">
              <span className="eyebrow">Nexus Retro</span>
              <h1>Console Mode</h1>
              <p>{statusText || "Loading systems, library, input maps, cores, and BIOS status."}</p>
            </div>
            <div className="splash-bar">
              <motion.div
                className="splash-bar-fill"
                initial={{ x: "-100%" }}
                animate={{ x: "0%" }}
                transition={{ duration: 1.25, ease: "easeInOut" }}
              />
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
