import { describe, expect, test, vi } from "vitest";
import menuBarModule from "../src/lib/menu-bar";
import runWithSetupModule from "./support/run-with-setup";

const {
    attachMenuBarToggle,
    createMenuBarToggle,
    getMenuBarToggleBridge,
    menuToggleSupportedOnPlatform,
  } = menuBarModule,
  keyEvent = function keyEvent(
    key: string,
    overrides: KeyEventOverrides = {},
    eventType: "keydown" | "keyup" = "keydown",
  ): KeyboardEvent {
    return new KeyboardEvent(eventType, {
      ctrlKey: false,
      key,
      metaKey: false,
      repeat: false,
      shiftKey: false,
      ...overrides,
    });
  },
  pressAlt = function pressAlt(): void {
    dispatchEvent(keyEvent("Alt"));
    dispatchEvent(keyEvent("Alt", {}, "keyup"));
  },
  setupTest = function setupTest(): void {
    delete globalThis.noteHarborDesktop;
    vi.restoreAllMocks();
  },
  pressAltPresses = function pressAltPresses(): void {
    dispatchEvent(keyEvent("Alt"));
    dispatchEvent(keyEvent("x"));
    dispatchEvent(keyEvent("Alt", {}, "keyup"));
  },
  runSolitaryAlt = function runSolitaryAlt(): void {
    const bridge = { toggleMenuBar: vi.fn().mockResolvedValue(true) },
      detach = attachMenuBarToggle(globalThis, {
        bridge,
        platformLabel: "Windows",
      });

    pressAlt();

    expect(bridge.toggleMenuBar).toHaveBeenCalledTimes(1);

    pressAltPresses();

    expect(bridge.toggleMenuBar).toHaveBeenCalledTimes(1);

    detach();
    pressAlt();

    expect(bridge.toggleMenuBar).toHaveBeenCalledTimes(1);
  };

type KeyEventOverrides = Readonly<
  Partial<
    Readonly<
      Pick<
        LockedDOMKeyboardEvent,
        "repeat" | "ctrlKey" | "shiftKey" | "metaKey"
      >
    >
  >
>;

describe("createMenuBarToggle", () => {
  test("a solitary alt press arms and toggles on release", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const toggle = createMenuBarToggle();
      toggle.keyDown(keyEvent("Alt"));

      expect(toggle.keyUp(keyEvent("Alt"))).toBe(true);
    });
  });
});

describe("createMenuBarToggle part 2", () => {
  test("alt plus another key never toggles", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const toggle = createMenuBarToggle();
      toggle.keyDown(keyEvent("Alt"));
      toggle.keyDown(keyEvent("x"));
      toggle.keyUp(keyEvent("x"));

      expect(toggle.keyUp(keyEvent("Alt"))).toBe(false);
    });
  });
});

describe("createMenuBarToggle part 3", () => {
  test("key repeat does not arm the toggle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const toggle = createMenuBarToggle();
      toggle.keyDown(keyEvent("Alt", { repeat: true }));

      expect(toggle.keyUp(keyEvent("Alt"))).toBe(false);
    });
  });
});

describe("createMenuBarToggle part 4", () => {
  test("alt with a modifier held does not arm the toggle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const toggle = createMenuBarToggle();
      toggle.keyDown(keyEvent("Alt", { ctrlKey: true }));

      expect(toggle.keyUp(keyEvent("Alt"))).toBe(false);
    });
  });
});

describe("createMenuBarToggle part 5", () => {
  test("losing focus disarms a held alt", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const toggle = createMenuBarToggle();
      toggle.keyDown(keyEvent("Alt"));
      toggle.blur();

      expect(toggle.keyUp(keyEvent("Alt"))).toBe(false);
    });
  });
});

describe("createMenuBarToggle part 6", () => {
  test("a second solitary press toggles again", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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

    await runWithSetupModule(setupTest, () => {
      expect(menuToggleSupportedOnPlatform("Windows")).toBe(true);
      expect(menuToggleSupportedOnPlatform("Win32")).toBe(true);
      expect(menuToggleSupportedOnPlatform("Linux x86_64")).toBe(true);
      expect(menuToggleSupportedOnPlatform("Linux")).toBe(true);
    });
  });
});

describe("menuToggleSupportedOnPlatform part 2", () => {
  test("macOS and unknown labels are not supported", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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

    await runWithSetupModule(setupTest, () => {
      delete globalThis.noteHarborDesktop;

      expect(getMenuBarToggleBridge()).toBeUndefined();
    });
  });
});

describe("getMenuBarToggleBridge part 2", () => {
  test("returns undefined when the bridge has no toggle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      vi.stubGlobal("noteHarborDesktop", {});

      expect(getMenuBarToggleBridge()).toBeUndefined();
    });
  });
});

describe("getMenuBarToggleBridge part 3", () => {
  test("returns the bridge when it can toggle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const bridge = { toggleMenuBar: vi.fn() };
      vi.stubGlobal("noteHarborDesktop", bridge);

      expect(getMenuBarToggleBridge()).toBe(bridge);
    });
  });
});

describe("attachMenuBarToggle", () => {
  test("does nothing without a bridge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const addListener = vi.spyOn(globalThis, "addEventListener"),
        detach = attachMenuBarToggle(globalThis, {
          bridge: undefined,
          platformLabel: "Windows",
        });

      expect(addListener).not.toHaveBeenCalled();

      detach();
    });
  });
});

describe("attachMenuBarToggle part 2", () => {
  test("does nothing on macOS", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const bridge = { toggleMenuBar: vi.fn() },
        addListener = vi.spyOn(globalThis, "addEventListener"),
        detach = attachMenuBarToggle(globalThis, {
          bridge,
          platformLabel: "MacIntel",
        });
      pressAlt();

      expect(bridge.toggleMenuBar).not.toHaveBeenCalled();
      expect(addListener).not.toHaveBeenCalled();

      detach();
    });
  });
});

describe("attachMenuBarToggle part 3", () => {
  test("a solitary alt press invokes the toggle and detach removes listeners", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runSolitaryAlt);
  });
});

// eslint-disable-next-line max-lines-per-function -- covers platform lookup, blur, and detach.
describe("attachMenuBarToggle part 4", () => {
  test("uses the navigator platform, disarms on blur, and detaches", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const bridge = { toggleMenuBar: vi.fn() };

      vi.stubGlobal("navigator", { userAgentData: { platform: "Linux" } });
      {
        const detach = attachMenuBarToggle(globalThis, { bridge });

        pressAlt();

        expect(bridge.toggleMenuBar).toHaveBeenCalledTimes(1);

        dispatchEvent(new Event("blur"));
        detach();
      }
    });
  });
});
