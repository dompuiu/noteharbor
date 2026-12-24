import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import photoSizeModule from "../../src/lib/photo-size";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { usePhotoSize } = photoSizeModule,
  setupTest = function setupTest(): void {
    localStorage.clear();
    delete globalThis.noteHarborDesktop;
    vi.restoreAllMocks();
  },
  TestHarness = function TestHarness(): JSX.Element {
    const [photoSize, setPhotoSize] = usePhotoSize();
    return (
      <div>
        <span data-testid="photo-size">{photoSize}</span>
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
    // Every desktop launch is a fresh `localStorage` origin (random port),
    // So the remembered size must come from the main-process preference.
    const bridge = {
      getShowcasePhotoSize: vi.fn().mockResolvedValue("large"),
      setShowcasePhotoSize: vi.fn().mockResolvedValue("large"),
    };
    vi.stubGlobal("noteHarborDesktop", bridge);

    render(<TestHarness />);

    await waitFor(() => {
      expect(screen.getByTestId("photo-size").textContent).toBe("large");
    });

    expect(bridge.getShowcasePhotoSize).toHaveBeenCalledTimes(1);
  },
  runPersistsChanges = async function runPersistsChanges(): Promise<void> {
    const user = userEvent.setup(),
      bridge = {
        getShowcasePhotoSize: vi.fn().mockResolvedValue("small"),
        setShowcasePhotoSize: vi.fn().mockResolvedValue("small"),
      };
    vi.stubGlobal("noteHarborDesktop", bridge);
    render(<TestHarness />);
    await waitFor(() => {
      expect(bridge.getShowcasePhotoSize).toHaveBeenCalled();
    });

    await user.click(screen.getByRole("button", { name: "use medium" }));

    await waitFor(() => {
      expect(bridge.setShowcasePhotoSize).toHaveBeenCalledWith("medium");
    });

    expectStoredMedium();
  },
  runLocalStorageOnly = async function runLocalStorageOnly(): Promise<void> {
    const user = userEvent.setup();
    render(<TestHarness />);

    expect(screen.getByTestId("photo-size").textContent).toBe("small");

    await user.click(screen.getByRole("button", { name: "use medium" }));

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
});

describe("usePhotoSize in the desktop app part 2", () => {
  test("persists changes to the desktop preference", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runPersistsChanges);
  });
});

describe("usePhotoSize in the desktop app part 3", () => {
  test("keeps working with localStorage only when no desktop bridge exists", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runLocalStorageOnly);
  });
});
