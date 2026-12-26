"use no memo";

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

interface PickerHeadProperties {
  readonly properties: ShowcasePickerFrameProperties;
}

interface EmbeddedPickerFrameProperties {
  readonly children: LockedReactNode;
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
  PickerHead = function PickerHead({
    properties,
  }: PickerHeadProperties): JSX.Element {
    return (
      <div className="showcase-manager-head">
        <h2 className="showcase-manager-title">{properties.title}</h2>
        <p className="showcase-manager-subtitle">{properties.subtitle}</p>
        <ShowcasePickerCloseButton onClose={properties.onClose} />
      </div>
    );
  },
  EmbeddedPickerFrame = function EmbeddedPickerFrame({
    children,
  }: EmbeddedPickerFrameProperties): JSX.Element {
    return (
      <section
        aria-label="Add notes"
        className="showcase-picker showcase-picker--embedded"
      >
        {children}
      </section>
    );
  },
  PickerModal = function PickerModal(
    properties: ShowcasePickerFrameProperties,
  ): JSX.Element {
    return (
      <ModalBackdrop
        ariaLabel={properties.ariaLabel}
        backdropClassName="showcase-manager-backdrop"
        onClose={properties.onClose}
        panelClassName="showcase-manager showcase-add-dialog showcase-picker-dialog"
        panelRef={properties.panelRef}
      >
        <PickerHead properties={properties} />
        <div className="showcase-picker-body">{properties.children}</div>
      </ModalBackdrop>
    );
  },
  ShowcasePickerFrame = function ShowcasePickerFrame(
    properties: ShowcasePickerFrameProperties,
  ): JSX.Element {
    if (properties.embedded) {
      return <EmbeddedPickerFrame>{properties.children}</EmbeddedPickerFrame>;
    }
    return <PickerModal {...properties} />;
  };

export default ShowcasePickerFrame;
