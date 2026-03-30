// ContentRow.jsx
// Horizontal row for games, systems, or quick actions

import React from 'react';
import { motion } from 'framer-motion';
import classNames from 'classnames';

export default function ContentRow({ title, children, action, className = '' }) {
  return (
    <section className={classNames('content-row', className)}>
      <motion.div
        className="row-header"
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      >
        <h2>{title}</h2>
        {action ? <div className="row-action">{action}</div> : null}
      </motion.div>
      <motion.div
        className="row-scroll"
        initial={{ opacity: 0, x: 48 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
      >
        {children}
      </motion.div>
    </section>
  );
}
