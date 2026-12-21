import { beforeEach, describe, expect, test, vi } from "vitest";
import menuBarModule from "./menu-bar";

let {
  attachMenuBarToggle,
  createMenuBarToggle,
  getMenuBarToggleBridge,
  menuToggleSupportedOnPlatform,
} = menuBarModule;

const keyEvent = function keyEvent(
    key: string,
    overrides: KeyEventOverrides = {},
  ): KeyboardEvent {
    return {
      ctrlKey: false,
      key,
      metaKey: false,
      repeat: false,
      shiftKey: false,
      ...overrides,
    } as unknown as KeyboardEvent;
  },
  stubTarget = function stubTarget(): StubTarget {
    const listeners = new Map<string, StubListener[]>();
    return {
      addEventListener(type, handler) {
        listeners.set(type, [...(listeners.get(type) ?? []), handler]);
      },
      emit(type, event) {
        for (const handler of listeners.get(type) ?? []) {
          handler(event);
        }
      },
      listeners,
      removeEventListener(type, handler) {
        listeners.set(
          type,
          (listeners.get(type) ?? []).filter((entry) => entry !== handler),
        );
      },
    };
  },
  pressAlt = function pressAlt(target: StubTarget) {
    target.emit("keydown", keyEvent("Alt"));
    target.emit("keyup", keyEvent("Alt"));
  },
  expectNoListeners = function expectNoListeners(target: StubTarget) {
    expect(target.listeners.get("keydown")?.length ?? 0).toBe(0);
    expect(target.listeners.get("keyup")?.length ?? 0).toBe(0);
    expect(target.listeners.get("blur")?.length ?? 0).toBe(0);
  },
  registerTestHooks = function registerTestHooks(): void {
    beforeEach(() => {
      delete globalThis.noteHarborDesktop;
      vi.restoreAllMocks();
    });
  };

type KeyEventOverrides = Partial<
  Pick<KeyboardEvent, "repeat" | "ctrlKey" | "shiftKey" | "metaKey">
>;

type StubListener = (event: KeyboardEvent) => void;

interface StubTarget {
  listeners: Map<string, StubListener[]>;
  addEventListener(type: string, handler: StubListener): void;
  removeEventListener(type: string, handler: StubListener): void;
  emit(type: string, event: KeyboardEvent): void;
}

describe("createMenuBarToggle", () => {
  registerTestHooks();

  test("a solitary alt press arms and toggles on release", () => {
    expect.hasAssertions();

    const toggle = createMenuBarToggle();
    toggle.keyDown(keyEvent("Alt"));

    expect(toggle.keyUp(keyEvent("Alt"))).toBe(true);
  });

  test("alt plus another key never toggles", () => {
    expect.hasAssertions();

    const toggle = createMenuBarToggle();
    toggle.keyDown(keyEvent("Alt"));
    toggle.keyDown(keyEvent("x"));
    toggle.keyUp(keyEvent("x"));

    expect(toggle.keyUp(keyEvent("Alt"))).toBe(false);
  });

  test("key repeat does not arm the toggle", () => {
    expect.hasAssertions();

    const toggle = createMenuBarToggle();
    toggle.keyDown(keyEvent("Alt", { repeat: true }));

    expect(toggle.keyUp(keyEvent("Alt"))).toBe(false);
  });

  test("alt with a modifier held does not arm the toggle", () => {
    expect.hasAssertions();

    const toggle = createMenuBarToggle();
    toggle.keyDown(keyEvent("Alt", { ctrlKey: true }));

    expect(toggle.keyUp(keyEvent("Alt"))).toBe(false);
  });

  test("losing focus disarms a held alt", () => {
    expect.hasAssertions();

    const toggle = createMenuBarToggle();
    toggle.keyDown(keyEvent("Alt"));
    toggle.blur();

    expect(toggle.keyUp(keyEvent("Alt"))).toBe(false);
  });

  test("a second solitary press toggles again", () => {
    expect.hasAssertions();

    const toggle = createMenuBarToggle();
    toggle.keyDown(keyEvent("Alt"));

    expect(toggle.keyUp(keyEvent("Alt"))).toBe(true);

    toggle.keyDown(keyEvent("Alt"));

    expect(toggle.keyUp(keyEvent("Alt"))).toBe(true);
  });
});

describe("menuToggleSupportedOnPlatform", () => {
  registerTestHooks();

  test("platform labels on Windows and Linux are supported", () => {
    expect.hasAssertions();
    expect(menuToggleSupportedOnPlatform("Windows")).toBe(true);
    expect(menuToggleSupportedOnPlatform("Win32")).toBe(true);
    expect(menuToggleSupportedOnPlatform("Linux x86_64")).toBe(true);
    expect(menuToggleSupportedOnPlatform("Linux")).toBe(true);
  });

  test("macOS and unknown labels are not supported", () => {
    expect.hasAssertions();
    expect(menuToggleSupportedOnPlatform("MacIntel")).toBe(false);
    expect(menuToggleSupportedOnPlatform("macOS")).toBe(false);
    expect(menuToggleSupportedOnPlatform("darwin")).toBe(false);
    expect(menuToggleSupportedOnPlatform("")).toBe(false);
    expect(menuToggleSupportedOnPlatform(undefined)).toBe(false);
  });
});

describe("getMenuBarToggleBridge", () => {
  registerTestHooks();

  test("returns undefined without a desktop bridge", () => {
    expect.hasAssertions();

    delete globalThis.noteHarborDesktop;

    expect(getMenuBarToggleBridge()).toBeUndefined();
  });

  test("returns undefined when the bridge has no toggle", () => {
    expect.hasAssertions();

    globalThis.noteHarborDesktop = {};

    expect(getMenuBarToggleBridge()).toBeUndefined();
  });

  test("returns the bridge when it can toggle", () => {
    expect.hasAssertions();

    const bridge = { toggleMenuBar: vi.fn() };
    globalThis.noteHarborDesktop = bridge;

    expect(getMenuBarToggleBridge()).toBe(bridge);
  });
});

describe("attachMenuBarToggle", () => {
  registerTestHooks();

  test("does nothing without a bridge", () => {
    expect.hasAssertions();

    const target = stubTarget(),
      detach = attachMenuBarToggle(target as unknown as Window, {
        bridge: undefined,
        platformLabel: "Windows",
      });

    expect(target.listeners.get("keydown")?.length ?? 0).toBe(0);

    detach();
  });

  test("does nothing on macOS", () => {
    expect.hasAssertions();

    const target = stubTarget(),
      bridge = { toggleMenuBar: vi.fn() },
      detach = attachMenuBarToggle(target as unknown as Window, {
        bridge,
        platformLabel: "MacIntel",
      });
    target.emit("keydown", keyEvent("Alt"));
    target.emit("keyup", keyEvent("Alt"));

    expect(bridge.toggleMenuBar).not.toHaveBeenCalled();

    detach();
  });

  test("a solitary alt press invokes the toggle and detach removes listeners", () => {
    expect.hasAssertions();

    const target = stubTarget(),
      bridge = { toggleMenuBar: vi.fn().mockResolvedValue(true) },
      detach = attachMenuBarToggle(target as unknown as Window, {
        bridge,
        platformLabel: "Windows",
      });

    pressAlt(target);

    expect(bridge.toggleMenuBar).toHaveBeenCalledTimes(1);

    target.emit("keydown", keyEvent("Alt"));
    target.emit("keydown", keyEvent("x"));
    target.emit("keyup", keyEvent("Alt"));

    expect(bridge.toggleMenuBar).toHaveBeenCalledTimes(1);

    detach();

    expectNoListeners(target);
  });
});
