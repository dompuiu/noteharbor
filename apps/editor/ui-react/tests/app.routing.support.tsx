import { type JSX, StrictMode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import type UiTypes from "../src/types/ui";
import apiModule from "../src/lib/api";
import appModule from "../src/app";
import collectionsModule from "../src/lib/collections";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import showcasesModule from "../src/lib/showcases";
import { vi } from "vitest";

const { getCollections, getHealth, getShowcases } = apiModule,
  { CATALOG_ROUTES } = routesModule,
  { CollectionsProvider } = collectionsModule,
  { ShellContent } = appModule,
  { ShowcasesProvider } = showcasesModule,
  { makeCollection } = fixturesModule,
  EDITED_NOTE_ID = 7,
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="pathname">{location.pathname}</output>;
  },
  RoutedShellContent = function RoutedShellContent({
    preferencesReady,
  }: {
    readonly preferencesReady?: UiTypes.PreferencesReady;
  }): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent preferencesReady={preferencesReady} />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  RoutedShell = function RoutedShell({
    path,
    preferencesReady,
  }: {
    readonly path: string;
    readonly preferencesReady?: UiTypes.PreferencesReady;
  }): JSX.Element {
    return (
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <RoutedShellContent preferencesReady={preferencesReady} />
      </MemoryRouter>
    );
  },
  renderAt = function renderAt(
    path: string,
    preferencesReady?: UiTypes.PreferencesReady,
  ): ReturnType<typeof render> {
    return render(
      <RoutedShell path={path} preferencesReady={preferencesReady} />,
    );
  },
  // Mirrors main.jsx, which mounts the app inside StrictMode. StrictMode runs the
  // Mount effect, its cleanup, then the effect again, which is exactly what used
  // To strand the shell in the "Connecting..." state.
  renderAtInStrictMode = function renderAtInStrictMode(
    path: string,
  ): ReturnType<typeof render> {
    return render(
      <StrictMode>
        <RoutedShell path={path} />
      </StrictMode>,
    );
  },
  currentPath = function currentPath(): string {
    return screen.getByTestId("pathname").textContent;
  },
  connectionError = function connectionError(
    reason: string,
  ): Error & { reason: string } {
    const error = new Error("Request failed.");
    return Object.assign(error, { reason });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({ showcases: [] });
  },
  routingSupport = {
    CATALOG_ROUTES,
    EDITED_NOTE_ID,
    connectionError,
    currentPath,
    renderAt,
    renderAtInStrictMode,
    setupTest,
  };

export default routingSupport;
