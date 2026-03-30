// QuickActionCard.jsx
// Card for quick launch/setup actions
import React from 'react';

export default function QuickActionCard({ icon, label, onClick }) {
  return (
    <button className="quick-action-card focusable" onClick={onClick} tabIndex={0}>
      <div className="quick-action-icon">{icon}</div>
      <div className="quick-action-label">{label}</div>
    </button>
  );
}
