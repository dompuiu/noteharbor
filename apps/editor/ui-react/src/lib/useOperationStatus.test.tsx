import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("./api", () => ({
  getOperationStatus: vi.fn(),
}));

import { getOperationStatus } from "./api";
import { useOperationStatus } from "./useOperationStatus";

const idle = {
  currentOperation: "idle",
  isBusy: false,
  startedAt: null,
  details: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getOperationStatus).mockResolvedValue(idle);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useOperationStatus", () => {
  test("polls slowly when nothing is transferring", async () => {
    vi.useFakeTimers();
    renderHook(() => useOperationStatus(false));

    expect(getOperationStatus).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1999);
    });
    expect(getOperationStatus).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(getOperationStatus).toHaveBeenCalledTimes(2);
  });

  test("polls fast while a transfer runs", async () => {
    vi.useFakeTimers();
    renderHook(() => useOperationStatus(true));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(getOperationStatus).toHaveBeenCalledTimes(2);
  });

  test("keeps the last status when a poll fails", async () => {
    vi.useFakeTimers();
    vi.mocked(getOperationStatus)
      .mockResolvedValueOnce({
        currentOperation: "export_archive",
        isBusy: true,
        startedAt: null,
        details: null,
      })
      .mockRejectedValueOnce(new Error("offline"));
    const { result } = renderHook(() => useOperationStatus(true));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.currentOperation).toBe("export_archive");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(result.current.currentOperation).toBe("export_archive");
  });
});
