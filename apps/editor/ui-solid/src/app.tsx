import type { JSX } from "@solidjs/web";
import type UiTypes from "./types/ui";
import appRouterModule from "./app-router";
import appShellModule from "./components/app-shell";
import isDesktopRuntime from "./lib/app-mode";
import menuBarModule from "./lib/menu-bar";
import { onSettled } from "solid-js";
import preferencesModule from "./lib/preferences";

const { Shell } = appShellModule,
  { attachMenuBarToggle } = menuBarModule,
  { PreferencesContext } = preferencesModule,
  { createAppRouter } = appRouterModule,
  historyNavigationKeys = new Set(["ArrowLeft", "ArrowRight"]),
  blockHistoryKeys = function blockHistoryKeys(
    event: LockedDOMKeyboardEvent,
  ): void {
    const isHistoryNavigation =
      event.altKey && historyNavigationKeys.has(event.key);
    if (isHistoryNavigation) {
      event.preventDefault();
    }
  },
  attachHistoryKeyBlocker = function attachHistoryKeyBlocker():
    | undefined
    | (() => void) {
    if (!isDesktopRuntime) {
      return undefined;
    }
    addEventListener("keydown", blockHistoryKeys);
    return (): void => {
      removeEventListener("keydown", blockHistoryKeys);
    };
  },
  useDesktopMenuBar = function useDesktopMenuBar(): void {
    onSettled((): undefined | (() => void) => {
      if (!isDesktopRuntime) {
        return undefined;
      }
      return attachMenuBarToggle(globalThis);
    });
  },
  useDesktopHistoryKeys = function useDesktopHistoryKeys(): void {
    onSettled(attachHistoryKeyBlocker);
  },
  AppRouter = function AppRouter(
    properties: Readonly<{
      readonly preferencesReady?: UiTypes.PreferencesReady;
    }>,
  ): JSX.Element {
    const Router = createAppRouter();
    return (
      <PreferencesContext value={{ ready: properties.preferencesReady }}>
        <Router>
          {(
            routeProperties: Readonly<{ readonly children?: ReadonlyContent }>,
          ) => {
            const shell = <Shell>{routeProperties.children}</Shell>;
            return shell;
          }}
        </Router>
      </PreferencesContext>
    );
  },
  App = function App(
    properties: Readonly<{
      readonly preferencesReady?: UiTypes.PreferencesReady;
    }> = {},
  ): JSX.Element {
    useDesktopMenuBar();
    useDesktopHistoryKeys();
    return <AppRouter preferencesReady={properties.preferencesReady} />;
  },
  appModule = {
    App,
  };

export default appModule;
