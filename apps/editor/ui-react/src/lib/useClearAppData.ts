import { useState } from "react";
import { clearAppData } from "./api";
import { assignLocation } from "./navigation";
import { CATALOG_ROUTES } from "./routes";

interface ConfirmOptions {
  body?: string;
  confirmLabel?: string;
  title: string;
}

interface UseClearAppDataOptions {
  busyMessage: string;
  isBusy: boolean;
  onClearResult: () => void;
  requestConfirmation: (options: ConfirmOptions) => Promise<boolean>;
  setError: (message: string) => void;
}

// The danger zone: delete every collection, showcase and picture. It asks
// first, then reloads the collections list; a failure reports on the same
// error line as the import and export panels.
export function useClearAppData({
  busyMessage,
  isBusy,
  onClearResult,
  requestConfirmation,
  setError,
}: UseClearAppDataOptions) {
  const [clearingData, setClearingData] = useState(false);

  async function clearData() {
    if (isBusy) {
      setError(busyMessage);
      return;
    }

    const confirmed = await requestConfirmation({
      title: "Delete all current app data and pictures?",
      body: "This cannot be undone.",
      confirmLabel: "Delete data",
    });

    if (!confirmed) {
      return;
    }

    setClearingData(true);
    setError("");
    onClearResult();

    try {
      await clearAppData();
      assignLocation(CATALOG_ROUTES.collections);
    } catch (clearError: unknown) {
      setError(errorMessage(clearError));
    } finally {
      setClearingData(false);
    }
  }

  return { clearData, clearingData };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
