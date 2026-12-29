/* oxlint-disable vitest/padding-around-all -- Desktop preference cases share the harness. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import catalogLayoutModule from "../../src/lib/catalog-layout";
import runWithSetupModule from "../support/run-with-setup";
import solidHarness from "../support/solid-harness";

const { useCatalogLayout } = catalogLayoutModule,
  { resolveStagedWrites } = solidHarness,
  setupTest = function setupTest(): void {
    localStorage.clear();
    delete globalThis.noteHarborDesktop;
    vi.restoreAllMocks();
  },
  TestHarness = function TestHarness(): JSX.Element {
    const [catalogLayout, setCatalogLayout] = useCatalogLayout();
    return (
      <div>
        <span data-testid="catalog-layout">{catalogLayout()}</span>
        <button
          onClick={() => {
            setCatalogLayout("rail");
          }}
          type="button"
        >
          use rail
        </button>
      </div>
    );
  },
  runHydratesDesktop = async function runHydratesDesktop(): Promise<void> {
    const bridge = {
      getShowcaseCatalogLayout: vi.fn().mockResolvedValue("rail"),
      setShowcaseCatalogLayout: vi.fn().mockResolvedValue("rail"),
    };
    vi.stubGlobal("noteHarborDesktop", bridge);
    render(() => <TestHarness />);
    await waitFor(() => {
      expect(screen.getByTestId("catalog-layout").textContent).toBe("rail");
    });
    expect(bridge.getShowcaseCatalogLayout).toHaveBeenCalledTimes(1);
  },
  expectStoredRail = function expectStoredRail(): void {
    expect(localStorage.getItem("noteharbor.showcaseCatalogLayout")).toBe(
      "rail",
    );
  },
  runPersistsChanges = async function runPersistsChanges(): Promise<void> {
    const bridge = {
      getShowcaseCatalogLayout: vi.fn().mockResolvedValue("labels"),
      setShowcaseCatalogLayout: vi.fn().mockResolvedValue("labels"),
    };
    vi.stubGlobal("noteHarborDesktop", bridge);
    render(() => <TestHarness />);
    await waitFor(() => {
      expect(bridge.getShowcaseCatalogLayout).toHaveBeenCalled();
    });
    fireEvent.click(screen.getByRole("button", { name: "use rail" }));
    await resolveStagedWrites();
    await waitFor(() => {
      expect(bridge.setShowcaseCatalogLayout).toHaveBeenCalledWith("rail");
    });
    expectStoredRail();
  },
  runLocalStorageOnly = async function runLocalStorageOnly(): Promise<void> {
    render(() => <TestHarness />);
    expect(screen.getByTestId("catalog-layout").textContent).toBe("labels");
    fireEvent.click(screen.getByRole("button", { name: "use rail" }));
    await resolveStagedWrites();
    await waitFor(() => {
      expect(screen.getByTestId("catalog-layout").textContent).toBe("rail");
    });
    expectStoredRail();
  };

describe("useCatalogLayout in the desktop app", () => {
  test("hydrates from the file-backed desktop preference when localStorage is empty", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runHydratesDesktop);
  });

  test("persists changes to the desktop preference", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runPersistsChanges);
  });

  test("keeps working with localStorage only when no desktop bridge exists", async () => {
    expect.hasAssertions();
    await runWithSetupModule(setupTest, runLocalStorageOnly);
  });
});
