// Alt-toggles the desktop menu bar: the Tauri shell starts it hidden on
// Windows/Linux (auto-hide menu bar), and a solitary Alt press shows or
// Hides it again. Alt combinations (access keys, Alt+Tab) and macOS
// (whose menu is global) never toggle.

import type DesktopTypes from "../types/desktop";
import textValue from "./text";

type MenuBarBridge = Omit<DesktopTypes.NoteHarborDesktop, "toggleMenuBar"> & {
  toggleMenuBar: () => unknown;
};

interface AttachMenuBarToggleOptions {
  bridge?: MenuBarBridge;
  platformLabel?: unknown;
}

const isUnmodifiedAltPress = function isUnmodifiedAltPress(
    event: KeyboardEvent | undefined,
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
    let isArmed = false;

    return {
      blur(): void {
        isArmed = false;
      },
      keyDown(event: KeyboardEvent | undefined): void {
        if (event?.repeat) {
          return;
        }
        isArmed = isUnmodifiedAltPress(event);
      },
      keyUp(event: KeyboardEvent | undefined): boolean {
        const shouldToggle = isArmed && event?.key === "Alt";
        isArmed = false;
        return shouldToggle;
      },
    };
  },
  isMenuToggleSupportedOnPlatform = function isMenuToggleSupportedOnPlatform(
    platformLabel?: unknown,
  ): boolean {
    const normalized = textValue(platformLabel ?? "").toLowerCase();
    if (
      !normalized ||
      normalized.includes("mac") ||
      normalized.includes("darwin")
    ) {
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
    bridge: DesktopTypes.NoteHarborDesktop,
  ): bridge is MenuBarBridge {
    return typeof bridge.toggleMenuBar === "function";
  },
  getMenuBarToggleBridge = function getMenuBarToggleBridge():
    | MenuBarBridge
    | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }

    const bridge = globalThis.noteHarborDesktop;
    if (!bridge || !hasMenuBarBridgeMethod(bridge)) {
      return undefined;
    }

    return bridge;
  },
  resolveMenuBarToggleBridge = function resolveMenuBarToggleBridge(
    bridge: MenuBarBridge | undefined,
  ): MenuBarBridge | undefined {
    if (bridge !== undefined) {
      return bridge;
    }
    return getMenuBarToggleBridge();
  },
  notifyMenuBarToggle = async function notifyMenuBarToggle(
    toggled: Promise<unknown>,
  ): Promise<void> {
    try {
      await toggled;
    } catch {
      // A missing desktop shell bridge method must not break the key handler.
    }
  },
  attachMenuBarListeners = function attachMenuBarListeners(
    target: Pick<Window, "addEventListener" | "removeEventListener">,
    bridge: MenuBarBridge,
  ): () => void {
    const toggle = createMenuBarToggle(),
      onKeyDown = (event: KeyboardEvent) => toggle.keyDown(event),
      onKeyUp = (event: KeyboardEvent) => {
        if (toggle.keyUp(event)) {
          void notifyMenuBarToggle(Promise.resolve(bridge.toggleMenuBar()));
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
  },
  // Listens for solitary Alt presses on `target` (normally `window`) and
  // Invokes the desktop toggle. Returns a detach function; without a bridge or
  // On an unsupported platform it attaches nothing.
  attachMenuBarToggle = function attachMenuBarToggle(
    target: Pick<Window, "addEventListener" | "removeEventListener">,
    { bridge, platformLabel }: AttachMenuBarToggleOptions = {},
  ): () => void {
    const resolvedBridge = resolveMenuBarToggleBridge(bridge);

    if (
      !resolvedBridge ||
      !isMenuToggleSupportedOnPlatform(platformLabel ?? currentPlatformLabel())
    ) {
      return () => {};
    }

    return attachMenuBarListeners(target, resolvedBridge);
  },
  menuBarModule = {
    attachMenuBarToggle,
    createMenuBarToggle,
    getMenuBarToggleBridge,
    menuToggleSupportedOnPlatform: isMenuToggleSupportedOnPlatform,
  };

// `Navigator.userAgentData` is not in the DOM lib yet; the desktop shell and
// Chromium builds expose it behind this optional shape.
interface NavigatorUADataLike {
  platform?: string;
}

export default menuBarModule;
