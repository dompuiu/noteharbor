/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements -- Clear-data hook owns confirmation, busy guard, and error reporting. */
import { type Accessor, createSignal } from "solid-js";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import assignLocation from "./navigation";
import errorsModule from "./errors";
import routesModule from "./routes";

interface UseClearAppDataOptions {
  readonly busyMessage: Accessor<string>;
  readonly isBusy: Accessor<boolean>;
  readonly onClearResult: () => void;
  readonly requestConfirmation: (
    options: UiTypes.ConfirmationOptions,
  ) => Promise<boolean>;
  readonly setError: (message: string) => void;
}

interface ClearAppDataResult {
  readonly clearData: () => Promise<void>;
  readonly clearingData: boolean;
}

const { CATALOG_ROUTES } = routesModule,
  { clearAppData } = apiModule,
  { errorMessage } = errorsModule,
  useClearAppData = function useClearAppData(
    options: Readonly<UseClearAppDataOptions>,
  ): ClearAppDataResult {
    const [clearingData, setClearingData] = createSignal(false),
      clearData = async function clearData(): Promise<void> {
        if (options.isBusy()) {
          options.setError(options.busyMessage());
          return;
        }
        const confirmed = await options.requestConfirmation({
          body: "This cannot be undone.",
          confirmLabel: "Delete data",
          title: "Delete all current app data and pictures?",
        });
        if (!confirmed) {
          return;
        }
        setClearingData(true);
        options.setError("");
        options.onClearResult();

        try {
          await clearAppData();
          assignLocation(CATALOG_ROUTES.collections);
        } catch (clearError: unknown) {
          options.setError(errorMessage(clearError));
        }
        setClearingData(false);
      };

    return {
      clearData,
      get clearingData(): boolean {
        return clearingData();
      },
    };
  };

export default useClearAppData;
