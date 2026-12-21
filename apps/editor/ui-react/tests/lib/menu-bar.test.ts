import { describe, expect, test, vi } from "vitest";
import menuBarModule from "../../src/lib/menu-bar";
import runWithSetupModule from "../support/run-with-setup";

const {
    attachMenuBarToggle,
    createMenuBarToggle,
    getMenuBarToggleBridge,
    menuToggleSupportedOnPlatform,
  } = menuBarModule,
  keyEvent = function keyEvent(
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
        const handlers = listeners.get(type) ?? [];

        for (const handler of handlers) {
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
  setupTest = function setupTest(): void {
    delete globalThis.noteHarborDesktop;
    vi.restoreAllMocks();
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
  test("a solitary alt press arms and toggles on release", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const toggle = createMenuBarToggle();
      toggle.keyDown(keyEvent("Alt"));

      expect(toggle.keyUp(keyEvent("Alt"))).toBe(true);
    });
  });

  test("alt plus another key never toggles", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const toggle = createMenuBarToggle();
      toggle.keyDown(keyEvent("Alt"));
      toggle.keyDown(keyEvent("x"));
      toggle.keyUp(keyEvent("x"));

      expect(toggle.keyUp(keyEvent("Alt"))).toBe(false);
    });
  });

  test("key repeat does not arm the toggle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const toggle = createMenuBarToggle();
      toggle.keyDown(keyEvent("Alt", { repeat: true }));

      expect(toggle.keyUp(keyEvent("Alt"))).toBe(false);
    });
  });

  test("alt with a modifier held does not arm the toggle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const toggle = createMenuBarToggle();
      toggle.keyDown(keyEvent("Alt", { ctrlKey: true }));

      expect(toggle.keyUp(keyEvent("Alt"))).toBe(false);
    });
  });

  test("losing focus disarms a held alt", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const toggle = createMenuBarToggle();
      toggle.keyDown(keyEvent("Alt"));
      toggle.blur();

      expect(toggle.keyUp(keyEvent("Alt"))).toBe(false);
    });
  });

  test("a second solitary press toggles again", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const toggle = createMenuBarToggle();
      toggle.keyDown(keyEvent("Alt"));

      expect(toggle.keyUp(keyEvent("Alt"))).toBe(true);

      toggle.keyDown(keyEvent("Alt"));

      expect(toggle.keyUp(keyEvent("Alt"))).toBe(true);
    });
  });
});

describe("menuToggleSupportedOnPlatform", () => {
  test("platform labels on Windows and Linux are supported", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(menuToggleSupportedOnPlatform("Windows")).toBe(true);
      expect(menuToggleSupportedOnPlatform("Win32")).toBe(true);
      expect(menuToggleSupportedOnPlatform("Linux x86_64")).toBe(true);
      expect(menuToggleSupportedOnPlatform("Linux")).toBe(true);
    });
  });

  test("macOS and unknown labels are not supported", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      expect(menuToggleSupportedOnPlatform("MacIntel")).toBe(false);
      expect(menuToggleSupportedOnPlatform("macOS")).toBe(false);
      expect(menuToggleSupportedOnPlatform("darwin")).toBe(false);
      expect(menuToggleSupportedOnPlatform("")).toBe(false);
      expect(menuToggleSupportedOnPlatform()).toBe(false);
    });
  });
});

describe("getMenuBarToggleBridge", () => {
  test("returns undefined without a desktop bridge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      delete globalThis.noteHarborDesktop;

      expect(getMenuBarToggleBridge()).toBeUndefined();
    });
  });

  test("returns undefined when the bridge has no toggle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.stubGlobal("noteHarborDesktop", {});

      expect(getMenuBarToggleBridge()).toBeUndefined();
    });
  });

  test("returns the bridge when it can toggle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const bridge = { toggleMenuBar: vi.fn() };
      vi.stubGlobal("noteHarborDesktop", bridge);

      expect(getMenuBarToggleBridge()).toBe(bridge);
    });
  });
});

describe("attachMenuBarToggle", () => {
  test("does nothing without a bridge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const target = stubTarget(),
        detach = attachMenuBarToggle(target as unknown as Window, {
          bridge: undefined,
          platformLabel: "Windows",
        });

      expect(target.listeners.get("keydown")?.length ?? 0).toBe(0);

      detach();
    });
  });

  test("does nothing on macOS", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
  });

  test("a solitary alt press invokes the toggle and detach removes listeners", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
});
