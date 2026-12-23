import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import assignLocation from "../../src/lib/navigation";
import runWithSetupModule from "../support/run-with-setup";
import useClearAppData from "../../src/lib/use-clear-app-data";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      clearAppData: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/navigation", () => {
  const returnValue = {
    default: vi.fn(),
  };
  return returnValue;
});

const { clearAppData } = apiModule,
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
  },
  options = function options(
    overrides: Readonly<Partial<Parameters<typeof useClearAppData>[0]>> = {},
  ): Parameters<typeof useClearAppData>[0] {
    return {
      busyMessage: "busy now",
      isBusy: false,
      onClearResult: vi.fn((): void => {}),
      requestConfirmation: vi.fn().mockResolvedValue(true),
      setError: vi.fn((): void => {}),
      ...overrides,
    };
  };

describe("useClearAppData", () => {
  test("deletes every record after the confirmation and reloads the list", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const onClearResult = vi.fn((): void => {});
      vi.mocked(clearAppData).mockImplementation(async () => {});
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
      const setError = vi.fn((): void => {}),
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
      const setError = vi.fn((): void => {});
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
