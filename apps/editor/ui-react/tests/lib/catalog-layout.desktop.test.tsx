import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import catalogLayoutModule from "../../src/lib/catalog-layout";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { useCatalogLayout } = catalogLayoutModule,
  setupTest = function setupTest(): void {
    localStorage.clear();
    delete globalThis.noteHarborDesktop;
    vi.restoreAllMocks();
  },
  TestHarness = function TestHarness(): JSX.Element {
    const [catalogLayout, setCatalogLayout] = useCatalogLayout();
    return (
      <div>
        <span data-testid="catalog-layout">{catalogLayout}</span>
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
  };

describe("useCatalogLayout in the desktop app", () => {
  test("hydrates from the file-backed desktop preference when localStorage is empty", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const bridge = {
        getShowcaseCatalogLayout: vi.fn().mockResolvedValue("rail"),
        setShowcaseCatalogLayout: vi.fn().mockResolvedValue("rail"),
      };
      vi.stubGlobal("noteHarborDesktop", bridge);

      render(<TestHarness />);

      await waitFor(() => {
        expect(screen.getByTestId("catalog-layout").textContent).toBe("rail");
      });

      expect(bridge.getShowcaseCatalogLayout).toHaveBeenCalledTimes(1);
    });
  });

  test("persists changes to the desktop preference", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        bridge = {
          getShowcaseCatalogLayout: vi.fn().mockResolvedValue("labels"),
          setShowcaseCatalogLayout: vi.fn().mockResolvedValue("labels"),
        };
      vi.stubGlobal("noteHarborDesktop", bridge);

      render(<TestHarness />);
      await waitFor(() => {
        expect(bridge.getShowcaseCatalogLayout).toHaveBeenCalled();
      });

      await user.click(screen.getByRole("button", { name: "use rail" }));

      await waitFor(() => {
        expect(bridge.setShowcaseCatalogLayout).toHaveBeenCalledWith("rail");
      });

      expect(localStorage.getItem("noteharbor.showcaseCatalogLayout")).toBe(
        "rail",
      );
    });
  });

  test("keeps working with localStorage only when no desktop bridge exists", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      render(<TestHarness />);

      expect(screen.getByTestId("catalog-layout").textContent).toBe("labels");

      await user.click(screen.getByRole("button", { name: "use rail" }));

      await waitFor(() => {
        expect(screen.getByTestId("catalog-layout").textContent).toBe("rail");
      });

      expect(localStorage.getItem("noteharbor.showcaseCatalogLayout")).toBe(
        "rail",
      );
    });
  });
});
