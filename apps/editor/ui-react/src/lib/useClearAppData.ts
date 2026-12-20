import { CATALOG_ROUTES } from "./routes";
import type { ConfirmationOptions } from "../types/ui";
import { assignLocation } from "./navigation";
import { clearAppData } from "./api";
import { errorMessage } from "./errors";
import { useState } from "react";

interface UseClearAppDataOptions {
  busyMessage: string;
  isBusy: boolean;
  onClearResult: () => void;
  requestConfirmation: (options: ConfirmationOptions) => Promise<boolean>;
  setError: (message: string) => void;
}

interface PerformClearOptions {
  onClearResult: () => void;
  setClearingData: (clearing: boolean) => void;
  setError: (message: string) => void;
}

let performClear = async function performClear({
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
};

// The danger zone: delete every collection, showcase and picture. It asks
// First, then reloads the collections list; a failure reports on the same
// Error line as the import and export panels.
export const useClearAppData = function useClearAppData({
  busyMessage,
  isBusy,
  onClearResult,
  requestConfirmation,
  setError,
}: UseClearAppDataOptions) {
  const [clearingData, setClearingData] = useState(false);

  let clearData = async function clearData() {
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
