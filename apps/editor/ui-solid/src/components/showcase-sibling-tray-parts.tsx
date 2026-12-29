/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style -- Sibling tray surface composes the modal frame, header, body, footer and preview popover. */
import { Show, createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import ModalBackdrop from "./modal-backdrop";
import ShowcaseSiblingTrayBody from "./showcase-sibling-tray-body";
import type ShowcaseSiblingTrayTypes from "./showcase-sibling-tray-types";
import SiblingPreviewPopover from "./showcase-sibling-tray-preview";
import showcaseSiblingTrayChromeModule from "./showcase-sibling-tray-chrome";
import showcaseSiblingTrayStateModule from "./showcase-sibling-tray-state";

type SiblingTrayModel = ShowcaseSiblingTrayTypes["SiblingTrayModel"];
type SiblingTrayView = ShowcaseSiblingTrayTypes["SiblingTrayView"];

interface SiblingTraySurfaceProperties {
  readonly model: SiblingTrayModel;
}

interface SiblingTraySurfaceContentProperties {
  readonly model: SiblingTrayModel;
  readonly note: DomainTypes.Note;
}

interface SiblingTrayBodySlotProperties {
  readonly model: SiblingTrayModel;
  readonly note: DomainTypes.Note;
  readonly view: SiblingTrayView;
}

interface SiblingTrayFooterProperties {
  readonly model: SiblingTrayModel;
  readonly view: SiblingTrayView;
}

interface TrayBrowseButtonProperties {
  readonly model: SiblingTrayModel;
}

const { ShowcaseTrayActions, ShowcaseTrayHeader } =
    showcaseSiblingTrayChromeModule,
  { siblingTrayView: siblingTrayViewSolid } = showcaseSiblingTrayStateModule,
  commitSiblingReplaceSolid = async function commitSiblingReplaceSolid(
    model: SiblingTrayModel,
    selected: DomainTypes.Note | undefined,
  ): Promise<void> {
    if (!selected || model.interaction.replacing) {
      return;
    }
    model.interaction.setReplacing(true);
    const replace = model.properties.onReplace ?? ((): void => undefined);
    try {
      await replace(selected);
    } finally {
      model.interaction.setReplacing(false);
    }
  },
  SiblingTrayBodySlot = function SiblingTrayBodySlot(
    properties: SiblingTrayBodySlotProperties,
  ): JSX.Element {
    return (
      <ShowcaseSiblingTrayBody
        collections={properties.model.properties.collections}
        error={properties.model.resources.siblings.error}
        inShowcase={properties.view.inShowcase}
        loading={properties.model.resources.siblings.loading}
        note={properties.note}
        onOpenCurrentImage={(): void => {
          properties.model.properties.onOpenCurrentImage?.(
            properties.model.properties.node,
          );
        }}
        onOpenSiblingPhoto={(sibling, trigger, image): void => {
          let value: "back" | "front" = "front";
          if (image?.type === "back") {
            value = "back";
          }
          properties.model.preview.openPreview(sibling, value, trigger);
        }}
        onRetry={properties.model.resources.siblings.reload}
        onSelect={properties.model.interaction.selectSibling}
        selectedId={properties.model.interaction.selectedId}
        siblings={properties.model.resources.siblings.data}
      />
    );
  },
  TrayBrowseButton = function TrayBrowseButton(
    properties: TrayBrowseButtonProperties,
  ): JSX.Element {
    return (
      <button
        class="showcase-tray-browse"
        onClick={(): void => {
          properties.model.properties.onBrowseAll?.(
            properties.model.properties.node,
          );
        }}
        type="button"
      >
        Browse all notes…
      </button>
    );
  },
  SiblingTrayFooter = function SiblingTrayFooter(
    properties: SiblingTrayFooterProperties,
  ): JSX.Element {
    return (
      <footer class="showcase-tray-foot">
        <TrayBrowseButton model={properties.model} />
        <ShowcaseTrayActions
          onClose={properties.model.properties.onClose}
          onConfirm={(): void => {
            void commitSiblingReplaceSolid(
              properties.model,
              properties.view.selected,
            );
          }}
          replaceButtonRef={properties.model.interaction.replaceButtonReference}
          replacing={properties.model.interaction.replacing}
          selected={properties.view.selected}
        />
      </footer>
    );
  },
  SiblingTraySurfaceContent = function SiblingTraySurfaceContent(
    properties: SiblingTraySurfaceContentProperties,
  ): JSX.Element {
    const view = createMemo((): SiblingTrayView =>
      siblingTrayViewSolid(properties.model),
    );
    return (
      <ModalBackdrop
        ariaLabelledBy={properties.model.interaction.titleId}
        backdropClassName="showcase-tray-backdrop"
        onClose={properties.model.properties.onClose}
        panelAs="section"
        panelClassName="showcase-tray"
        panelRef={(element: LockedHTMLElement | null): void => {
          properties.model.interaction.panelReference.current = element;
        }}
      >
        <ShowcaseTrayHeader
          note={properties.note}
          onClose={properties.model.properties.onClose}
          subtitle={view().subtitle}
          titleId={properties.model.interaction.titleId}
        />
        <SiblingTrayBodySlot
          model={properties.model}
          note={properties.note}
          view={view()}
        />
        <SiblingTrayFooter model={properties.model} view={view()} />
        <SiblingPreviewPopover model={properties.model} />
      </ModalBackdrop>
    );
  },
  SiblingTraySurface = function SiblingTraySurface(
    properties: SiblingTraySurfaceProperties,
  ): JSX.Element {
    return (
      <Show when={properties.model.note}>
        {(note) => (
          <SiblingTraySurfaceContent model={properties.model} note={note()} />
        )}
      </Show>
    );
  };

export default SiblingTraySurface;
