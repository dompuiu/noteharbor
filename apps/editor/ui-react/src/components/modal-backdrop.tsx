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
  ModalBackdrop = function ModalBackdrop({
    ariaDescribedBy,
    ariaLabel,
    ariaLabelledBy,
    ariaModal = true,
    backdropClassName,
    children,
    onBackdropClick,
    onClose,
    panelAs: Panel = "div",
    panelClassName,
    panelRef,
    panelTabIndex = -1,
  }: ModalBackdropProperties): JSX.Element {
    const handleBackdropClick = function handleBackdropClick(
      event: LockedReactMouseEvent<LockedHTMLDivElement>,
    ): void {
      if (event.target !== event.currentTarget) {
        return;
      }

      if (onBackdropClick) {
        onBackdropClick(event);
        return;
      }

      onClose?.();
    };

    return (
      <div
        className={backdropClassName}
        onClick={handleBackdropClick}
        role="presentation"
      >
        <Panel
          aria-describedby={ariaDescribedBy}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-modal={resolveAriaModal(ariaModal)}
          className={panelClassName}
          ref={(element: LockedHTMLElement | null): void => {
            const reference = panelRef;
            if (typeof reference === "function") {
              reference(element);
            } else if (reference !== undefined && reference !== null) {
              Reflect.set(reference, "current", element);
            }
          }}
          role="dialog"
          tabIndex={panelTabIndex}
        >
          {children}
        </Panel>
      </div>
    );
  };

export default ModalBackdrop;
