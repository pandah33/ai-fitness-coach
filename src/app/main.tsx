import { Component, StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./styles.css";

/** If stored data ever breaks a screen, offer a way out instead of a blank page. */
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="main"><div className="card" role="alert">
        <h1 className="h1">Something went wrong</h1>
        <p>Your saved data may not match this version of the app.</p>
        <button className="primary" onClick={() => { try { localStorage.removeItem("ai-fitness-coach:v1"); } catch { /* ignore */ } location.reload(); }}>Reset this browser's data</button>
      </div></main>
    );
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Boundary><App /></Boundary>
  </StrictMode>,
);
