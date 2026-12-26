// Alt-toggles the desktop menu bar: the Tauri shell starts it hidden on
// Windows/Linux (auto-hide menu bar), and a solitary Alt press shows or
// Hides it again. Alt combinations (access keys, Alt+Tab) and macOS
// (whose menu is global) never toggle.

import type DesktopTypes from "../types/desktop";
import textValue from "./text";

type MenuBarBridge = Readonly<
  Omit<DesktopTypes.NoteHarborDesktop, "toggleMenuBar">
> & { readonly toggleMenuBar: () => unknown };

interface AttachMenuBarToggleOptions {
  readonly bridge?: MenuBarBridge;
  readonly platformLabel?: unknown;
}

interface MenuBarToggle {
  readonly blur: () => void;
  readonly keyDown: (event: LockedDOMKeyboardEvent | undefined) => void;
  readonly keyUp: (event: LockedDOMKeyboardEvent | undefined) => boolean;
}

interface MenuBarHandlers {
  readonly onBlur: () => void;
  readonly onKeyDown: (event: LockedDOMKeyboardEvent) => void;
  readonly onKeyUp: (event: LockedDOMKeyboardEvent) => void;
}

const isUnmodifiedAltPress = function isUnmodifiedAltPress(
    event: LockedDOMKeyboardEvent | undefined,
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
  createMenuBarToggle = function createMenuBarToggle(): MenuBarToggle {
    let isArmed = false;
    return {
      blur(): void {
        isArmed = false;
      },
      keyDown(event: LockedDOMKeyboardEvent | undefined): void {
        if (event?.repeat === true) {
          return;
        }
        isArmed = isUnmodifiedAltPress(event);
      },
      keyUp(event: LockedDOMKeyboardEvent | undefined): boolean {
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
    toggled: Readonly<Promise<unknown>>,
  ): Promise<void> {
    try {
      await toggled;
    } catch {
      // A missing desktop shell bridge method must not break the key handler.
    }
  },
  createMenuBarHandlers = function createMenuBarHandlers(
    toggle: MenuBarToggle,
    bridge: MenuBarBridge,
  ): MenuBarHandlers {
    return {
      onBlur: (): void => {
        toggle.blur();
      },
      onKeyDown: (event: LockedDOMKeyboardEvent): void => {
        toggle.keyDown(event);
      },
      onKeyUp: (event: LockedDOMKeyboardEvent): void => {
        if (toggle.keyUp(event)) {
          void notifyMenuBarToggle(Promise.resolve(bridge.toggleMenuBar()));
        }
      },
    };
  },
  attachMenuBarListeners = function attachMenuBarListeners(
    target: Readonly<Pick<Window, "addEventListener" | "removeEventListener">>,
    bridge: MenuBarBridge,
  ): () => void {
    const toggle = createMenuBarToggle(),
      { onBlur, onKeyDown, onKeyUp } = createMenuBarHandlers(toggle, bridge);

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
    target: Readonly<Pick<Window, "addEventListener" | "removeEventListener">>,
    { bridge, platformLabel }: AttachMenuBarToggleOptions = {},
  ): () => void {
    const resolvedBridge = resolveMenuBarToggleBridge(bridge);

    if (
      !resolvedBridge ||
      !isMenuToggleSupportedOnPlatform(platformLabel ?? currentPlatformLabel())
    ) {
      return (): void => undefined;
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
  readonly platform?: string;
}

export default menuBarModule;
