// HeroBanner.jsx
// Premium hero section for featured/continue game
import React from 'react';
import { motion } from 'framer-motion';

export default function HeroBanner({ game, onPlay, background }) {
  return (
    <motion.section
      className="hero-banner immersive-hero"
      initial={{ opacity: 0, y: -80, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
      style={{
        background: background
          ? `linear-gradient(120deg, rgba(16,18,23,0.98) 60%, rgba(79,209,255,0.13) 100%), url(${background}) center/cover no-repeat`
          : 'var(--color-glass)'
      }}
    >
      <div className="hero-bg-anim" />
      <div className="hero-content cinematic">
        {game?.cover && (
          <motion.img
            className="hero-art big"
            src={game.cover}
            alt="cover art"
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3, duration: 1, ease: [0.22, 1, 0.36, 1] }}
          />
        )}
        <div className="hero-meta">
          <span className="eyebrow">{game?.system || 'Featured'}</span>
          <h1 className="hero-title cinematic">{game?.title || 'Continue Playing'}</h1>
          <div className="hero-actions">
            <motion.button
              className="focusable hero-play-btn"
              whileHover={{ scale: 1.08, boxShadow: '0 0 0 6px var(--color-accent), 0 4px 48px 0 var(--color-accent-glow)' }}
              whileTap={{ scale: 0.97 }}
              onClick={onPlay}
            >
              <span className="hero-play-icon">▶</span> {game ? 'Resume' : 'Play'}
            </motion.button>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
