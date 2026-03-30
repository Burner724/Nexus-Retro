/**
 * useHelixController connects the Electron bridge to the renderer store.
 * It owns bootstrap loading, page actions, scanning, launch flows, and session commands.
 */
import {
  startTransition,
  useDeferredValue,
  useEffect,
  useEffectEvent,
  useMemo
} from "react";
import { SYSTEMS, detectSystemFromPath } from "../systems/systems.js";
import { createGameId, cleanTitleFromFilename } from "../utils/game-utils.js";
import { scanLibrary, getGamesBySystem, searchGames } from "../utils/romScanner.js";
import { createRendererLogger } from "../utils/logger.js";
import { useHelixStore } from "../store/useHelixStore.js";

const logger = createRendererLogger("controller");

function getBridge() {
  return typeof window !== "undefined" ? window.helixRetro : null;
}

function createVirtualGame(romPath) {
  const system = detectSystemFromPath(romPath);
  if (!system) {
    return null;
  }

  const filename = String(romPath || "").split(/[\\/]/).pop() || romPath;

  return {
    id: createGameId(system, romPath),
    title: cleanTitleFromFilename(filename),
    system,
    romPath,
    filename,
    fileSize: 0,
    favorite: false,
    lastPlayed: null,
    playCount: 0,
    coverPath: "",
    screenshotPath: "",
    description: "",
    releaseYear: "",
    genre: "",
    totalPlayTimeMs: 0,
    availableStateSlots: [],
    stateSlotCount: 0,
    lastStateSlot: null,
    lastStateSavedAt: null,
    resumeAvailable: false,
    resumeUpdatedAt: null
  };
}

export function useHelixController() {
  const store = useHelixStore();
  const deferredLibraryQuery = useDeferredValue(store.libraryQuery);
  const selectionOverlay = store.selectionOverlay;

  const continueGames = useMemo(() => {
    const gameLookup = new Map(store.libraryData.games.map((game) => [game.id, game]));
    return store.recentSessions.map((session) => gameLookup.get(session.gameId)).filter(Boolean);
  }, [store.libraryData.games, store.recentSessions]);

  const installedCoreCount = useMemo(
    () => store.systems.filter((system) => system.coreInstalled).length,
    [store.systems]
  );

  const readyBiosCount = useMemo(
    () =>
      Object.values(store.biosStatus).filter((entry) =>
        ["installed", "not required"].includes(String(entry?.status || "").toLowerCase())
      ).length,
    [store.biosStatus]
  );

  const filteredGames = useMemo(() => {
    const systemGames = getGamesBySystem(store.libraryData.games, store.libraryFilter);
    return searchGames(systemGames, deferredLibraryQuery);
  }, [deferredLibraryQuery, store.libraryData.games, store.libraryFilter]);

  const overlayGame = useMemo(() => {
    if (selectionOverlay?.type !== "game") {
      return null;
    }

    return (
      store.libraryData.games.find((game) => game.id === selectionOverlay.gameId) ||
      (store.emulatorState?.game?.id === selectionOverlay.gameId ? store.emulatorState.game : null) ||
      null
    );
  }, [selectionOverlay, store.libraryData.games, store.emulatorState]);

  const overlaySystem = useMemo(() => {
    if (selectionOverlay?.type !== "system") {
      return null;
    }

    return store.systems.find((system) => system.id === selectionOverlay.systemId) || null;
  }, [selectionOverlay, store.systems]);

  const overlaySystemGames = useMemo(() => {
    if (!overlaySystem) {
      return [];
    }

    const seen = new Set();
    const ranked = [];
    const addGame = (game) => {
      if (!game || game.system !== overlaySystem.id || seen.has(game.id)) {
        return;
      }

      seen.add(game.id);
      ranked.push(game);
    };

    store.recentGames.forEach(addGame);
    store.favorites.forEach(addGame);
    store.libraryData.games.forEach(addGame);

    return ranked.slice(0, 8);
  }, [overlaySystem, store.recentGames, store.favorites, store.libraryData.games]);

  const commandDeckGame = useMemo(
    () =>
      store.emulatorState?.game ||
      store.selectedGame ||
      continueGames[0] ||
      store.recentGames[0] ||
      null,
    [continueGames, store.emulatorState, store.recentGames, store.selectedGame]
  );

  const handleLaunchPath = useEffectEvent((launchPath) => {
    const requestedGame = createVirtualGame(launchPath);
    if (!requestedGame) {
      store.setStatus({
        kind: "error",
        message: "That file type is not supported."
      });
      return;
    }

    void launchGame(requestedGame);
  });

  async function refreshControllers() {
    const bridge = getBridge();
    if (!bridge?.input) {
      return [];
    }

    const controllers = bridge.input.detectControllers();
    store.setControllers(controllers);
    return controllers;
  }

  async function reloadBootstrap(successMessage) {
    const bridge = getBridge();
    if (!bridge?.getBootstrap) {
      throw new Error("Nexus Retro bridge is unavailable.");
    }

    logger.info("Reloading bootstrap state.");
    const data = await bridge.getBootstrap();
    startTransition(() => {
      store.hydrateBootstrap(data);
    });

    if (successMessage) {
      store.setStatus({
        kind: "ready",
        message: successMessage
      });
    }

    return data;
  }

  async function runTask(workingMessage, task, successMessage) {
    store.setStatus({
      kind: "working",
      message: workingMessage
    });

    try {
      const result = await task();
      if (successMessage) {
        store.setStatus({
          kind: "ready",
          message: successMessage
        });
      }
      return result;
    } catch (error) {
      logger.error("Task failed.", {
        workingMessage,
        message: error.message
      });
      store.setStatus({
        kind: "error",
        message: error.message
      });
      throw error;
    }
  }

  useEffect(() => {
    let active = true;
    const bridge = getBridge();

    if (!bridge) {
      store.setStatus({
        kind: "error",
        message: "Renderer bridge failed to initialize."
      });
      return () => {
        active = false;
      };
    }

    const stopLog = bridge.onLog((entry) => {
      store.appendLog(entry);
    });
    const stopStatus = bridge.onStatus((nextStatus) => {
      if (!nextStatus?.message) {
        return;
      }

      store.setStatus({
        kind: nextStatus.kind || "ready",
        message: nextStatus.message
      });
    });
    const stopCore = bridge.onCoreProgress((progress) => {
      store.setCoreProgress(progress);
    });
    const stopLaunch = bridge.onLaunchRequest((payload) => {
      if (!payload?.path) {
        return;
      }

      handleLaunchPath(payload.path);
    });

    refreshControllers();

    bridge
      .getBootstrap()
      .then((data) => {
        if (!active) {
          return;
        }

        logger.info("Bootstrap loaded.", {
          systems: data.systems?.length || 0,
          games: data.library?.games?.length || 0
        });

        startTransition(() => {
          store.hydrateBootstrap(data);
        });

        store.setStatus({
          kind: "ready",
          message: "Nexus Retro ready."
        });

        if (data.startupLaunchPath) {
          store.setStatus({
            kind: "working",
            message: "Opening selected ROM..."
          });
          handleLaunchPath(data.startupLaunchPath);
        }

        const splashDelay = data.settings?.general?.showSplashOnLaunch ? 1500 : 180;
        window.setTimeout(() => {
          if (active) {
            store.setSplashVisible(false);
          }
        }, splashDelay);
      })
      .catch((error) => {
        if (!active) {
          return;
        }

        logger.error("Bootstrap failed.", {
          message: error.message
        });
        store.setStatus({
          kind: "error",
          message: error.message
        });
      });

    return () => {
      active = false;
      stopLog();
      stopStatus();
      stopCore();
      stopLaunch();
    };
  }, []);

  useEffect(() => {
    if (!store.selectedGameId) {
      store.setSelectedGameScreenshots([]);
      return;
    }

    const bridge = getBridge();
    if (!bridge?.metadata) {
      store.setSelectedGameScreenshots([]);
      return;
    }

    let active = true;
    bridge.metadata
      .getScreenshotsForGame({ gameId: store.selectedGameId })
      .then((shots) => {
        if (active) {
          store.setSelectedGameScreenshots(shots);
        }
      })
      .catch(() => {
        if (active) {
          store.setSelectedGameScreenshots([]);
        }
      });

    return () => {
      active = false;
    };
  }, [store.selectedGameId, store.libraryData]);

  useEffect(() => {
    if (selectionOverlay?.type !== "game" || !selectionOverlay.gameId) {
      store.setOverlayGameScreenshots([]);
      return;
    }

    const bridge = getBridge();
    if (!bridge?.metadata) {
      store.setOverlayGameScreenshots([]);
      return;
    }

    let active = true;
    bridge.metadata
      .getScreenshotsForGame({ gameId: selectionOverlay.gameId })
      .then((shots) => {
        if (active) {
          store.setOverlayGameScreenshots(shots);
        }
      })
      .catch(() => {
        if (active) {
          store.setOverlayGameScreenshots([]);
        }
      });

    return () => {
      active = false;
    };
  }, [selectionOverlay, store.libraryData]);

  async function openRomPicker() {
    const bridge = getBridge();
    const result = await bridge.dialogs.chooseFile({
      title: "Choose a ROM",
      filters: [
        {
          name: "Supported ROMs",
          extensions: ["gb", "gbc", "gba", "sfc", "smc", "z64", "n64", "v64"]
        }
      ]
    });

    if (!result.path) {
      return;
    }

    const virtualGame = createVirtualGame(result.path);
    if (!virtualGame) {
      throw new Error("That file does not match a supported ROM type.");
    }

    await launchGame(virtualGame);
  }

  async function launchGame(game, options = {}) {
    const bridge = getBridge();
    const wantsResume = Boolean(options.resume && game?.resumeAvailable);

    await runTask(wantsResume ? `Resuming ${game.title}...` : `Launching ${game.title}...`, async () => {
      if (store.emulatorState?.game?.id === game.id) {
        store.setSelectedGame(game);
        store.setCurrentPage("now-playing");
        store.setPauseVisible(false);
        await reloadBootstrap(`${game.title} ready.`);
        return;
      }

      if (store.emulatorState?.game?.id && store.emulatorState.game.id !== game.id) {
        await bridge.emulation.stopEmulation();
      }

      await bridge.emulation.loadCore({ system: game.system });
      await bridge.emulation.loadROM({ path: game.romPath });
      await bridge.emulation.startEmulation();

      let successMessage = `${game.title} launched.`;
      if (wantsResume) {
        try {
          await bridge.emulation.loadState({ slot: "resume" });
          successMessage = `${game.title} resumed.`;
        } catch {
          successMessage = `${game.title} launched.`;
        }
      }

      store.setSelectedGame(game);
      store.closeSelectionOverlay();
      store.setCurrentPage("now-playing");
      store.setPauseVisible(false);
      await reloadBootstrap(successMessage);
    });
  }

  async function resumeGame(game) {
    await launchGame(game, {
      resume: true
    });
  }

  async function toggleFavorite(game) {
    const bridge = getBridge();
    await runTask(`Updating favorite for ${game.title}...`, async () => {
      await bridge.metadata.saveGameMetadata({
        gameId: game.id,
        data: {
          favorite: !game.favorite,
          title: game.title,
          description: game.description,
          releaseYear: game.releaseYear,
          genre: game.genre
        }
      });
      await reloadBootstrap("Favorite state updated.");
    });
  }

  async function saveMetadata(gameId, data) {
    const bridge = getBridge();
    await runTask("Saving game metadata...", async () => {
      await bridge.metadata.saveGameMetadata({
        gameId,
        data
      });
      await reloadBootstrap("Metadata saved.");
      store.setSelectedGameById(gameId);
    });
  }

  async function importCoverArt(gameId) {
    const bridge = getBridge();
    await runTask("Importing cover art...", async () => {
      await bridge.metadata.importCoverArt({ gameId });
      await reloadBootstrap("Cover art imported.");
    });
  }

  async function importScreenshot(gameId) {
    const bridge = getBridge();
    await runTask("Importing screenshot...", async () => {
      await bridge.metadata.importScreenshot({ gameId });
      await reloadBootstrap("Screenshot imported.");
    });
  }

  async function installCore(systemId) {
    const bridge = getBridge();
    await runTask(`Installing ${SYSTEMS[systemId].label} core...`, async () => {
      await bridge.cores.installCore({ system: systemId });
      await reloadBootstrap(`${SYSTEMS[systemId].label} core updated.`);
    });
  }

  async function installAllCores() {
    const bridge = getBridge();
    await runTask("Installing all cores...", async () => {
      await bridge.cores.installAllCores();
      await reloadBootstrap("All configured cores installed.");
    });
  }

  async function updateAllCores() {
    const bridge = getBridge();
    await runTask("Updating all cores...", async () => {
      await bridge.cores.updateAllCores();
      await reloadBootstrap("All cores updated.");
    });
  }

  async function verifyCore(systemId) {
    const bridge = getBridge();
    const result = await runTask(`Verifying ${SYSTEMS[systemId].label} core...`, async () =>
      bridge.cores.verifyCore({ system: systemId })
    );

    store.setStatus({
      kind: result.valid ? "ready" : "error",
      message: result.reason
    });
  }

  async function chooseBiosDirectory() {
    const bridge = getBridge();
    await runTask("Choosing BIOS directory...", async () => {
      await bridge.bios.setBIOSDirectory({});
      await reloadBootstrap("BIOS directory updated.");
    });
  }

  async function importBiosFiles() {
    const bridge = getBridge();
    await runTask("Importing BIOS files...", async () => {
      const result = await bridge.bios.importBIOSFiles({});
      if (result?.canceled) {
        store.setStatus({
          kind: "ready",
          message: "BIOS import canceled."
        });
        return;
      }

      const importedCount = Number(result?.imported?.length || 0);
      const ignoredCount = Number(result?.ignored?.length || 0);
      await reloadBootstrap(
        importedCount > 0
          ? `Imported ${importedCount} BIOS file${importedCount === 1 ? "" : "s"}${ignoredCount ? `, ignored ${ignoredCount}.` : "."}`
          : ignoredCount > 0
            ? `No matching BIOS files imported. Ignored ${ignoredCount}.`
            : "BIOS import complete."
      );
    });
  }

  async function saveSettings(nextSettings) {
    const bridge = getBridge();
    await runTask("Saving settings...", async () => {
      await bridge.settings.save(nextSettings);
      await reloadBootstrap("Settings saved.");
    });
  }

  async function resetSettings() {
    const bridge = getBridge();
    await runTask("Resetting settings...", async () => {
      await bridge.settings.reset();
      await reloadBootstrap("Settings reset to defaults.");
    });
  }

  async function exportSettings() {
    const bridge = getBridge();
    await runTask("Exporting settings...", async () => {
      await bridge.settings.export({});
      store.setStatus({
        kind: "ready",
        message: "Settings export completed."
      });
    });
  }

  async function importSettings() {
    const bridge = getBridge();
    await runTask("Importing settings...", async () => {
      await bridge.settings.import({});
      await reloadBootstrap("Settings imported.");
    });
  }

  async function addRomPath(systemId) {
    const bridge = getBridge();
    const selection = await bridge.dialogs.chooseDirectory({
      title: `Choose ${SYSTEMS[systemId].label} ROM folder`
    });
    if (!selection.path) {
      return;
    }

    const nextPaths = [...(store.settings?.paths?.roms?.[systemId] || [])];
    if (!nextPaths.includes(selection.path)) {
      nextPaths.push(selection.path);
    }

    await saveSettings({
      paths: {
        roms: {
          [systemId]: nextPaths
        }
      }
    });
  }

  async function rescanLibrary() {
    const bridge = getBridge();
    await runTask("Scanning ROM library...", async () => {
      await scanLibrary(bridge.library);
      await reloadBootstrap("Library scan complete.");
    });
  }

  async function handlePauseToggle() {
    const bridge = getBridge();
    if (store.emulatorState?.paused) {
      await bridge.emulation.resumeEmulation();
      store.setPauseVisible(false);
      await reloadBootstrap("Session resumed.");
      return;
    }

    await bridge.emulation.pauseEmulation();
    store.setPauseVisible(true);
    await reloadBootstrap("Session paused.");
  }

  async function handleResume() {
    await getBridge().emulation.resumeEmulation();
    store.setPauseVisible(false);
    await reloadBootstrap("Session resumed.");
  }

  async function handleSaveState(slot) {
    const bridge = getBridge();
    await runTask(`Saving state slot ${slot}...`, async () => {
      await bridge.emulation.saveState({ slot });
      await reloadBootstrap(`Saved slot ${slot}.`);
    });
  }

  async function handleLoadState(slot) {
    const bridge = getBridge();
    await runTask(`Loading state slot ${slot}...`, async () => {
      await bridge.emulation.loadState({ slot });
      await reloadBootstrap(`Loaded state slot ${slot}.`);
    });
  }

  async function handleScreenshot() {
    const bridge = getBridge();
    await runTask("Capturing screenshot...", async () => {
      await bridge.emulation.takeScreenshot();
      await reloadBootstrap("Screenshot captured.");
    });
  }

  async function handleExitGame() {
    const bridge = getBridge();
    await runTask("Stopping emulation...", async () => {
      await bridge.emulation.stopEmulation();
      store.closeSelectionOverlay();
      store.setPauseVisible(false);
      store.setCurrentPage("home");
      await reloadBootstrap("Session saved.");
    });
  }

  async function changeMapping(systemId, mappingPatch) {
    await getBridge().input.setInputMapping({
      system: systemId,
      mapping: mappingPatch
    });
    await reloadBootstrap("Input mapping updated.");
  }

  async function resetMappings(systemId) {
    await getBridge().input.resetInputMappings({
      system: systemId
    });
    await reloadBootstrap("Mappings reset.");
  }

  function navigate(page) {
    store.closeSelectionOverlay();
    store.setCurrentPage(page);
  }

  function openDetails(gameId) {
    store.openGameOverlay(gameId);
  }

  function openSystem(systemId) {
    store.openSystemOverlay(systemId);
  }

  function browseSystem(systemId) {
    store.closeSelectionOverlay();
    store.setLibraryFilter(systemId);
    store.setCurrentPage("library");
  }

  function openCoreSetup() {
    store.closeSelectionOverlay();
    store.setCurrentPage("core-setup");
  }

  function openBiosSetup() {
    store.closeSelectionOverlay();
    store.setCurrentPage("bios-setup");
  }

  function manageGame(gameId) {
    store.closeSelectionOverlay();
    store.setSelectedGameById(gameId);
    store.setCurrentPage("details");
  }

  function closeSelectionOverlay() {
    store.closeSelectionOverlay();
  }

  async function launchSelectedOrResume() {
    if (!store.selectedGame) {
      return;
    }

    if (store.selectedGame.resumeAvailable) {
      await resumeGame(store.selectedGame);
      return;
    }

    await launchGame(store.selectedGame);
  }

  return {
    ...store,
    continueGames,
    installedCoreCount,
    readyBiosCount,
    filteredGames,
    selectionOverlay,
    overlayGame,
    overlaySystem,
    overlaySystemGames,
    overlayGameScreenshots: store.overlayGameScreenshots,
    commandDeckGame,
    refreshControllers,
    reloadBootstrap,
    navigate,
    openRomPicker,
    launchSelectedOrResume,
    launchGame,
    resumeGame,
    toggleFavorite,
    saveMetadata,
    importCoverArt,
    importScreenshot,
    installCore,
    installAllCores,
    updateAllCores,
    verifyCore,
    chooseBiosDirectory,
    importBiosFiles,
    saveSettings,
    resetSettings,
    exportSettings,
    importSettings,
    addRomPath,
    rescanLibrary,
    handlePauseToggle,
    handleResume,
    handleSaveState,
    handleLoadState,
    handleScreenshot,
    handleExitGame,
    changeMapping,
    resetMappings,
    openDetails,
    openSystem,
    browseSystem,
    openCoreSetup,
    openBiosSetup,
    manageGame,
    closeSelectionOverlay
  };
}
