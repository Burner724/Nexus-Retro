/**
 * useHelixStore is the central state container for the renderer.
 * It keeps navigation, bootstrap data, and active session state in one beginner-friendly place.
 */
import { create } from "zustand";

const DEFAULT_LIBRARY = {
  scannedAt: null,
  games: []
};

const DEFAULT_SETTINGS = {
  general: {},
  display: {},
  audio: {},
  input: {},
  paths: {
    roms: {
      gbc: [],
      gba: [],
      snes: [],
      n64: []
    }
  },
  systems: {}
};

const DEFAULT_STATUS = {
  kind: "loading",
  message: "Booting Nexus Retro..."
};

function resolveSelectedGame(library, runtime, selectedGameId) {
  return (
    library.games.find((game) => game.id === selectedGameId) ||
    (runtime?.game
      ? library.games.find((game) => game.id === runtime.game.id) || runtime.game
      : null) ||
    null
  );
}

function normalizeGames(games) {
  return (Array.isArray(games) ? games : []).map((game) => ({
    id: game?.id || "",
    title: game?.title || "Unknown Game",
    system: game?.system || "unknown",
    romPath: game?.romPath || "",
    filename: game?.filename || "",
    fileSize: Number(game?.fileSize || 0),
    favorite: Boolean(game?.favorite),
    lastPlayed: game?.lastPlayed || null,
    playCount: Number(game?.playCount || 0),
    coverPath: game?.coverPath || "",
    screenshotPath: game?.screenshotPath || "",
    description: game?.description || "",
    releaseYear: game?.releaseYear || "",
    genre: game?.genre || "",
    totalPlayTimeMs: Number(game?.totalPlayTimeMs || 0),
    availableStateSlots: Array.isArray(game?.availableStateSlots) ? game.availableStateSlots : [],
    stateSlotCount: Number(game?.stateSlotCount || 0),
    lastStateSlot: game?.lastStateSlot || null,
    lastStateSavedAt: game?.lastStateSavedAt || null,
    resumeAvailable: Boolean(game?.resumeAvailable),
    resumeUpdatedAt: game?.resumeUpdatedAt || null
  }));
}

function normalizeLibraryData(library) {
  return {
    scannedAt: library?.scannedAt || null,
    games: normalizeGames(library?.games)
  };
}

function normalizeSettings(settings) {
  return {
    ...DEFAULT_SETTINGS,
    ...(settings || {}),
    paths: {
      ...DEFAULT_SETTINGS.paths,
      ...(settings?.paths || {}),
      roms: {
        ...DEFAULT_SETTINGS.paths.roms,
        ...(settings?.paths?.roms || {})
      }
    }
  };
}

export const useHelixStore = create((set, get) => ({
  productName: "Nexus Retro",
  currentPage: "home",
  selectedSystem: "all",
  selectedGameId: null,
  selectedGame: null,
  selectionOverlay: null,
  favorites: [],
  recentGames: [],
  emulatorState: null,
  coreStatus: {},
  biosStatus: {},
  settings: null,
  systems: [],
  libraryData: DEFAULT_LIBRARY,
  recentSessions: [],
  inputMappings: null,
  directories: {},
  logs: [],
  status: DEFAULT_STATUS,
  coreProgress: null,
  selectedGameScreenshots: [],
  overlayGameScreenshots: [],
  controllers: [],
  controllerSystem: "gbc",
  libraryQuery: "",
  libraryFilter: "all",
  pauseVisible: false,
  splashVisible: true,
  hydrateBootstrap(data) {
    set((state) => {
      const libraryData = normalizeLibraryData(data.library || DEFAULT_LIBRARY);
      const emulatorState = data.runtime || null;
      const selectedGameId = state.selectedGameId || emulatorState?.game?.id || null;

      return {
        productName: data.productName || state.productName,
        systems: data.systems || [],
        libraryData,
        recentGames: normalizeGames(data.recentGames || []),
        favorites: normalizeGames(data.favoriteGames || []),
        recentSessions: data.recentSessions || [],
        settings: normalizeSettings(data.settings),
        inputMappings: data.inputMappings || null,
        biosStatus: data.biosStatus || {},
        coreStatus: data.coreStatus || {},
        emulatorState,
        directories: data.directories || {},
        logs: data.logs || [],
        selectedGameId,
        selectedGame: resolveSelectedGame(libraryData, emulatorState, selectedGameId)
      };
    });
  },
  appendLog(entry) {
    set((state) => ({
      logs: [...state.logs.slice(-39), entry]
    }));
  },
  setCurrentPage(currentPage) {
    set({ currentPage });
  },
  setSelectedSystem(selectedSystem) {
    set({ selectedSystem });
  },
  setSelectedGameById(selectedGameId) {
    const state = get();
    set({
      selectedGameId,
      selectedGame: resolveSelectedGame(state.libraryData, state.emulatorState, selectedGameId)
    });
  },
  setSelectedGame(selectedGame) {
    set({
      selectedGameId: selectedGame?.id || null,
      selectedGame: selectedGame || null
    });
  },
  openGameOverlay(gameId) {
    set({
      selectionOverlay: {
        type: "game",
        gameId
      }
    });
  },
  openSystemOverlay(systemId) {
    set({
      selectedSystem: systemId,
      selectionOverlay: {
        type: "system",
        systemId
      }
    });
  },
  closeSelectionOverlay() {
    set({
      selectionOverlay: null,
      overlayGameScreenshots: []
    });
  },
  setFavorites(favorites) {
    set({ favorites });
  },
  setRecentGames(recentGames) {
    set({ recentGames });
  },
  setEmulatorState(emulatorState) {
    set((state) => ({
      emulatorState,
      selectedGame: resolveSelectedGame(state.libraryData, emulatorState, state.selectedGameId)
    }));
  },
  setCoreStatus(coreStatus) {
    set({ coreStatus });
  },
  setBiosStatus(biosStatus) {
    set({ biosStatus });
  },
  setSettings(settings) {
    set({ settings });
  },
  setStatus(status) {
    set({ status });
  },
  setCoreProgress(coreProgress) {
    set({ coreProgress });
  },
  setSelectedGameScreenshots(selectedGameScreenshots) {
    set({ selectedGameScreenshots });
  },
  setOverlayGameScreenshots(overlayGameScreenshots) {
    set({ overlayGameScreenshots });
  },
  setControllers(controllers) {
    set({ controllers });
  },
  setControllerSystem(controllerSystem) {
    set({ controllerSystem });
  },
  setLibraryQuery(libraryQuery) {
    set({ libraryQuery });
  },
  setLibraryFilter(libraryFilter) {
    set({ libraryFilter, selectedSystem: libraryFilter });
  },
  setPauseVisible(pauseVisible) {
    set({ pauseVisible });
  },
  setSplashVisible(splashVisible) {
    set({ splashVisible });
  }
}));
