"use no memo";

import type { JSX } from "react";

// The shared modal shell: a dismissible scrim holding one dialog panel. A
// Click only dismisses when it lands on the scrim itself, so panel content
// Never needs its own stopPropagation wrapper. Escape, focus entry, focus
// Traps and roving keys stay with each dialog: their semantics differ (the
// Image popover unwinds zoom first, the sibling tray owns arrow keys, the
// Shortcuts overlay also closes on "?").
interface ModalBackdropProperties {
  readonly ariaDescribedBy?: string;
  readonly ariaLabel?: string;
  readonly ariaLabelledBy?: string;
  readonly ariaModal?: boolean;
  readonly backdropClassName: string;
  readonly children?: LockedReactNode;
  readonly onBackdropClick?: (
    event: LockedReactMouseEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onClose?: () => void;
  readonly panelAs?: "div" | "section";
  readonly panelClassName: string;
  readonly panelRef?: LockedReference<LockedHTMLElement>;
  readonly panelTabIndex?: number;
}

const resolveAriaModal = function resolveAriaModal(
    isModal: boolean,
  ): "true" | undefined {
    if (isModal) {
      return "true";
    }
    return undefined;
  },
  createModalPanelReferenceSetter = function createModalPanelReferenceSetter(
    reference: LockedReference<LockedHTMLElement> | undefined,
  ): (element: LockedHTMLElement | null) => void {
    return function setModalPanel(element: LockedHTMLElement | null): void {
      if (typeof reference === "function") {
        reference(element);
      } else if (reference !== undefined && reference !== null) {
        Reflect.set(reference, "current", element);
      }
    };
  },
  handleModalBackdropClick = function handleModalBackdropClick(
    event: LockedReactMouseEvent<LockedHTMLDivElement>,
    onBackdropClick: ModalBackdropProperties["onBackdropClick"],
    onClose: ModalBackdropProperties["onClose"],
  ): void {
    if (event.target !== event.currentTarget) {
      return;
    }
    if (onBackdropClick) {
      onBackdropClick(event);
      return;
    }
    onClose?.();
  },
  ModalPanel = function ModalPanel(
    properties: ModalBackdropProperties,
  ): JSX.Element {
    const Panel = properties.panelAs ?? "div";
    return (
      <Panel
        aria-describedby={properties.ariaDescribedBy}
        aria-label={properties.ariaLabel}
        aria-labelledby={properties.ariaLabelledBy}
        aria-modal={resolveAriaModal(properties.ariaModal ?? true)}
        className={properties.panelClassName}
        ref={createModalPanelReferenceSetter(properties.panelRef)}
        role="dialog"
        tabIndex={properties.panelTabIndex ?? -1}
      >
        {properties.children}
      </Panel>
    );
  },
  ModalBackdrop = function ModalBackdrop(
    properties: ModalBackdropProperties,
  ): JSX.Element {
    return (
      <div
        className={properties.backdropClassName}
        onClick={(event: LockedReactMouseEvent<LockedHTMLDivElement>): void => {
          handleModalBackdropClick(
            event,
            properties.onBackdropClick,
            properties.onClose,
          );
        }}
        role="presentation"
      >
        <ModalPanel {...properties} />
      </div>
    );
  };

export default ModalBackdrop;
