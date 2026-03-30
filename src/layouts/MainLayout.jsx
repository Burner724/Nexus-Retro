/**
 * MainLayout assembles the persistent Nexus Retro shell.
 * It owns the sidebar, top navigation, page transition area, and right-rail panels.
 */
import { AnimatePresence, motion } from "framer-motion";
import Sidebar from "../components/Sidebar.jsx";
import TopNav from "../components/TopNav.jsx";
import SplashScreen from "../components/SplashScreen.jsx";
import SectionWindow from "../components/SectionWindow.jsx";

export default function MainLayout({
  currentPage,
  onNavigate,
  runtime,
  coreProgress,
  topNavProps,
  pageContent,
  sectionWindowTitle,
  sectionWindowContent,
  rightRail,
  splashVisible,
  splashStatusText
}) {
  return (
    <div className="app-shell">
      <div className="background-mesh" />
      <Sidebar
        page={currentPage}
        onNavigate={onNavigate}
        runtime={runtime}
        coreProgress={coreProgress}
      />

      <main className="content-shell">
        <TopNav {...topNavProps} />
        <div className="workspace-shell">
          <AnimatePresence mode="wait">
            <motion.div
              key="workspace-home"
              className="page-shell"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24 }}
            >
              {pageContent}
            </motion.div>
          </AnimatePresence>

          <SectionWindow
            open={Boolean(sectionWindowContent)}
            title={sectionWindowTitle}
            onClose={() => onNavigate("home")}
          >
            {sectionWindowContent}
          </SectionWindow>
        </div>
        <section className="utility-shell" aria-label="Command tray">
          {rightRail}
        </section>
      </main>
      <SplashScreen visible={splashVisible} statusText={splashStatusText} />
    </div>
  );
}
