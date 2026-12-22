import { useEffect, useState } from "react";
import type ApiTypes from "../types/api";
import apiModule from "./api";

// The server reports one long operation at a time. A transfer in flight polls
// Faster so the progress overlay follows it; otherwise a slow poll is enough
// To notice an operation started elsewhere. A failed poll keeps the last known
// Status rather than blanking the screen.
const { getOperationStatus } = apiModule,
  TRANSFER_POLL_INTERVAL_MS = 500,
  IDLE_POLL_INTERVAL_MS = 2000,
  IDLE_STATUS: ApiTypes.OperationStatus = {
    currentOperation: "idle",
    details: undefined,
    isBusy: false,
    startedAt: undefined,
  },
  useOperationStatus = function useOperationStatus(
    isTransferring: boolean,
  ): ApiTypes.OperationStatus {
    const [operationStatus, setOperationStatus] =
      useState<ApiTypes.OperationStatus>(IDLE_STATUS);

    useEffect(() => {
      let isActive = true,
        value;
      const loadStatus = async function loadStatus() {
        let payload;
        try {
          payload = await getOperationStatus();
        } catch {
          // Keep the last known status; the next poll tries again.
          return;
        }

        if (isActive) {
          setOperationStatus(payload);
        }
      };

      void loadStatus();

      if (isTransferring) {
        value = TRANSFER_POLL_INTERVAL_MS;
      } else {
        value = IDLE_POLL_INTERVAL_MS;
      }
      {
        const timer = setInterval(() => void loadStatus(), value);

        return () => {
          isActive = false;
          clearInterval(timer);
        };
      }
    }, [isTransferring]);

    return operationStatus;
  };

export default useOperationStatus;
