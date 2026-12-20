import { useEffect, useState } from "react";
import type { OperationStatus } from "../types/api";
import apiModule from "./api";

let { getOperationStatus } = apiModule,
  TRANSFER_POLL_INTERVAL_MS = 500,
  IDLE_POLL_INTERVAL_MS = 2000,
  IDLE_STATUS: OperationStatus = {
    currentOperation: "idle",
    details: undefined,
    isBusy: false,
    startedAt: undefined,
  };

// The server reports one long operation at a time. A transfer in flight polls
// Faster so the progress overlay follows it; otherwise a slow poll is enough
// To notice an operation started elsewhere. A failed poll keeps the last known
// Status rather than blanking the screen.
const useOperationStatus = function useOperationStatus(
  isTransferring: boolean,
): OperationStatus {
  const [operationStatus, setOperationStatus] =
    useState<OperationStatus>(IDLE_STATUS);

  useEffect(() => {
    let active = true,
      loadStatus = async function loadStatus() {
        try {
          const payload = await getOperationStatus();

          if (active) {
            setOperationStatus(payload);
          }
        } catch {
          // Keep the last known status; the next poll tries again.
        }
      },
      timer,
      value;

    void loadStatus();

    if (isTransferring) {
      value = TRANSFER_POLL_INTERVAL_MS;
    } else {
      value = IDLE_POLL_INTERVAL_MS;
    }
    timer = window.setInterval(() => void loadStatus(), value);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isTransferring]);

  return operationStatus;
};

export default useOperationStatus;
