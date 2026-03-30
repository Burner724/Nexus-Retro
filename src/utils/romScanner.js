/**
 * romScanner keeps library operations readable from the renderer side.
 * It wraps the bridge scan call and exposes reusable filtering helpers for page state.
 */
import { normalizeAbsolutePath } from "./game-utils.js";

function normalizeGames(input) {
  const games = Array.isArray(input) ? input : input?.games;
  return Array.isArray(games) ? games : [];
}

function dedupeGames(games) {
  const seen = new Set();
  return normalizeGames(games).filter((game) => {
    const key = `${game.system}:${normalizeAbsolutePath(game.romPath || game.filename || game.id || "")}`;
    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

export async function scanLibrary(libraryApi = window?.helixRetro?.library) {
  if (!libraryApi?.rescan) {
    return {
      scannedAt: null,
      games: []
    };
  }

  const result = await libraryApi.rescan();
  return {
    scannedAt: result?.scannedAt || null,
    games: dedupeGames(result)
  };
}

export function getGamesBySystem(libraryOrGames, system) {
  const games = dedupeGames(libraryOrGames);
  if (!system || system === "all") {
    return games;
  }

  return games.filter((game) => game.system === system);
}

export function searchGames(libraryOrGames, query) {
  const needle = String(query || "").trim().toLowerCase();
  const games = dedupeGames(libraryOrGames);

  if (!needle) {
    return games;
  }

  return games.filter((game) => {
    const haystack = `${game.title} ${game.filename} ${game.system} ${game.description}`.toLowerCase();
    return haystack.includes(needle);
  });
}
