import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import apiModule from "./api";
import assignLocation from "./navigation";
import runWithSetupModule from "../test/run-with-setup";
import useClearAppData from "./use-clear-app-data";

let { clearAppData } = apiModule,
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
  };

vi.mock("./api", () => ({
  default: {
    clearAppData: vi.fn(),
  },
}));

vi.mock("./navigation", () => ({
  default: vi.fn(),
}));

const options = function options(
  overrides: Partial<Parameters<typeof useClearAppData>[0]> = {},
): Parameters<typeof useClearAppData>[0] {
  return {
    busyMessage: "busy now",
    isBusy: false,
    onClearResult: vi.fn(),
    requestConfirmation: vi.fn().mockResolvedValue(true),
    setError: vi.fn(),
    ...overrides,
  };
};

describe("useClearAppData", () => {
  test("deletes every record after the confirmation and reloads the list", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const onClearResult = vi.fn();
      vi.mocked(clearAppData).mockResolvedValue(undefined);
      {
        const { result } = renderHook(() =>
          useClearAppData(options({ onClearResult })),
        );

        await act(async () => {
          await result.current.clearData();
        });
      }

      expect(clearAppData).toHaveBeenCalled();
      expect(onClearResult).toHaveBeenCalled();
      expect(assignLocation).toHaveBeenCalledWith("/catalog/collections");
    });
  });

  test("keeps the data when the confirmation is refused", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const requestConfirmation = vi.fn().mockResolvedValue(false),
        { result } = renderHook(() =>
          useClearAppData(options({ requestConfirmation })),
        );

      await act(async () => {
        await result.current.clearData();
      });

      expect(clearAppData).not.toHaveBeenCalled();
      expect(assignLocation).not.toHaveBeenCalled();
    });
  });

  test("refuses to run while the server is busy", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const setError = vi.fn(),
        { result } = renderHook(() =>
          useClearAppData(options({ isBusy: true, setError })),
        );

      await act(async () => {
        await result.current.clearData();
      });

      expect(setError).toHaveBeenCalledWith("busy now");
      expect(clearAppData).not.toHaveBeenCalled();
    });
  });

  test("reports a failed clear and stops the spinner", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const setError = vi.fn();
      vi.mocked(clearAppData).mockRejectedValue(new Error("disk is read-only"));
      {
        const { result } = renderHook(() =>
          useClearAppData(options({ setError })),
        );

        await act(async () => {
          await result.current.clearData();
        });

        expect(setError).toHaveBeenCalledWith("disk is read-only");
        expect(result.current.clearingData).toBe(false);
      }
    });
  });
});
