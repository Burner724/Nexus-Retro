import { Suspense, lazy } from "react";

const Dashboard = lazy(() => import("./Dashboard.jsx"));
const SpecsWindow = lazy(() => import("./SpecsWindow.jsx"));

function readView() {
  if (typeof window === "undefined") {
    return "dashboard";
  }

  const hash = window.location.hash.replace(/^#/, "").trim().toLowerCase();
  return hash === "specs" ? "specs" : "dashboard";
}

export default function App() {
  return (
    <Suspense fallback={null}>
      {readView() === "specs" ? <SpecsWindow /> : <Dashboard />}
    </Suspense>
  );
}
