import type UiTypes from "./types/ui";
import appModule from "./app";
import isDesktopRuntime from "./lib/app-mode";
import { render } from "@solidjs/web";
import routeScreensModule from "./components/app-route-screens";
import tablePreferencesModule from "./lib/table-preferences";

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

const { App } = appModule,
  requireRoot = function requireRoot(element: unknown): Element {
    if (!(element instanceof Element)) {
      throw new TypeError("Root element not found");
    }
    return element;
  },
  { hydrateDesktopAllNotesTableState, hydrateDesktopTableStates } =
    tablePreferencesModule,
  { scheduleRoutePrefetch } = routeScreensModule,
  container = document.querySelector("#root"),
  startDesktopPreferencesHydration =
    async function startDesktopPreferencesHydration(): Promise<void> {
      try {
        await Promise.all([
          hydrateDesktopTableStates(),
          hydrateDesktopAllNotesTableState(),
        ]);
      } catch {
        // The app still renders when desktop preference hydration fails.
      }
    },
  resolvePreferencesReady = function resolvePreferencesReady():
    | UiTypes.PreferencesReady
    | undefined {
    if (!isDesktopRuntime) {
      return undefined;
    }
    return startDesktopPreferencesHydration();
  },
  preferencesReady = resolvePreferencesReady(),
  startApp = function startApp(): void {
    // The shell paints on the next frame so module evaluation and the first
    // Render stay in separate tasks.
    render(
      () => <App preferencesReady={preferencesReady} />,
      requireRoot(container),
    );
    scheduleRoutePrefetch();
  },
  scheduleStart = function scheduleStart(): void {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(startApp);
      return;
    }
    setTimeout(startApp, 0);
  };

scheduleStart();
