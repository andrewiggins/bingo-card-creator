import { render } from "preact";
import { App } from "./components/App.tsx";
import "./styles/index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");
render(<App />, root);
