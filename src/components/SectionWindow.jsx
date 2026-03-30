/**
 * SectionWindow renders app sections as centered floating windows over the dashboard.
 * It turns sidebar and command-bar navigation into visible popups instead of page swaps.
 */
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

export default function SectionWindow({ open, title, onClose, children }) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="section-window-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.section
            className="section-window"
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="section-window-head">
              <div className="section-window-copy">
                <span className="eyebrow">Section Window</span>
                <h2>{title}</h2>
              </div>
              <button className="icon-button" onClick={onClose} title="Close window">
                <X size={18} />
              </button>
            </header>

            <div className="section-window-body">{children}</div>
          </motion.section>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
