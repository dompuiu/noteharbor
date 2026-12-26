"use no memo";

import { type Dispatch, type SetStateAction, useEffect, useState } from "react";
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
  fetchOperationStatus = async function fetchOperationStatus(): Promise<
    ApiTypes.OperationStatus | undefined
  > {
    try {
      return await getOperationStatus();
    } catch {
      return undefined;
    }
  },
  pollIntervalFor = function pollIntervalFor(isTransferring: boolean): number {
    if (isTransferring) {
      return TRANSFER_POLL_INTERVAL_MS;
    }
    return IDLE_POLL_INTERVAL_MS;
  },
  loadOperationStatus = async function loadOperationStatus(
    setOperationStatus: Dispatch<SetStateAction<ApiTypes.OperationStatus>>,
    isActive: () => boolean,
  ): Promise<void> {
    const payload = await fetchOperationStatus();
    if (payload === undefined) {
      // Keep the last known status; the next poll tries again.
      return;
    }
    if (isActive()) {
      setOperationStatus(payload);
    }
  },
  useOperationStatusPolling = function useOperationStatusPolling(
    isTransferring: boolean,
    setOperationStatus: Dispatch<SetStateAction<ApiTypes.OperationStatus>>,
  ): void {
    useEffect(() => {
      let isActive = true;
      const interval = pollIntervalFor(isTransferring),
        timer = setInterval(
          () => void loadOperationStatus(setOperationStatus, () => isActive),
          interval,
        );
      void loadOperationStatus(setOperationStatus, () => isActive);
      return (): void => {
        isActive = false;
        clearInterval(timer);
      };
    }, [isTransferring, setOperationStatus]);
  },
  useOperationStatus = function useOperationStatus(
    isTransferring: boolean,
  ): ApiTypes.OperationStatus {
    const [operationStatus, setOperationStatus] =
      useState<ApiTypes.OperationStatus>(IDLE_STATUS);
    useOperationStatusPolling(isTransferring, setOperationStatus);
    return operationStatus;
  };

export default useOperationStatus;
