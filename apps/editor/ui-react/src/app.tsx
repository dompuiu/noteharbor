import { type JSX, useEffect } from "react";
import { BrowserRouter } from "react-router-dom";
import appShellModule from "./components/app-shell";
import isDesktopRuntime from "./lib/app-mode";
import menuBarModule from "./lib/menu-bar";

const { Shell, ShellContent } = appShellModule,
  { attachMenuBarToggle } = menuBarModule,
  App = function App(): JSX.Element {
    // Desktop auto-hide menu bar parity: the shell starts the native menu
    // Hidden on Windows/Linux, and solitary Alt presses toggle it back.
    useEffect((): undefined | (() => void) => {
      if (!isDesktopRuntime) {
        return undefined;
      }
      return attachMenuBarToggle(globalThis);
    }, []);

    // In the desktop WebView Alt+Left/Right would move through the page
    // History (previous/next screen). Claim it so Alt+arrows never leave the
    // Current screen; the Note editor reuses it for previous/next note.
    useEffect((): undefined | (() => void) => {
      if (!isDesktopRuntime) {
        return undefined;
      }

      const blockHistoryKeys = function blockHistoryKeys(
        event: LockedDOMKeyboardEvent,
      ): void {
        if (
          event.altKey &&
          (event.key === "ArrowLeft" || event.key === "ArrowRight")
        ) {
          event.preventDefault();
        }
      };

      addEventListener("keydown", blockHistoryKeys);

      return (): void => {
        removeEventListener("keydown", blockHistoryKeys);
      };
    }, []);

    return (
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    );
  },
  appModule = {
    App,
    ShellContent,
  };

export default appModule;
