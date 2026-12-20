// Alt-toggles the desktop menu bar: the Tauri shell starts it hidden on
// Windows/Linux (auto-hide menu bar), and a solitary Alt press shows or
// Hides it again. Alt combinations (access keys, Alt+Tab) and macOS
// (whose menu is global) never toggle.

import type { NoteHarborDesktop } from "../types/desktop";
import { textValue } from "./text";

type MenuBarBridge = Omit<NoteHarborDesktop, "toggleMenuBar"> & {
  toggleMenuBar: () => unknown;
};

interface AttachMenuBarToggleOptions {
  bridge?: MenuBarBridge | null;
  platformLabel?: unknown;
}

const isUnmodifiedAltPress = function isUnmodifiedAltPress(
    event: KeyboardEvent | null | undefined,
  ): boolean {
    return (
      event?.key === "Alt" &&
      !event.repeat &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.metaKey
    );
  },
  // Tracks whether Alt is held alone: any other keydown disarms, blur disarms,
  // And only an Alt keyup while armed reports a toggle.
  createMenuBarToggle = function createMenuBarToggle() {
    let armed = false;

    return {
      blur(): void {
        armed = false;
      },
      keyDown(event: KeyboardEvent | null | undefined): void {
        if (event?.repeat) {
          return;
        }
        armed = isUnmodifiedAltPress(event);
      },
      keyUp(event: KeyboardEvent | null | undefined): boolean {
        const shouldToggle = armed && event?.key === "Alt";
        armed = false;
        return shouldToggle;
      },
    };
  },
  menuToggleSupportedOnPlatform = function menuToggleSupportedOnPlatform(
    platformLabel: unknown,
  ): boolean {
    const normalized = textValue(platformLabel ?? "").toLowerCase();
    if (!normalized) {
      return false;
    }
    if (normalized.includes("mac") || normalized.includes("darwin")) {
      return false;
    }
    return normalized.includes("win") || normalized.includes("linux");
  },
  currentPlatformLabel = function currentPlatformLabel(): string {
    if (typeof navigator === "undefined") {
      return "";
    }
    const nav = navigator as Navigator & {
      userAgentData?: NavigatorUADataLike;
    };
    return nav.userAgentData?.platform ?? "";
  },
  hasMenuBarBridgeMethod = function hasMenuBarBridgeMethod(
    bridge: NoteHarborDesktop,
  ): bridge is MenuBarBridge {
    return typeof bridge.toggleMenuBar === "function";
  },
  getMenuBarToggleBridge =
    function getMenuBarToggleBridge(): MenuBarBridge | null {
      if (typeof window === "undefined") {
        return null;
      }

      const bridge = window.noteHarborDesktop;
      if (!bridge || !hasMenuBarBridgeMethod(bridge)) {
        return null;
      }

      return bridge;
    },
  // Listens for solitary Alt presses on `target` (normally `window`) and
  // Invokes the desktop toggle. Returns a detach function; without a bridge or
  // On an unsupported platform it attaches nothing.
  attachMenuBarToggle = function attachMenuBarToggle(
    target: Window,
    { bridge, platformLabel }: AttachMenuBarToggleOptions = {},
  ): () => void {
    let resolvedBridge;
    if (bridge !== undefined) {
      resolvedBridge = bridge;
    } else {
      resolvedBridge = getMenuBarToggleBridge();
    }

    if (!resolvedBridge) {
      return () => {};
    }
    if (
      !menuToggleSupportedOnPlatform(platformLabel ?? currentPlatformLabel())
    ) {
      return () => {};
    }

    {
      const toggle = createMenuBarToggle(),
        onKeyDown = (event: KeyboardEvent) => toggle.keyDown(event),
        onKeyUp = (event: KeyboardEvent) => {
          if (toggle.keyUp(event)) {
            Promise.resolve(resolvedBridge.toggleMenuBar()).catch(() => {});
          }
        },
        onBlur = () => toggle.blur();

      target.addEventListener("keydown", onKeyDown);
      target.addEventListener("keyup", onKeyUp);
      target.addEventListener("blur", onBlur);

      return () => {
        target.removeEventListener("keydown", onKeyDown);
        target.removeEventListener("keyup", onKeyUp);
        target.removeEventListener("blur", onBlur);
      };
    }
  };

// `Navigator.userAgentData` is not in the DOM lib yet; the desktop shell and
// Chromium builds expose it behind this optional shape.
interface NavigatorUADataLike {
  platform?: string;
}

export {
  attachMenuBarToggle,
  createMenuBarToggle,
  getMenuBarToggleBridge,
  menuToggleSupportedOnPlatform,
};
