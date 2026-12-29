/* oxlint-disable eslint/max-lines-per-function -- Operation polling owns interval, timer cleanup, and status state. */
import { type Accessor, createEffect, createSignal } from "solid-js";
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
  fetchOperationStatusSolid =
    async function fetchOperationStatusSolid(): Promise<
      ApiTypes.OperationStatus | undefined
    > {
      try {
        return await getOperationStatus();
      } catch {
        return undefined;
      }
    },
  pollIntervalForSolid = function pollIntervalForSolid(
    isTransferringSolid: boolean,
  ): number {
    if (isTransferringSolid) {
      return TRANSFER_POLL_INTERVAL_MS;
    }
    return IDLE_POLL_INTERVAL_MS;
  },
  useOperationStatusSolid = function useOperationStatusSolid(
    isTransferringSolid: Accessor<boolean>,
  ): Accessor<ApiTypes.OperationStatus> {
    const [operationStatus, setOperationStatus] =
      createSignal<ApiTypes.OperationStatus>(IDLE_STATUS);

    createEffect(
      () => isTransferringSolid(),
      (transferringSolid): (() => void) => {
        let isActiveSolid = true;
        const loadStatusSolid =
            async function loadStatusSolid(): Promise<void> {
              const payloadSolid = await fetchOperationStatusSolid();
              if (payloadSolid !== undefined && isActiveSolid) {
                setOperationStatus(() => payloadSolid);
              }
            },
          timerSolid = setInterval(
            () => void loadStatusSolid(),
            pollIntervalForSolid(transferringSolid),
          );
        void loadStatusSolid();
        return (): void => {
          isActiveSolid = false;
          clearInterval(timerSolid);
        };
      },
    );

    return operationStatus;
  };

export default useOperationStatusSolid;
