import React from "react";
import ReactDOM from "react-dom/client";
import allNotesColumnsModule from "./lib/all-notes-columns";
import appModule from "./app";
import notesTableStateModule from "./lib/notes-table-state";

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
import domTypeGuards from "./lib/dom-guards";

const { App } = appModule,
  { hydrateDesktopAllNotesTableState } = allNotesColumnsModule,
  { hydrateDesktopTableStates } = notesTableStateModule,
  requireRootElement = function requireRootElement(
    element: LockedElement | undefined,
  ): Element {
    if (!element) {
      throw new Error("Root element not found");
    }

    return domTypeGuards.requireElement(element);
  },
  container = document.querySelector("#root"),
  root = ReactDOM.createRoot(requireRootElement(container ?? undefined)),
  renderApp = function renderApp(): void {
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );
  };

// The desktop shell's `localStorage` origin changes with the embedded server's
// Port, so the saved table structures are restored from the file-backed
// Preferences before the first render reads them.
try {
  await Promise.all([
    hydrateDesktopTableStates(),
    hydrateDesktopAllNotesTableState(),
  ]);
} catch {
  // The app still renders when desktop preference hydration fails.
} finally {
  renderApp();
}
