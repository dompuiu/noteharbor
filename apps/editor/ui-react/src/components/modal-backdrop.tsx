import type {
  ElementType,
  MouseEvent as ReactMouseEvent,
  ReactNode,
  Ref,
} from "react";

// The shared modal shell: a dismissible scrim holding one dialog panel. A
// Click only dismisses when it lands on the scrim itself, so panel content
// Never needs its own stopPropagation wrapper. Escape, focus entry, focus
// Traps and roving keys stay with each dialog: their semantics differ (the
// Image popover unwinds zoom first, the sibling tray owns arrow keys, the
// Shortcuts overlay also closes on "?").
interface ModalBackdropProperties {
  ariaDescribedBy?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaModal?: boolean;
  backdropClassName: string;
  children?: ReactNode;
  onBackdropClick?: (event: ReactMouseEvent<HTMLDivElement>) => void;
  onClose?: () => void;
  panelAs?: ElementType;
  panelClassName: string;
  panelRef?: Ref<HTMLElement>;
  panelTabIndex?: number;
}

const ModalBackdrop = function ModalBackdrop({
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
}: ModalBackdropProperties) {
  const handleBackdropClick = function handleBackdropClick(
    event: ReactMouseEvent<HTMLDivElement>,
  ) {
    if (event.target !== event.currentTarget) {
      return;
    }

    if (onBackdropClick) {
      onBackdropClick(event);
      return;
    }

    onClose?.();
  };

  let resolvedAriaModal;
  if (ariaModal) {
    resolvedAriaModal = "true";
  } else {
    resolvedAriaModal = undefined;
  }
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
        aria-modal={resolvedAriaModal}
        className={panelClassName}
        ref={panelRef}
        role="dialog"
        tabIndex={panelTabIndex}
      >
        {children}
      </Panel>
    </div>
  );
};

export default ModalBackdrop;
