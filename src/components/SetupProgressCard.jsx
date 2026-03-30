// SetupProgressCard.jsx
// Card for setup/progress (install, BIOS, etc.)
import React from 'react';

export default function SetupProgressCard({ title, progress, status, action }) {
  return (
    <div className="setup-progress-card">
      <div className="setup-title">{title}</div>
      <div className="setup-progress-bar">
        <div className="setup-progress-fill" style={{ width: `${progress}%` }} />
      </div>
      <div className="setup-status">{status}</div>
      {action && <div className="setup-action">{action}</div>}
    </div>
  );
}
