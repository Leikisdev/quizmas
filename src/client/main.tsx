import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { isTeamId } from "../shared/types";
import { Host } from "./pages/Host";
import { Play } from "./pages/Play";
import { Screen } from "./pages/Screen";
import { s } from "./strings";
import "./styles.css";

function App() {
  const [, first, second] = location.pathname.split("/");
  if (first === "play" && isTeamId(second)) return <Play team={second} />;
  if (first === "host") return <Host />;
  if (first === "screen") return <Screen />;
  return (
    <div className="page center">
      <h1>{s.homeTitle}</h1>
      <p className="muted">{s.homeLinks}</p>
      <p className="home-links">
        <a href="/play/a">{s.defaultTeamName("a")}</a>
        <a href="/play/b">{s.defaultTeamName("b")}</a>
        <a href="/screen">{s.screenLink}</a>
      </p>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
