import React from "react";
import ReactDOM from "react-dom/client";
import allNotesColumnsModule from "./lib/all-notes-columns";
import appModule from "./app";
import isDesktopRuntime from "./lib/app-mode";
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
  renderState = { key: 0 },
  renderApp = function renderApp(): void {
    root.render(
      <React.StrictMode>
        <App key={renderState.key} />
      </React.StrictMode>,
    );
  },
  hydrateDesktopPreferences =
    async function hydrateDesktopPreferences(): Promise<void> {
      await Promise.all([
        hydrateDesktopTableStates(),
        hydrateDesktopAllNotesTableState(),
      ]);
      if (!isDesktopRuntime) {
        return;
      }
      renderState.key += 1;
      renderApp();
    };

// The desktop shell's `localStorage` origin changes with the embedded server's
// Port, so saved table structures are restored from file-backed preferences.
// Render first, then hydrate; on desktop remount once so the first table read
// Sees restored values.
renderApp();
try {
  await hydrateDesktopPreferences();
} catch {
  // The app still renders when desktop preference hydration fails.
}
