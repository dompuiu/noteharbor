import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import runWithSetupModule from "../support/run-with-setup";
import useOperationStatus from "../../src/lib/use-operation-status";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      getOperationStatus: vi.fn(),
    },
  };
  return returnValue;
});

const { getOperationStatus } = apiModule,
  idle = {
    currentOperation: "idle",
    details: undefined,
    isBusy: false,
    startedAt: undefined,
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.mocked(getOperationStatus).mockResolvedValue(idle);
  },
  SLOW_POLL_JUST_BEFORE_TICK_MS = 1999,
  FAST_POLL_INTERVAL_MS = 500;

describe("useOperationStatus", () => {
  test("polls slowly when nothing is transferring", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.useFakeTimers();
      renderHook(() => useOperationStatus(false));

      expect(getOperationStatus).toHaveBeenCalledTimes(1);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(SLOW_POLL_JUST_BEFORE_TICK_MS);
      });

      expect(getOperationStatus).toHaveBeenCalledTimes(1);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });

      expect(getOperationStatus).toHaveBeenCalledTimes(2);
    });
  });

  test("polls fast while a transfer runs", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.useFakeTimers();
      renderHook(() => useOperationStatus(true));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(FAST_POLL_INTERVAL_MS);
      });

      expect(getOperationStatus).toHaveBeenCalledTimes(2);
    });
  });

  test("keeps the last status when a poll fails", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.useFakeTimers();
      vi.mocked(getOperationStatus)
        .mockResolvedValueOnce({
          currentOperation: "export_archive",
          details: undefined,
          isBusy: true,
          startedAt: undefined,
        })
        .mockRejectedValueOnce(new Error("offline"));
      const { result } = renderHook(() => useOperationStatus(true));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      expect(result.current.currentOperation).toBe("export_archive");

      await act(async () => {
        await vi.advanceTimersByTimeAsync(FAST_POLL_INTERVAL_MS);
      });

      expect(result.current.currentOperation).toBe("export_archive");
    });
  });
});
