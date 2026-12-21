import type UiTypes from "../types/ui";
import apiModule from "./api";
import assignLocation from "./navigation";
import errorsModule from "./errors";
import routesModule from "./routes";
import { useState } from "react";

interface UseClearAppDataOptions {
  busyMessage: string;
  isBusy: boolean;
  onClearResult: () => void;
  requestConfirmation: (
    options: UiTypes.ConfirmationOptions,
  ) => Promise<boolean>;
  setError: (message: string) => void;
}

interface PerformClearOptions {
  onClearResult: () => void;
  setClearingData: (isClearing: boolean) => void;
  setError: (message: string) => void;
}

// The danger zone: delete every collection, showcase and picture. It asks
// First, then reloads the collections list; a failure reports on the same
// Error line as the import and export panels.
const { CATALOG_ROUTES } = routesModule,
  { clearAppData } = apiModule,
  { errorMessage } = errorsModule,
  performClear = async function performClear({
    onClearResult,
    setClearingData,
    setError,
  }: PerformClearOptions) {
    setClearingData(true);
    setError("");
    onClearResult();

    try {
      await clearAppData();
      assignLocation(CATALOG_ROUTES.collections);
    } catch (clearError: unknown) {
      setError(errorMessage(clearError));
    }
    setClearingData(false);
  },
  useClearAppData = function useClearAppData({
    busyMessage,
    isBusy,
    onClearResult,
    requestConfirmation,
    setError,
  }: UseClearAppDataOptions) {
    const [clearingData, setClearingData] = useState(false),
      clearData = async function clearData() {
        if (isBusy) {
          setError(busyMessage);
          return;
        }

        const confirmed = await requestConfirmation({
          body: "This cannot be undone.",
          confirmLabel: "Delete data",
          title: "Delete all current app data and pictures?",
        });

        if (!confirmed) {
          return;
        }

        await performClear({ onClearResult, setClearingData, setError });
      };

    return { clearData, clearingData };
  };

export default useClearAppData;
