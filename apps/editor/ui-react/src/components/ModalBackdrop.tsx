import type { ElementType, ReactNode, Ref } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";

// The shared modal shell: a dismissible scrim holding one dialog panel. A
// click only dismisses when it lands on the scrim itself, so panel content
// never needs its own stopPropagation wrapper. Escape, focus entry, focus
// traps and roving keys stay with each dialog: their semantics differ (the
// image popover unwinds zoom first, the sibling tray owns arrow keys, the
// shortcuts overlay also closes on "?").
export interface ModalBackdropProps {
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

function ModalBackdrop({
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
}: ModalBackdropProps) {
  function handleBackdropClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) {
      return;
    }

    if (onBackdropClick) {
      onBackdropClick(event);
      return;
    }

    onClose?.();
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
        aria-modal={ariaModal ? "true" : undefined}
        className={panelClassName}
        ref={panelRef}
        role="dialog"
        tabIndex={panelTabIndex}
      >
        {children}
      </Panel>
    </div>
  );
}

export { ModalBackdrop };
