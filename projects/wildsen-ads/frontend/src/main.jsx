import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { embeddedRoot } from "./entry.mjs";
import "./style.css";

createRoot(embeddedRoot ?? document.getElementById("root")).render(<App />);
