/* oxlint-disable eslint/max-lines-per-function -- Component markup and controller setup keep the DOM contract and handlers together. */
import { Show, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import type UiTypes from "../types/ui";
import confirmDialogContentModule from "./confirm-dialog-content";

interface ConfirmationRequest {
  readonly options: UiTypes.ConfirmationOptions;
  readonly resolve: (isResult: boolean) => void;
}

interface ConfirmationApi {
  readonly confirm: (options: UiTypes.ConfirmationOptions) => Promise<boolean>;
  readonly dialog: JSX.Element;
  readonly isOpen: boolean;
}

const { ConfirmDialog } = confirmDialogContentModule,
  resolveRestoreFocus = function resolveRestoreFocus():
    | LockedHTMLElement
    | undefined {
    if (document.activeElement instanceof HTMLElement) {
      return document.activeElement;
    }
    return undefined;
  },
  // Pairs the dialog with the promise-shaped call sites: `confirm(options)`
  // Resolves true when the user confirms and false when they cancel or
  // Dismiss. Render `dialog` somewhere in the tree.
  useConfirmation = function useConfirmation(): ConfirmationApi {
    const [request, setRequest] = createSignal<
        ConfirmationRequest | undefined
      >(),
      state: {
        request?: ConfirmationRequest;
        restoreFocus?: LockedHTMLElement;
      } = {},
      settle = function settle(isResult: boolean): void {
        const current = state.request,
          previousFocus = state.restoreFocus;
        state.request = undefined;
        state.restoreFocus = undefined;
        setRequest(undefined);
        if (previousFocus?.isConnected === true) {
          previousFocus.focus();
        }
        current?.resolve(isResult);
      },
      // eslint-disable-next-line unicorn-js/consistent-boolean-name -- Confirmation returns a promise of the user's boolean decision.
      requestConfirmation = async function requestConfirmation(
        options: UiTypes.ConfirmationOptions,
      ): Promise<boolean> {
        return new Promise<boolean>((resolve) => {
          // A second request must never strand the first promise: settle it as
          // A cancel before replacing it.
          const previousRequest = state.request;
          state.restoreFocus = resolveRestoreFocus();
          state.request = { options, resolve };
          setRequest(state.request);
          previousRequest?.resolve(false);
        });
      },
      dialog = (
        <Show when={request()}>
          {(current) => {
            const dialog = (
              <ConfirmDialog
                body={current().options.body}
                cancelLabel={current().options.cancelLabel}
                confirmLabel={current().options.confirmLabel}
                onCancel={() => {
                  settle(false);
                }}
                onConfirm={() => {
                  settle(true);
                }}
                title={current().options.title}
              >
                {current().options.children}
              </ConfirmDialog>
            );
            return dialog;
          }}
        </Show>
      ),
      confirmationApi: ConfirmationApi = {
        confirm: requestConfirmation,
        dialog,
        get isOpen(): boolean {
          return request() !== undefined;
        },
      };
    return confirmationApi;
  },
  confirmDialogHooksModule = {
    useConfirmation,
  };

export default confirmDialogHooksModule;
