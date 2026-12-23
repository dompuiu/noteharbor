import CloseIcon from "./close-icon";
import type { JSX } from "react";
import ModalBackdrop from "./modal-backdrop";

interface ShowcasePickerCloseButtonProperties {
  readonly onClose: () => void;
}

interface ShowcasePickerFrameProperties {
  readonly ariaLabel: string;
  readonly children: LockedReactNode;
  readonly embedded: boolean;
  readonly onClose: () => void;
  readonly panelRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly subtitle: string;
  readonly title: string;
}

const ShowcasePickerCloseButton = function ShowcasePickerCloseButton({
    onClose,
  }: ShowcasePickerCloseButtonProperties): JSX.Element {
    return (
      <button
        aria-label="Close note picker"
        className="showcase-add-close showcase-add-close--icon"
        onClick={onClose}
        title="Close"
        type="button"
      >
        <CloseIcon />
      </button>
    );
  },
  ShowcasePickerFrame = function ShowcasePickerFrame({
    ariaLabel,
    children,
    embedded,
    onClose,
    panelRef,
    subtitle,
    title,
  }: ShowcasePickerFrameProperties): JSX.Element {
    if (embedded) {
      return (
        <section
          aria-label="Add notes"
          className="showcase-picker showcase-picker--embedded"
        >
          {children}
        </section>
      );
    }
    return (
      <ModalBackdrop
        ariaLabel={ariaLabel}
        backdropClassName="showcase-manager-backdrop"
        onClose={onClose}
        panelClassName="showcase-manager showcase-add-dialog showcase-picker-dialog"
        panelRef={panelRef}
      >
        <div className="showcase-manager-head">
          <h2 className="showcase-manager-title">{title}</h2>
          <p className="showcase-manager-subtitle">{subtitle}</p>
          <ShowcasePickerCloseButton onClose={onClose} />
        </div>
        <div className="showcase-picker-body">{children}</div>
      </ModalBackdrop>
    );
  };

export default ShowcasePickerFrame;
