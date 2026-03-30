// StatusWidget.jsx
// Dashboard widget for status/progress (cores, BIOS, ROMs, etc.)
import React from 'react';

export default function StatusWidget({ icon, label, value, status, color }) {
  return (
    <div className="status-widget" style={{ borderColor: color }}>
      <div className="widget-icon">{icon}</div>
      <div className="widget-label">{label}</div>
      <div className="widget-value">{value}</div>
      {status && <div className={`widget-status ${status}`}>{status}</div>}
    </div>
  );
}
