"use no memo";

import { type JSX, useEffect, useId, useRef } from "react";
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

interface ConfirmDialogReferences {
  readonly cancelReference: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly confirmReference: LockedReferenceObject<LockedHTMLButtonElement | null>;
}

type ConfirmDialogRenderProperties = ConfirmDialogProperties & {
  readonly bodyId: string;
  readonly cancelReference: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly confirmReference: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly describedBy: string | undefined;
  readonly titleId: string;
};

interface ConfirmActionButtonProperties {
  readonly buttonClassName: string;
  readonly label: string;
  readonly onClick: () => void;
  readonly reference: LockedReferenceObject<LockedHTMLButtonElement | null>;
}

interface ConfirmDialogRenderPropertiesWrapper {
  readonly properties: ConfirmDialogRenderProperties;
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
  createConfirmButtonReferenceSetter =
    function createConfirmButtonReferenceSetter(
      reference: LockedReferenceObject<LockedHTMLButtonElement | null>,
    ): (element: LockedHTMLButtonElement | null) => void {
      return function setConfirmButton(
        element: LockedHTMLButtonElement | null,
      ): void {
        Reflect.set(reference, "current", element);
      };
    },
  ConfirmActionButton = function ConfirmActionButton(
    properties: ConfirmActionButtonProperties,
  ): JSX.Element {
    return (
      <button
        className={properties.buttonClassName}
        onClick={properties.onClick}
        ref={createConfirmButtonReferenceSetter(properties.reference)}
        type="button"
      >
        {properties.label}
      </button>
    );
  },
  ConfirmDialogActions = function ConfirmDialogActions(
    properties: ConfirmDialogRenderProperties,
  ): JSX.Element {
    return (
      <div className="confirm-dialog-actions">
        <ConfirmActionButton
          buttonClassName="button"
          label={properties.cancelLabel ?? "Cancel"}
          onClick={properties.onCancel}
          reference={properties.cancelReference}
        />
        <ConfirmActionButton
          buttonClassName="button button-danger"
          label={properties.confirmLabel ?? "Confirm"}
          onClick={properties.onConfirm}
          reference={properties.confirmReference}
        />
      </div>
    );
  },
  useConfirmDialogReferences =
    function useConfirmDialogReferences(): ConfirmDialogReferences {
      const cancelReference = useRef<LockedHTMLButtonElement | null>(null),
        confirmReference = useRef<LockedHTMLButtonElement | null>(null);
      useEffect(() => {
        cancelReference.current?.focus();
      }, []);
      return { cancelReference, confirmReference };
    },
  createConfirmKeydownHandler = function createConfirmKeydownHandler(
    onCancel: () => void,
    cancelReference: LockedReferenceObject<LockedHTMLButtonElement | null>,
    confirmReference: LockedReferenceObject<LockedHTMLButtonElement | null>,
  ): (event: LockedDOMKeyboardEvent) => void {
    return function handleKeyDown(event: LockedDOMKeyboardEvent): void {
      if (doesHandleConfirmEscapeKey(event, onCancel) || event.key !== "Tab") {
        return;
      }
      const first = cancelReference.current,
        last = confirmReference.current;
      if (!first || !last) {
        return;
      }
      trapConfirmDialogFocus(event, first, last);
    };
  },
  useConfirmDialogKeydown = function useConfirmDialogKeydown(
    onCancel: () => void,
    references: ConfirmDialogReferences,
  ): void {
    const { cancelReference, confirmReference } = references;
    useEffect(() => {
      const handleKeyDown = createConfirmKeydownHandler(
        onCancel,
        cancelReference,
        confirmReference,
      );
      document.addEventListener("keydown", handleKeyDown);
      return (): void => {
        document.removeEventListener("keydown", handleKeyDown);
      };
    }, [cancelReference, confirmReference, onCancel]);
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
  buildConfirmDialogRenderProperties =
    function buildConfirmDialogRenderProperties(
      properties: ConfirmDialogProperties,
      references: ConfirmDialogReferences,
      titleId: string,
    ): ConfirmDialogRenderProperties {
      const bodyId = `${titleId}-body`;
      return {
        ...properties,
        bodyId,
        cancelReference: references.cancelReference,
        confirmReference: references.confirmReference,
        describedBy: resolveDescribedBy(properties.body, bodyId),
        titleId,
      };
    },
  ConfirmDialogBody = function ConfirmDialogBody({
    properties,
  }: ConfirmDialogRenderPropertiesWrapper): JSX.Element {
    return (
      <>
        <h2 className="confirm-dialog-title" id={properties.titleId}>
          {properties.title}
        </h2>
        {Boolean(properties.body) && (
          <p className="confirm-dialog-body" id={properties.bodyId}>
            {properties.body}
          </p>
        )}
      </>
    );
  },
  // Extra detail for a destructive request that names a thing rather than a
  // Count: the thumbnail, the serial, the rows about to go.
  ConfirmDialogDetail = function ConfirmDialogDetail({
    properties,
  }: ConfirmDialogRenderPropertiesWrapper): JSX.Element | undefined {
    const hasChildren = Boolean(properties.children);
    if (!hasChildren) {
      return undefined;
    }
    return <div className="confirm-dialog-detail">{properties.children}</div>;
  },
  ConfirmDialogSurface = function ConfirmDialogSurface({
    properties,
  }: ConfirmDialogRenderPropertiesWrapper): JSX.Element {
    return (
      <div
        aria-describedby={properties.describedBy}
        aria-labelledby={properties.titleId}
        aria-modal="true"
        className="confirm-dialog"
        role="dialog"
      >
        <ConfirmDialogBody properties={properties} />
        <ConfirmDialogDetail properties={properties} />
        <ConfirmDialogActions {...properties} />
      </div>
    );
  },
  ConfirmDialog = function ConfirmDialog(
    properties: ConfirmDialogProperties,
  ): JSX.Element {
    const references = useConfirmDialogReferences(),
      titleId = useId(),
      renderProperties = buildConfirmDialogRenderProperties(
        properties,
        references,
        titleId,
      );
    useConfirmDialogKeydown(properties.onCancel, references);
    return (
      <div className="confirm-dialog-overlay" role="presentation">
        <ConfirmDialogSurface properties={renderProperties} />
      </div>
    );
  },
  confirmDialogContentModule = {
    ConfirmDialog,
  };

export default confirmDialogContentModule;
