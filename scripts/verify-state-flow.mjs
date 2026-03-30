import path from "node:path";
import fs from "fs-extra";
import { app } from "electron";
import { createGameId } from "../src/utils/game-utils.js";
import { createSessionManager } from "../electron/services/session-manager.js";
import { createEmulationManager } from "../electron/services/emulation-manager.js";

function createSilentLogger() {
  const entries = [];

  function scoped(scope) {
    return {
      info(message, meta = null) {
        entries.push({ level: "info", scope, message, meta });
      },
      warn(message, meta = null) {
        entries.push({ level: "warn", scope, message, meta });
      },
      error(message, meta = null) {
        entries.push({ level: "error", scope, message, meta });
      },
      child(childScope) {
        return scoped(`${scope}:${childScope}`);
      },
      list() {
        return [...entries];
      }
    };
  }

  return scoped("retro");
}

async function main() {
  await app.whenReady();

  const root = path.join(process.cwd(), "cache", "diagnostics", "state-flow");
  const romPath = path.join(root, "roms", "state-flow-test.gbc");
  const paths = {
    appRoot: process.cwd(),
    writableRoot: root,
    cacheDir: path.join(root, "cache"),
    configDir: path.join(root, "config"),
    logsDir: path.join(root, "logs"),
    statesRoot: path.join(root, "states"),
    screenshotsRoot: path.join(root, "screenshots"),
    screenshotGameRoot: path.join(root, "screenshots", "by-game"),
    sessionFile: path.join(root, "config", "sessions.json")
  };

  await fs.remove(root);
  await fs.ensureDir(path.dirname(romPath));
  await fs.ensureDir(paths.statesRoot);
  await fs.ensureDir(paths.screenshotGameRoot);
  await fs.writeFile(romPath, "nexus-retro-state-test");

  const logger = createSilentLogger();
  const sessionManager = createSessionManager({
    paths,
    logger: logger.child("sessions")
  });

  const settingsManager = {
    async loadSettings() {
      return {
        general: {
          performancePreset: "balanced"
        }
      };
    }
  };

  const coreManager = {
    async getCorePath() {
      return null;
    }
  };

  const emulationManager = await createEmulationManager({
    paths,
    logger: logger.child("emulation"),
    coreManager,
    settingsManager,
    sessionManager
  });

  const gameId = createGameId("gbc", romPath);

  await emulationManager.loadCore("gbc");
  await emulationManager.loadROM(romPath);
  await emulationManager.startEmulation();

  for (let index = 0; index < 5; index += 1) {
    await emulationManager.runFrame();
  }

  await emulationManager.saveState("1");

  for (let index = 0; index < 8; index += 1) {
    await emulationManager.runFrame();
  }

  const beforeLoad = await emulationManager.getSystemInfo();
  await emulationManager.loadState("1");
  const afterLoad = await emulationManager.getSystemInfo();
  await emulationManager.stopEmulation();

  const stats = await sessionManager.getGameStats(gameId);
  const slotOnePath = path.join(paths.statesRoot, `${gameId}-slot-1.json`);
  const resumePath = path.join(paths.statesRoot, `${gameId}-slot-resume.json`);

  const summary = {
    beforeLoadFrameCount: beforeLoad.frameCount,
    afterLoadFrameCount: afterLoad.frameCount,
    slotOneExists: await fs.pathExists(slotOnePath),
    resumeExists: await fs.pathExists(resumePath),
    lastStateSlot: stats.lastStateSlot,
    savedSlots: Object.keys(stats.saveStates || {})
  };

  const passed =
    summary.beforeLoadFrameCount > summary.afterLoadFrameCount &&
    summary.afterLoadFrameCount === 5 &&
    summary.slotOneExists &&
    summary.resumeExists &&
    summary.savedSlots.includes("1") &&
    summary.savedSlots.includes("resume");

  if (!passed) {
    console.error(JSON.stringify(summary, null, 2));
    app.exit(1);
    return;
  }

  console.log(JSON.stringify(summary, null, 2));
  app.exit(0);
}

main().catch((error) => {
  console.error(error);
  app.exit(1);
});
