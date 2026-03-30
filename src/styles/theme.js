// theme.js
// Central theme and color system for Nexus Retro

export const theme = {
  colors: {
    background: '#101217',
    panel: 'rgba(24, 26, 32, 0.92)',
    glass: 'rgba(32, 36, 48, 0.7)',
    accent: '#ff6a92', // Helix pink
    accentGlow: 'rgba(255, 106, 146, 0.35)',
    cyan: '#4fd1ff',
    cyanGlow: 'rgba(79, 209, 255, 0.22)',
    text: '#f3f4f8',
    subtext: '#b0b3c6',
    card: 'rgba(28, 30, 38, 0.98)',
    cardGlow: 'rgba(255, 106, 146, 0.10)',
    focus: '#fff',
    error: '#ff4d6d',
    warning: '#ffb86b',
    success: '#4be38a',
    overlay: 'rgba(16,18,23,0.85)'
  },
  radii: {
    card: '22px',
    button: '16px',
    focus: '18px'
  },
  shadows: {
    card: '0 4px 32px 0 rgba(255,106,146,0.08)',
    focus: '0 0 0 3px #ff6a92, 0 2px 16px 0 #ff6a92'
  },
  fonts: {
    heading: 'Poppins, Segoe UI, Arial, sans-serif',
    body: 'Inter, Segoe UI, Arial, sans-serif'
  }
};
