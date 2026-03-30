/**
 * UI formatting helpers keep view components free of repeated display logic.
 * They handle bytes, time, dates, status tones, and system labels for the renderer.
 */
import { SYSTEMS } from "../systems/systems.js";

export function formatBytes(value) {
  const bytes = Number(value || 0);
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  const units = ["KB", "MB", "GB", "TB"];
  let current = bytes / 1024;
  let unitIndex = 0;

  while (current >= 1024 && unitIndex < units.length - 1) {
    current /= 1024;
    unitIndex += 1;
  }

  return `${current.toFixed(current >= 100 ? 0 : 1)} ${units[unitIndex]}`;
}

export function formatRelativeDate(value) {
  if (!value) {
    return "Never played";
  }

  const timestamp = new Date(value).getTime();
  const diffMs = Date.now() - timestamp;
  const diffMinutes = Math.round(diffMs / 60000);

  if (diffMinutes < 1) {
    return "Just now";
  }

  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }

  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }

  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }

  return new Date(value).toLocaleDateString();
}

export function formatPlayTime(milliseconds) {
  const totalMinutes = Math.floor(Number(milliseconds || 0) / 60000);
  if (!totalMinutes) {
    return "0m";
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (!hours) {
    return `${minutes}m`;
  }

  return `${hours}h ${minutes}m`;
}

export function statusTone(value) {
  const normalized = String(value || "").toLowerCase();
  if (normalized === "installed" || normalized === "ready" || normalized === "not required") {
    return "good";
  }

  if (normalized === "missing" || normalized === "error") {
    return "bad";
  }

  return "neutral";
}

export function getSystemLabel(systemId) {
  return SYSTEMS[systemId]?.label || systemId;
}
