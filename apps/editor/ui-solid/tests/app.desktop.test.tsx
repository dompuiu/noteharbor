/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements -- Desktop lifecycle test wires dynamic modules and cleanup together. */
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import { render } from "@solidjs/testing-library";

const { getCollections, getHealth, getShowcases } = apiModule,
  { makeCollection } = fixturesModule,
  prepareApi = function prepareApi(): void {
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({ showcases: [] });
  },
  stubDesktop = function stubDesktop(): {
    readonly bridge: { readonly toggleMenuBar: ReturnType<typeof vi.fn> };
    readonly restorePlatform: () => void;
  } {
    const bridge = { toggleMenuBar: vi.fn().mockResolvedValue(true) },
      descriptor = Object.getOwnPropertyDescriptor(navigator, "userAgentData");
    vi.stubGlobal("noteHarborDesktop", bridge);
    Object.defineProperty(navigator, "userAgentData", {
      configurable: true,
      value: { platform: "Linux" },
    });
    return {
      bridge,
      restorePlatform: function restorePlatform(): void {
        if (descriptor === undefined) {
          Reflect.deleteProperty(navigator, "userAgentData");
          return;
        }
        Object.defineProperty(navigator, "userAgentData", descriptor);
      },
    };
  },
  loadDesktopApp = async function loadDesktopApp(): Promise<{
    readonly App: () => JSX.Element;
    readonly bridge: { readonly toggleMenuBar: ReturnType<typeof vi.fn> };
    readonly restorePlatform: () => void;
  }> {
    vi.resetModules();
    const desktop = stubDesktop(),
      { default: appModule } = await import("../src/app");
    return {
      App: appModule.App,
      bridge: desktop.bridge,
      restorePlatform: desktop.restorePlatform,
    };
  },
  dispatchAlt = function dispatchAlt(): void {
    dispatchEvent(new KeyboardEvent("keydown", { altKey: true, key: "Alt" }));
    dispatchEvent(new KeyboardEvent("keyup", { key: "Alt" }));
  },
  dispatchHistoryKey = function dispatchHistoryKey(): KeyboardEvent {
    const event = new KeyboardEvent("keydown", {
      altKey: true,
      cancelable: true,
      key: "ArrowLeft",
    });
    dispatchEvent(event);
    return event;
  },
  runDesktopLifecycle = async function runDesktopLifecycle(): Promise<void> {
    const desktop = await loadDesktopApp();
    try {
      prepareApi();
      const view = render(() => <desktop.App />);

      dispatchAlt();

      expect(desktop.bridge.toggleMenuBar).toHaveBeenCalledTimes(1);

      {
        const blocked = dispatchHistoryKey();

        expect(blocked.defaultPrevented).toBe(true);
      }

      view.unmount();
      dispatchAlt();

      expect(desktop.bridge.toggleMenuBar).toHaveBeenCalledTimes(1);

      {
        const unblocked = dispatchHistoryKey();

        expect(unblocked.defaultPrevented).toBe(false);
      }
    } finally {
      desktop.restorePlatform();
    }
  };

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});

describe("desktop app lifecycle", () => {
  test("attaches menu-bar and history shortcuts and removes them on unmount", async () => {
    expect.hasAssertions();

    localStorage.clear();
    delete globalThis.noteHarborDesktop;
    await runDesktopLifecycle();
  });
});
