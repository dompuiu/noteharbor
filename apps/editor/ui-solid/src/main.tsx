import App from "./app";
import { render } from "@solidjs/web";

import "./styles/tokens.css";
import "./styles/layout.css";
import "./styles/showcase.css";
import "./styles/showcase-rail.css";
import "./styles/showcase-catalog.css";
import "./styles/showcase-picker.css";
import "./styles/showcase-manager.css";
import "./styles/components.css";
import "./styles/table-shell.css";
import "./styles/table.css";
import "./styles/table-filters.css";
import "./styles/table-footer.css";
import "./styles/note-editor.css";
import "./styles/import.css";
import "./styles/tags.css";
import "./styles/note-editor-media.css";
import "./styles/dialogs.css";
import "./styles/slideshow.css";
import "./styles/image-popover.css";
import "./styles/slide-details.css";
import "./styles/scrape.css";
import "./styles/shortcuts.css";
import "./styles/position-picker.css";
import "./styles/named-records.css";
import "./styles/all-notes.css";
import "./styles/showcase-canvas.css";

const container = document.querySelector("#root");

if (!container) {
  throw new Error("Root element not found");
}

render(() => <App />, container);
