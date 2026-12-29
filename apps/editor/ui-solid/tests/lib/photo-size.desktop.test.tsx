/* oxlint-disable vitest/padding-around-all -- Desktop preference cases share the harness. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import photoSizeModule from "../../src/lib/photo-size";
import runWithSetupModule from "../support/run-with-setup";
import solidHarness from "../support/solid-harness";

const { usePhotoSize } = photoSizeModule,
  { resolveStagedWrites } = solidHarness,
  setupTest = function setupTest(): void {
    localStorage.clear();
    delete globalThis.noteHarborDesktop;
    vi.restoreAllMocks();
  },
  TestHarness = function TestHarness(): JSX.Element {
    const [photoSize, setPhotoSize] = usePhotoSize();
    return (
      <div>
        <span data-testid="photo-size">{photoSize()}</span>
        <button
          onClick={() => {
            setPhotoSize("medium");
          }}
          type="button"
        >
          use medium
        </button>
      </div>
    );
  },
  expectStoredMedium = function expectStoredMedium(): void {
    expect(localStorage.getItem("noteharbor.showcasePhotoSize")).toBe("medium");
  },
  runHydratesDesktop = async function runHydratesDesktop(): Promise<void> {
    const bridge = {
      getShowcasePhotoSize: vi.fn().mockResolvedValue("large"),
      setShowcasePhotoSize: vi.fn().mockResolvedValue("large"),
    };
    vi.stubGlobal("noteHarborDesktop", bridge);
    render(() => <TestHarness />);
    await waitFor(() => {
      expect(screen.getByTestId("photo-size").textContent).toBe("large");
    });
    expect(bridge.getShowcasePhotoSize).toHaveBeenCalledTimes(1);
  },
  runPersistsChanges = async function runPersistsChanges(): Promise<void> {
    const bridge = {
      getShowcasePhotoSize: vi.fn().mockResolvedValue("small"),
      setShowcasePhotoSize: vi.fn().mockResolvedValue("small"),
    };
    vi.stubGlobal("noteHarborDesktop", bridge);
    render(() => <TestHarness />);
    await waitFor(() => {
      expect(bridge.getShowcasePhotoSize).toHaveBeenCalled();
    });
    fireEvent.click(screen.getByRole("button", { name: "use medium" }));
    await resolveStagedWrites();
    await waitFor(() => {
      expect(bridge.setShowcasePhotoSize).toHaveBeenCalledWith("medium");
    });
    expectStoredMedium();
  },
  runLocalStorageOnly = async function runLocalStorageOnly(): Promise<void> {
    render(() => <TestHarness />);
    expect(screen.getByTestId("photo-size").textContent).toBe("small");
    fireEvent.click(screen.getByRole("button", { name: "use medium" }));
    await resolveStagedWrites();
    await waitFor(() => {
      expect(screen.getByTestId("photo-size").textContent).toBe("medium");
    });
    expectStoredMedium();
  };

describe("usePhotoSize in the desktop app", () => {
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
