/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements -- Component markup and controller setup keep the DOM contract and handlers together. */
import { Show, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import domTypeGuards from "../lib/dom-guards";
import reactiveModule from "../lib/reactive";

// The app's own confirmation dialog, used for every destructive action and
// For the Note editor's unsaved-changes prompt. It takes a title, an optional
// Body, and a confirm/cancel label pair, and reports which was chosen. The
// Cancel choice is focused on open, so a stray Enter (or Tab to it) is the
// Safe one; Escape always abandons.
interface ConfirmDialogProperties {
  readonly body?: string;
  readonly cancelLabel?: string;
  readonly children?: ReadonlyContent;
  readonly confirmLabel?: string;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
  readonly title: string;
}

const { createDomId } = reactiveModule,
  doesHandleConfirmEscapeKey = function doesHandleConfirmEscapeKey(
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
    first: LockedHTMLButtonElement | undefined,
    last: LockedHTMLButtonElement | undefined,
  ): void {
    if (!first || !last) {
      return;
    }
    const isShift = event.shiftKey,
      { activeElement } = document;
    if (isShift && activeElement === domTypeGuards.requireElement(first)) {
      event.preventDefault();
      last.focus();
      return;
    }
    if (isShift || activeElement !== domTypeGuards.requireElement(last)) {
      return;
    }
    event.preventDefault();
    first.focus();
  },
  resolveDescribedBy = function resolveDescribedBy(
    body: string | undefined,
    bodyId: string,
  ): string | undefined {
    if (body === undefined || body === "") {
      return undefined;
    }
    return bodyId;
  },
  ConfirmDialogBody = function ConfirmDialogBody(properties: {
    readonly body: string | undefined;
    readonly bodyId: string;
    readonly title: string;
    readonly titleId: string;
  }): JSX.Element {
    return (
      <>
        <h2 class="confirm-dialog-title" id={properties.titleId}>
          {properties.title}
        </h2>
        <Show when={properties.body}>
          <p class="confirm-dialog-body" id={properties.bodyId}>
            {properties.body}
          </p>
        </Show>
      </>
    );
  },
  ConfirmDialogDetail = function ConfirmDialogDetail(properties: {
    readonly children: ReadonlyContent;
  }): JSX.Element {
    return <div class="confirm-dialog-detail">{properties.children}</div>;
  },
  ConfirmActionButton = function ConfirmActionButton(properties: {
    readonly buttonClassName: string;
    readonly label: string;
    readonly onClick: () => void;
    readonly onRef: (element: LockedHTMLButtonElement | null) => void;
  }): JSX.Element {
    return (
      <button
        class={properties.buttonClassName}
        onClick={(): void => {
          properties.onClick();
        }}
        ref={properties.onRef}
        type="button"
      >
        {properties.label}
      </button>
    );
  },
  ConfirmDialogActions = function ConfirmDialogActions(
    properties: Pick<
      ConfirmDialogProperties,
      "cancelLabel" | "confirmLabel" | "onCancel" | "onConfirm"
    > & {
      readonly cancelRef: (element: LockedHTMLButtonElement | null) => void;
      readonly confirmRef: (element: LockedHTMLButtonElement | null) => void;
    },
  ): JSX.Element {
    return (
      <div class="confirm-dialog-actions">
        <ConfirmActionButton
          buttonClassName="button"
          label={properties.cancelLabel ?? "Cancel"}
          onClick={properties.onCancel}
          onRef={properties.cancelRef}
        />
        <ConfirmActionButton
          buttonClassName="button button-danger"
          label={properties.confirmLabel ?? "Confirm"}
          onClick={properties.onConfirm}
          onRef={properties.confirmRef}
        />
      </div>
    );
  },
  ConfirmDialogSurface = function ConfirmDialogSurface(
    properties: ConfirmDialogProperties & {
      readonly bodyId: string;
      readonly cancelRef: (element: LockedHTMLButtonElement | null) => void;
      readonly confirmRef: (element: LockedHTMLButtonElement | null) => void;
      readonly titleId: string;
    },
  ): JSX.Element {
    return (
      <div
        aria-describedby={resolveDescribedBy(
          properties.body,
          properties.bodyId,
        )}
        aria-labelledby={properties.titleId}
        aria-modal="true"
        class="confirm-dialog"
        role="dialog"
      >
        <ConfirmDialogBody
          body={properties.body}
          bodyId={properties.bodyId}
          title={properties.title}
          titleId={properties.titleId}
        />
        <Show when={properties.children}>
          <ConfirmDialogDetail>{properties.children}</ConfirmDialogDetail>
        </Show>
        <ConfirmDialogActions
          cancelLabel={properties.cancelLabel}
          cancelRef={properties.cancelRef}
          confirmLabel={properties.confirmLabel}
          confirmRef={properties.confirmRef}
          onCancel={properties.onCancel}
          onConfirm={properties.onConfirm}
        />
      </div>
    );
  },
  ConfirmDialog = function ConfirmDialog(
    properties: ConfirmDialogProperties,
  ): JSX.Element {
    const titleId = createDomId("confirm"),
      bodyId = `${titleId}-body`,
      buttonState: {
        cancel?: LockedHTMLButtonElement;
        confirm?: LockedHTMLButtonElement;
      } = {},
      setCancel = function setCancel(
        element: LockedHTMLButtonElement | null,
      ): void {
        buttonState.cancel = element ?? undefined;
      },
      setConfirm = function setConfirm(
        element: LockedHTMLButtonElement | null,
      ): void {
        buttonState.confirm = element ?? undefined;
      },
      handleKeyDown = function handleKeyDown(
        event: LockedDOMKeyboardEvent,
      ): void {
        if (
          doesHandleConfirmEscapeKey(event, () => {
            properties.onCancel();
          }) ||
          event.key !== "Tab"
        ) {
          return;
        }
        trapConfirmDialogFocus(event, buttonState.cancel, buttonState.confirm);
      };
    onSettled(() => {
      buttonState.cancel?.focus();
      document.addEventListener("keydown", handleKeyDown);
      return (): void => {
        document.removeEventListener("keydown", handleKeyDown);
      };
    });
    return (
      <div class="confirm-dialog-overlay" role="presentation">
        <ConfirmDialogSurface
          body={properties.body}
          bodyId={bodyId}
          cancelLabel={properties.cancelLabel}
          cancelRef={setCancel}
          children={properties.children}
          confirmLabel={properties.confirmLabel}
          confirmRef={setConfirm}
          onCancel={properties.onCancel}
          onConfirm={properties.onConfirm}
          title={properties.title}
          titleId={titleId}
        />
      </div>
    );
  },
  confirmDialogContentModule = {
    ConfirmDialog,
  };

export default confirmDialogContentModule;
