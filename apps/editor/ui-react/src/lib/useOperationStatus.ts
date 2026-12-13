import { useEffect, useState } from "react";
import { getOperationStatus } from "./api";
import type { OperationStatus } from "../types/api";

const IDLE_STATUS: OperationStatus = {
  currentOperation: "idle",
  isBusy: false,
  startedAt: null,
  details: null,
};

// The server reports one long operation at a time. A transfer in flight polls
// faster so the progress overlay follows it; otherwise a slow poll is enough
// to notice an operation started elsewhere. A failed poll keeps the last known
// status rather than blanking the screen.
export function useOperationStatus(
  isTransferring: boolean,
): OperationStatus {
  const [operationStatus, setOperationStatus] =
    useState<OperationStatus>(IDLE_STATUS);

  useEffect(() => {
    let active = true;

    async function loadStatus() {
      try {
        const payload = await getOperationStatus();
        if (active) {
          setOperationStatus(payload);
        }
      } catch {
        if (active) {
          setOperationStatus((current) => current);
        }
      }
    }

    loadStatus();
    const timer = window.setInterval(loadStatus, isTransferring ? 500 : 2000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isTransferring]);

  return operationStatus;
}
