import { render } from "preact";
import { App } from "./components/App.tsx";
import { startSavingSettings } from "./model.ts";
import "@fontsource-variable/instrument-sans";
import "./styles/index.css";
import "./styles/app.css";

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");
startSavingSettings();
render(<App />, root);
