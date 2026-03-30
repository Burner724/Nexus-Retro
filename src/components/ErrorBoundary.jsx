/**
 * ErrorBoundary prevents renderer crashes from failing silently.
 * It provides a friendly recovery screen and logs the error to the developer console.
 */
import React from "react";
import { createRendererLogger } from "../utils/logger.js";

const logger = createRendererLogger("ui");

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      message: ""
    };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "Unknown renderer error."
    };
  }

  componentDidCatch(error, info) {
    logger.error("Renderer failure.", {
      message: error?.message,
      stack: error?.stack,
      componentStack: info?.componentStack
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fatal-shell">
          <div className="fatal-card">
            <span className="eyebrow">Renderer Failure</span>
            <h1>Nexus Retro hit a UI error.</h1>
            <p>{this.state.message}</p>
            <button className="primary-button" onClick={() => window.location.reload()}>
              Reload app
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
