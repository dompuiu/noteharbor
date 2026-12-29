/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- Picker frame switches between the embedded section and the standalone modal shell. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import CloseIcon from "./close-icon";
import ModalBackdrop from "./modal-backdrop";

interface ShowcasePickerCloseButtonProperties {
  readonly onClose: () => void;
}

interface ShowcasePickerFrameProperties {
  readonly ariaLabel: string;
  readonly children: ReadonlyContent;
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
  readonly children: ReadonlyContent;
}

const ShowcasePickerCloseButton = function ShowcasePickerCloseButton(
    properties: ShowcasePickerCloseButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-label="Close note picker"
        class="showcase-add-close showcase-add-close--icon"
        onClick={(): void => {
          properties.onClose();
        }}
        title="Close"
        type="button"
      >
        <CloseIcon />
      </button>
    );
  },
  PickerHead = function PickerHead(
    properties: PickerHeadProperties,
  ): JSX.Element {
    return (
      <div class="showcase-manager-head">
        <h2 class="showcase-manager-title">{properties.properties.title}</h2>
        <p class="showcase-manager-subtitle">
          {properties.properties.subtitle}
        </p>
        <ShowcasePickerCloseButton onClose={properties.properties.onClose} />
      </div>
    );
  },
  EmbeddedPickerFrame = function EmbeddedPickerFrame(
    properties: EmbeddedPickerFrameProperties,
  ): JSX.Element {
    return (
      <section
        aria-label="Add notes"
        class="showcase-picker showcase-picker--embedded"
      >
        {properties.children}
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
        panelRef={(element: LockedHTMLElement | null): void => {
          properties.panelRef.current = element;
        }}
      >
        <PickerHead properties={properties} />
        <div class="showcase-picker-body">{properties.children}</div>
      </ModalBackdrop>
    );
  },
  ShowcasePickerFrame = function ShowcasePickerFrame(
    properties: ShowcasePickerFrameProperties,
  ): JSX.Element {
    return (
      <Show
        when={properties.embedded}
        fallback={
          <PickerModal
            ariaLabel={properties.ariaLabel}
            embedded={properties.embedded}
            onClose={properties.onClose}
            panelRef={properties.panelRef}
            subtitle={properties.subtitle}
            title={properties.title}
          >
            {properties.children}
          </PickerModal>
        }
      >
        <EmbeddedPickerFrame>{properties.children}</EmbeddedPickerFrame>
      </Show>
    );
  };

export default ShowcasePickerFrame;
