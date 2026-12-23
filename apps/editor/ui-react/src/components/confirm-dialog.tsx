import { type JSX, useEffect, useId, useRef, useState } from "react";
import type UiTypes from "../types/ui";
import domTypeGuards from "../lib/dom-guards";

// The app's own confirmation dialog, used for every destructive action and
// For the Note editor's unsaved-changes prompt. It takes a title, an optional
// Body, and a confirm/cancel label pair, and reports which was chosen. The
// Cancel choice is focused on open, so a stray Enter (or Tab to it) is the
// Safe one; Escape always abandons.
interface ConfirmDialogProperties {
  readonly body?: string;
  readonly cancelLabel?: string;
  readonly children?: LockedReactNode;
  readonly confirmLabel?: string;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
  readonly title: string;
}

const doesHandleConfirmEscapeKey = function doesHandleConfirmEscapeKey(
    event: LockedDOMKeyboardEvent,
    onCancel: () => void,
  ): boolean {
    if (event.key !== "Escape") {
      return false;
    }
    event.preventDefault();
    event.stopPropagation();
    onCancel();
    return true;
  },
  trapConfirmDialogFocus = function trapConfirmDialogFocus(
    event: LockedDOMKeyboardEvent,
    first: LockedHTMLButtonElement,
    last: LockedHTMLButtonElement,
  ): void {
    if (
      event.shiftKey &&
      document.activeElement === domTypeGuards.requireElement(first)
    ) {
      event.preventDefault();
      last.focus();
      return;
    }
    if (
      event.shiftKey ||
      document.activeElement !== domTypeGuards.requireElement(last)
    ) {
      return;
    }

    event.preventDefault();
    first.focus();
  },
  ConfirmDialogActions = function ConfirmDialogActions({
    cancelLabel,
    cancelRef,
    confirmLabel,
    confirmRef,
    onCancel,
    onConfirm,
  }: {
    readonly cancelLabel: string;
    readonly cancelRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
    readonly confirmLabel: string;
    readonly confirmRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
    readonly onCancel: () => void;
    readonly onConfirm: () => void;
  }): JSX.Element {
    return (
      <div className="confirm-dialog-actions">
        <button
          className="button"
          onClick={onCancel}
          ref={(element: LockedHTMLButtonElement | null): void => {
            Reflect.set(cancelRef, "current", element);
          }}
          type="button"
        >
          {cancelLabel}
        </button>
        <button
          className="button button-danger"
          onClick={onConfirm}
          ref={(element: LockedHTMLButtonElement | null): void => {
            Reflect.set(confirmRef, "current", element);
          }}
          type="button"
        >
          {confirmLabel}
        </button>
      </div>
    );
  },
  ConfirmDialog = function ConfirmDialog({
    body,
    cancelLabel = "Cancel",
    children,
    confirmLabel = "Confirm",
    onCancel,
    onConfirm,
    title,
  }: ConfirmDialogProperties): JSX.Element {
    const cancelReference = useRef<HTMLButtonElement>(null),
      confirmReference = useRef<HTMLButtonElement>(null);

    useEffect(() => {
      cancelReference.current?.focus();
    }, []);

    useEffect(() => {
      const handleKeyDown = function handleKeyDown(
        event: LockedDOMKeyboardEvent,
      ): void {
        if (
          doesHandleConfirmEscapeKey(event, onCancel) ||
          event.key !== "Tab"
        ) {
          return;
        }

        const first = cancelReference.current,
          last = confirmReference.current;

        if (!first || !last) {
          return;
        }

        trapConfirmDialogFocus(event, first, last);
      };

      document.addEventListener("keydown", handleKeyDown);

      return (): void => {
        document.removeEventListener("keydown", handleKeyDown);
      };
    }, [onCancel]);

    {
      const titleId = useId(),
        bodyId = `${titleId}-body`;

      let resolvedAriaDescribedby: string | undefined = bodyId;
      if (body === undefined || body === "") {
        resolvedAriaDescribedby = undefined;
      }
      return (
        <div className="confirm-dialog-overlay" role="presentation">
          <div
            aria-describedby={resolvedAriaDescribedby}
            aria-labelledby={titleId}
            aria-modal="true"
            className="confirm-dialog"
            role="dialog"
          >
            <h2 className="confirm-dialog-title" id={titleId}>
              {title}
            </h2>
            {Boolean(body) && (
              <p className="confirm-dialog-body" id={bodyId}>
                {body}
              </p>
            )}
            {/* Extra detail for a destructive request that names a thing rather
            than a count: the thumbnail, the serial, the rows about to go. */}
            {Boolean(children) && (
              <div className="confirm-dialog-detail">{children}</div>
            )}
            <ConfirmDialogActions
              cancelLabel={cancelLabel}
              cancelRef={cancelReference}
              confirmLabel={confirmLabel}
              confirmRef={confirmReference}
              onCancel={onCancel}
              onConfirm={onConfirm}
            />
          </div>
        </div>
      );
    }
  },
  // Pairs the dialog with the promise-shaped call sites: `confirm(options)`
  // Resolves true when the user confirms and false when they cancel or
  // Dismiss. Render `dialog` somewhere in the tree.
  useConfirmation = function useConfirmation(): ConfirmationApi {
    const [request, setRequest] = useState<ConfirmationRequest | undefined>(),
      requestReference = useRef<ConfirmationRequest | undefined>(undefined),
      restoreFocusReference = useRef<HTMLElement | undefined>(undefined);

    {
      const shouldConfirm = async function shouldConfirm(
          options: UiTypes.ConfirmationOptions,
        ): Promise<boolean> {
          return new Promise<boolean>((resolve) => {
            // A second request must never strand the first promise: settle it as
            // A cancel before replacing it.
            const previousRequest = requestReference.current;
            if (document.activeElement instanceof HTMLElement) {
              restoreFocusReference.current = document.activeElement;
            } else {
              restoreFocusReference.current = undefined;
            }

            requestReference.current = { options, resolve };
            setRequest(requestReference.current);
            previousRequest?.resolve(false);
          });
        },
        settle = function settle(isResult: boolean): void {
          const { current } = requestReference,
            previousFocus = restoreFocusReference.current;
          requestReference.current = undefined;
          restoreFocusReference.current = undefined;
          setRequest(undefined);

          if (previousFocus?.isConnected === true) {
            previousFocus.focus();
          }

          current?.resolve(isResult);
        };

      {
        const dialogValue = (function resolveDialogValue():
          | JSX.Element
          | undefined {
          if (!request) {
            return undefined;
          }
          return (
            <ConfirmDialog
              {...request.options}
              onCancel={() => {
                settle(false);
              }}
              onConfirm={() => {
                settle(true);
              }}
            />
          );
        })();
        return {
          confirm: shouldConfirm,
          dialog: dialogValue,
          isOpen: Boolean(request),
        };
      }
    }
  },
  confirmDialogModule = {
    ConfirmDialog,
    useConfirmation,
  };

interface ConfirmationRequest {
  readonly options: UiTypes.ConfirmationOptions;
  readonly resolve: (isResult: boolean) => void;
}

interface ConfirmationApi {
  readonly confirm: (options: UiTypes.ConfirmationOptions) => Promise<boolean>;
  readonly dialog: LockedReactNode;
  readonly isOpen: boolean;
}

export default confirmDialogModule;
