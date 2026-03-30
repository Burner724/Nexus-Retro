/**
 * App is the slim renderer entry that wires pages, layouts, and the Helix store together.
 * The heavier runtime behavior lives in hooks and reusable panels instead of one giant file.
 */
import { Suspense, lazy } from "react";
import MainLayout from "./layouts/MainLayout.jsx";
import CommandDeckPanel from "./components/CommandDeckPanel.jsx";
import SelectionOverlay from "./components/SelectionOverlay.jsx";
import StatusPanel from "./components/StatusPanel.jsx";
import SetupPanel from "./components/SetupPanel.jsx";
import DashboardCard from "./components/DashboardCard.jsx";
import { useHelixController } from "./hooks/useHelixController.js";
import { COMMAND_TABS, PAGE_TITLES } from "./utils/navigation.js";

const HomePage = lazy(() => import("./pages/HomePage.jsx"));
const SystemsPage = lazy(() => import("./pages/SystemsPage.jsx"));
const LibraryPage = lazy(() => import("./pages/LibraryPage.jsx"));
const GameDetailsPage = lazy(() => import("./pages/GameDetailsPage.jsx"));
const NowPlayingPage = lazy(() => import("./pages/NowPlayingPage.jsx"));
const CoreSetupPage = lazy(() => import("./pages/CoreSetupPage.jsx"));
const BIOSSetupPage = lazy(() => import("./pages/BIOSSetupPage.jsx"));
const SettingsPage = lazy(() => import("./pages/SettingsPage.jsx"));
const ControllerPage = lazy(() => import("./pages/ControllerPage.jsx"));

function renderPageById(state, pageId) {
  switch (pageId) {
    case "systems":
      return (
        <SystemsPage
          systems={state.systems}
          onInstallCore={state.installCore}
          onOpenSystem={state.openSystem}
        />
      );
    case "library":
      return (
        <LibraryPage
          games={state.filteredGames}
          systemFilter={state.libraryFilter}
          query={state.libraryQuery}
          onChangeFilter={state.setLibraryFilter}
          onChangeQuery={state.setLibraryQuery}
          onRescan={state.rescanLibrary}
          onOpenDetails={state.openDetails}
          onLaunch={state.launchGame}
          onResume={state.resumeGame}
          onToggleFavorite={state.toggleFavorite}
        />
      );
    case "details":
      return (
        <GameDetailsPage
          game={state.selectedGame}
          screenshots={state.selectedGameScreenshots}
          onSaveMetadata={state.saveMetadata}
          onLaunch={state.launchGame}
          onResume={state.resumeGame}
          onImportCoverArt={state.importCoverArt}
          onImportScreenshot={state.importScreenshot}
          onToggleFavorite={state.toggleFavorite}
        />
      );
    case "now-playing":
      return (
        <NowPlayingPage
          game={state.selectedGame}
          runtime={state.emulatorState}
          inputMappings={state.inputMappings}
          pauseVisible={state.pauseVisible}
          onPauseToggle={state.handlePauseToggle}
          onResume={state.handleResume}
          onSaveState={state.handleSaveState}
          onLoadState={state.handleLoadState}
          onScreenshot={state.handleScreenshot}
          onFavorite={() => state.selectedGame && state.toggleFavorite(state.selectedGame)}
          onExit={state.handleExitGame}
        />
      );
    case "core-setup":
      return (
        <CoreSetupPage
          systems={state.systems}
          coreStatus={state.coreStatus}
          coreProgress={state.coreProgress}
          onInstallCore={state.installCore}
          onInstallAll={state.installAllCores}
          onUpdateAll={state.updateAllCores}
          onVerifyCore={state.verifyCore}
        />
      );
    case "bios-setup":
      return (
        <BIOSSetupPage
          biosStatus={state.biosStatus}
          directory={state.directories.bios}
          onChooseDirectory={state.chooseBiosDirectory}
          onImportBios={state.importBiosFiles}
        />
      );
    case "settings":
      return (
        <SettingsPage
          settings={state.settings}
          onSaveSettings={state.saveSettings}
          onResetSettings={state.resetSettings}
          onExportSettings={state.exportSettings}
          onImportSettings={state.importSettings}
          onAddRomPath={state.addRomPath}
        />
      );
    case "controller-setup":
      return (
        <ControllerPage
          controllers={state.controllers}
          mappings={state.inputMappings}
          selectedSystem={state.controllerSystem}
          onChangeSystem={state.setControllerSystem}
          onChangeMapping={state.changeMapping}
          onResetMappings={state.resetMappings}
          onRefreshControllers={state.refreshControllers}
        />
      );
    default:
      return (
        <HomePage
          systems={state.systems}
          recentGames={state.recentGames}
          favoriteGames={state.favorites}
          continueGames={state.continueGames}
          installedCoreCount={state.installedCoreCount}
          readyBiosCount={state.readyBiosCount}
          onOpenDetails={state.openDetails}
          onLaunch={state.launchGame}
          onResume={state.resumeGame}
          onToggleFavorite={state.toggleFavorite}
          onInstallCore={state.installCore}
          onInstallAllCores={state.installAllCores}
          onOpenSystem={state.openSystem}
          onOpenCoreSetup={state.openCoreSetup}
          onOpenBiosSetup={state.openBiosSetup}
          onOpenLibrary={() => state.navigate("library")}
          onOpenSystems={() => state.navigate("systems")}
        />
      );
  }
}

export default function App() {
  const state = useHelixController();
  const sectionWindowVisible = state.currentPage !== "home";

  return (
    <>
      <MainLayout
        currentPage={state.currentPage}
        onNavigate={state.navigate}
        runtime={state.emulatorState}
        coreProgress={state.coreProgress}
        topNavProps={{
          productName: state.productName,
          pageTitle: PAGE_TITLES[state.currentPage] || "Home",
          statusMessage: state.status.message,
          commandTabs: COMMAND_TABS,
          currentPage: state.currentPage,
          onNavigate: state.navigate,
          onOpenRom: () => void state.openRomPicker(),
          onRescan: () => void state.rescanLibrary(),
          selectedGame: state.selectedGame,
          onLaunchSelected: () => void state.launchSelectedOrResume()
        }}
        pageContent={
          <Suspense
            fallback={
              <DashboardCard eyebrow="Loading" title="Preparing page">
                <div className="empty-state">Loading section...</div>
              </DashboardCard>
            }
          >
            {renderPageById(state, "home")}
          </Suspense>
        }
        sectionWindowTitle={sectionWindowVisible ? PAGE_TITLES[state.currentPage] || "Window" : ""}
        sectionWindowContent={
          sectionWindowVisible ? (
            <Suspense
              fallback={
                <DashboardCard eyebrow="Loading" title="Preparing window">
                  <div className="empty-state">Loading section...</div>
                </DashboardCard>
              }
            >
              {renderPageById(state, state.currentPage)}
            </Suspense>
          ) : null
        }
        rightRail={
          <>
            <CommandDeckPanel
              game={state.commandDeckGame}
              runtime={state.emulatorState}
              onLaunchGame={(game) =>
                void (game.resumeAvailable ? state.resumeGame(game) : state.launchGame(game))
              }
              onOpenDetails={state.openDetails}
              onOpenNowPlaying={() => state.navigate("now-playing")}
            />
            <StatusPanel
              runtime={state.emulatorState}
              libraryData={state.libraryData}
              controllers={state.controllers}
            />
            <SetupPanel
              installedCoreCount={state.installedCoreCount}
              readyBiosCount={state.readyBiosCount}
              directories={state.directories}
              onInstallAllCores={() => void state.installAllCores()}
              onOpenCoreSetup={state.openCoreSetup}
              onOpenBiosSetup={state.openBiosSetup}
              onImportBiosFiles={() => void state.importBiosFiles()}
              onChooseBiosDirectory={() => void state.chooseBiosDirectory()}
            />
          </>
        }
        splashVisible={state.splashVisible}
        splashStatusText={state.status.message}
      />

      <SelectionOverlay
        overlay={state.selectionOverlay}
        game={state.overlayGame}
        system={state.overlaySystem}
        systemGames={state.overlaySystemGames}
        screenshots={state.overlayGameScreenshots}
        onClose={state.closeSelectionOverlay}
        onBrowseSystem={state.browseSystem}
        onInstallCore={(systemId) => void state.installCore(systemId)}
        onOpenCoreSetup={state.openCoreSetup}
        onOpenBiosSetup={state.openBiosSetup}
        onOpenGame={state.openDetails}
        onLaunchGame={(game) => void state.launchGame(game)}
        onResumeGame={(game) => void state.resumeGame(game)}
        onToggleFavorite={(game) => void state.toggleFavorite(game)}
        onManageGame={state.manageGame}
      />
    </>
  );
}
