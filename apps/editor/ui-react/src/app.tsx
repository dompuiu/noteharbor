"use no memo";

import { type JSX, useEffect } from "react";
import { BrowserRouter } from "react-router-dom";
import type UiTypes from "./types/ui";
import appShellModule from "./components/app-shell";
import isDesktopRuntime from "./lib/app-mode";
import menuBarModule from "./lib/menu-bar";

const { Shell, ShellContent } = appShellModule,
  { attachMenuBarToggle } = menuBarModule,
  blockHistoryKeys = function blockHistoryKeys(
    event: LockedDOMKeyboardEvent,
  ): void {
    if (
      event.altKey &&
      (event.key === "ArrowLeft" || event.key === "ArrowRight")
    ) {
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
    // Desktop auto-hide menu bar parity: the shell starts the native menu
    // Hidden on Windows/Linux, and solitary Alt presses toggle it back.
    useEffect((): undefined | (() => void) => {
      if (!isDesktopRuntime) {
        return undefined;
      }
      return attachMenuBarToggle(globalThis);
    }, []);
  },
  useDesktopHistoryKeys = function useDesktopHistoryKeys(): void {
    useEffect(attachHistoryKeyBlocker, []);
  },
  App = function App({
    preferencesReady,
  }: {
    readonly preferencesReady?: UiTypes.PreferencesReady;
  } = {}): JSX.Element {
    useDesktopMenuBar();

    // In the desktop WebView Alt+Left/Right would move through the page
    // History (previous/next screen). Claim it so Alt+arrows never leave the
    // Current screen; the Note editor reuses it for previous/next note.
    useDesktopHistoryKeys();

    return (
      <BrowserRouter>
        <Shell preferencesReady={preferencesReady} />
      </BrowserRouter>
    );
  },
  appModule = {
    App,
    ShellContent,
  };

export default appModule;
