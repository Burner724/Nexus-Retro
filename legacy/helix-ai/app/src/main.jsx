import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/inter/latin.css";
import App from "./App.jsx";
import AppProviders from "./components/providers/AppProviders.jsx";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AppProviders>
      <App />
    </AppProviders>
  </React.StrictMode>
);
