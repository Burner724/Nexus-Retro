// PageShell.jsx
// Shell for page-level layout, spacing, and transitions
import React from 'react';
import { motion } from 'framer-motion';

export default function PageShell({ children }) {
  return (
    <motion.main
      className="page-shell"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -24 }}
      transition={{ duration: 0.4 }}
    >
      {children}
    </motion.main>
  );
}
