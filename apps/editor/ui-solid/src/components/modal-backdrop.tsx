/* oxlint-disable eslint/max-lines-per-function -- Component markup and controller setup keep the DOM contract and handlers together. */
import { type JSX, dynamic } from "@solidjs/web";

// The shared modal shell: a dismissible scrim holding one dialog panel. A
// Click only dismisses when it lands on the scrim itself, so panel content
// Never needs its own stopPropagation wrapper. Escape, focus entry, focus
// Traps and roving keys stay with each dialog: their semantics differ.
interface ModalBackdropProperties {
  readonly ariaDescribedBy?: string;
  readonly ariaLabel?: string;
  readonly ariaLabelledBy?: string;
  readonly ariaModal?: boolean;
  readonly backdropClassName: string;
  readonly children?: ReadonlyContent;
  readonly onBackdropClick?: (event: LockedDOMMouseEvent) => void;
  readonly onClose?: () => void;
  readonly panelAs?: "div" | "section";
  readonly panelClassName: string;
  readonly panelRef?: (element: LockedHTMLElement | null) => void;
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
  handleModalBackdropClick = function handleModalBackdropClick(
    event: LockedDOMMouseEvent,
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
  ModalBackdrop = function ModalBackdrop(
    properties: ModalBackdropProperties,
  ): JSX.Element {
    const isModal = (): boolean => properties.ariaModal ?? true,
      tabIndex = (): number => properties.panelTabIndex ?? -1,
      PanelTag = dynamic(() => properties.panelAs ?? "div", { static: false });
    return (
      <div
        class={properties.backdropClassName}
        onClick={(event: LockedDOMMouseEvent): void => {
          handleModalBackdropClick(
            event,
            properties.onBackdropClick,
            properties.onClose,
          );
        }}
        role="presentation"
      >
        <PanelTag
          aria-describedby={properties.ariaDescribedBy}
          aria-label={properties.ariaLabel}
          aria-labelledby={properties.ariaLabelledBy}
          aria-modal={resolveAriaModal(isModal())}
          class={properties.panelClassName}
          ref={(element: LockedHTMLElement | null): void => {
            properties.panelRef?.(element);
          }}
          role="dialog"
          tabindex={tabIndex()}
        >
          {properties.children}
        </PanelTag>
      </div>
    );
  };

export default ModalBackdrop;
