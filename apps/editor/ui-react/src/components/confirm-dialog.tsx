import {
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type UiTypes from "../types/ui";

// The app's own confirmation dialog, used for every destructive action and
// For the Note editor's unsaved-changes prompt. It takes a title, an optional
// Body, and a confirm/cancel label pair, and reports which was chosen. The
// Cancel choice is focused on open, so a stray Enter (or Tab to it) is the
// Safe one; Escape always abandons.
interface ConfirmDialogProperties {
  body?: string;
  cancelLabel?: string;
  children?: ReactNode;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
}

const doesHandleConfirmEscapeKey = function doesHandleConfirmEscapeKey(
    event: KeyboardEvent,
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
    event: KeyboardEvent,
    first: HTMLButtonElement,
    last: HTMLButtonElement,
  ): void {
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
      return;
    }
    if (event.shiftKey || document.activeElement !== last) {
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
    cancelLabel: string;
    cancelRef: RefObject<HTMLButtonElement | null>;
    confirmLabel: string;
    confirmRef: RefObject<HTMLButtonElement | null>;
    onCancel: () => void;
    onConfirm: () => void;
  }) {
    return (
      <div className="confirm-dialog-actions">
        <button
          className="button"
          onClick={onCancel}
          ref={cancelRef}
          type="button"
        >
          {cancelLabel}
        </button>
        <button
          className="button button-danger"
          onClick={onConfirm}
          ref={confirmRef}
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
  }: ConfirmDialogProperties) {
    const cancelReference = useRef<HTMLButtonElement>(null),
      confirmReference = useRef<HTMLButtonElement>(null);

    useEffect(() => {
      cancelReference.current?.focus();
    }, []);

    useEffect(() => {
      const handleKeyDown = function handleKeyDown(event: KeyboardEvent) {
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

      return () => document.removeEventListener("keydown", handleKeyDown);
    }, [onCancel]);

    {
      const titleId = useId(),
        bodyId = `${titleId}-body`;

      let resolvedAriaDescribedby;
      if (body) {
        resolvedAriaDescribedby = bodyId;
      } else {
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
      const confirm = function confirm(options: UiTypes.ConfirmationOptions) {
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
        settle = function settle(isResult: boolean) {
          const { current } = requestReference,
            previousFocus = restoreFocusReference.current;
          requestReference.current = undefined;
          restoreFocusReference.current = undefined;
          setRequest(undefined);

          if (previousFocus?.isConnected) {
            previousFocus.focus();
          }

          current?.resolve(isResult);
        };

      {
        let dialogValue;
        if (request) {
          dialogValue = (
            <ConfirmDialog
              {...request.options}
              onCancel={() => settle(false)}
              onConfirm={() => settle(true)}
            />
          );
        } else {
          dialogValue = undefined;
        }
        return {
          confirm,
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
  options: UiTypes.ConfirmationOptions;
  resolve: (isResult: boolean) => void;
}

interface ConfirmationApi {
  confirm: (options: UiTypes.ConfirmationOptions) => Promise<boolean>;
  dialog: ReactNode;
  isOpen: boolean;
}

export default confirmDialogModule;
