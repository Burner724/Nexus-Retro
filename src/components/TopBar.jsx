// TopBar.jsx
// Premium top bar for Nexus Retro dashboard
import React from 'react';

export default function TopBar({ appName, profile, time, status, actions }) {
  return (
    <header className="topbar-shell">
      <div className="topbar-left">
        <span className="topbar-logo">{appName || 'Nexus Retro'}</span>
      </div>
      <div className="topbar-center">{status}</div>
      <div className="topbar-right">
        {actions}
        <span className="topbar-profile">{profile || 'Player 1'}</span>
        <span className="topbar-time">{time || '--:--'}</span>
      </div>
    </header>
  );
}
