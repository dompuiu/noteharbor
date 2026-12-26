"use no memo";

import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import ModalBackdrop from "./modal-backdrop";
import type { NoteImage } from "./showcase-tray-note-card";
import ShowcaseSiblingTrayBody from "./showcase-sibling-tray-body";
import type ShowcaseSiblingTrayTypes from "./showcase-sibling-tray-types";
import SiblingPreviewPopover from "./showcase-sibling-tray-preview";
import showcaseSiblingTrayChromeModule from "./showcase-sibling-tray-chrome";
import showcaseSiblingTrayStateModule from "./showcase-sibling-tray-state";

type SiblingTrayModel = ShowcaseSiblingTrayTypes["SiblingTrayModel"];
type SiblingTrayView = ShowcaseSiblingTrayTypes["SiblingTrayView"];
type ModalFrameProperties = Omit<
  ComponentProps<typeof ModalBackdrop>,
  "children"
>;
type BodyProperties = ComponentProps<typeof ShowcaseSiblingTrayBody>;
type HeaderProperties = ComponentProps<
  typeof showcaseSiblingTrayChromeModule.ShowcaseTrayHeader
>;
type BodyDataKeys =
  | "collections"
  | "error"
  | "inShowcase"
  | "loading"
  | "note"
  | "selectedId"
  | "siblings";
type BodyActionKeys =
  | "onOpenCurrentImage"
  | "onOpenSiblingPhoto"
  | "onRetry"
  | "onSelect";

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

type OpenSiblingPhotoHandler = (
  sibling: DomainTypes.Note,
  trigger: LockedHTMLElement | undefined,
  image: NoteImage | undefined,
) => void;

const { ShowcaseTrayActions, ShowcaseTrayHeader } =
    showcaseSiblingTrayChromeModule,
  { siblingTrayView } = showcaseSiblingTrayStateModule,
  browseAllHandler = function browseAllHandler(
    model: SiblingTrayModel,
  ): () => void {
    return (): void => {
      model.properties.onBrowseAll?.(model.properties.node);
    };
  },
  createCurrentImageHandler = function createCurrentImageHandler(
    model: SiblingTrayModel,
  ): () => void {
    return (): void => {
      model.properties.onOpenCurrentImage?.(model.properties.node);
    };
  },
  createOpenSiblingPhoto = function createOpenSiblingPhoto(
    model: SiblingTrayModel,
  ): OpenSiblingPhotoHandler {
    return (sibling, trigger, image): void => {
      let value: "back" | "front" = "front";
      if (image?.type === "back") {
        value = "back";
      }
      model.preview.openPreview(sibling, value, trigger);
    };
  },
  commitSiblingReplace = async function commitSiblingReplace(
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
  createConfirmReplaceHandler = function createConfirmReplaceHandler(
    model: SiblingTrayModel,
    selected: DomainTypes.Note | undefined,
  ): () => void {
    return (): void => {
      void commitSiblingReplace(model, selected);
    };
  },
  modalProperties = function modalProperties(
    model: SiblingTrayModel,
  ): ModalFrameProperties {
    return {
      ariaLabelledBy: model.interaction.titleId,
      backdropClassName: "showcase-tray-backdrop",
      onClose: model.properties.onClose,
      panelAs: "section",
      panelClassName: "showcase-tray",
      panelRef: model.interaction.panelReference,
    };
  },
  headerProperties = function headerProperties(
    model: SiblingTrayModel,
    note: DomainTypes.Note,
    view: SiblingTrayView,
  ): HeaderProperties {
    return {
      note,
      onClose: model.properties.onClose,
      subtitle: view.subtitle,
      titleId: model.interaction.titleId,
    };
  },
  trayBodyDataProperties = function trayBodyDataProperties(
    model: SiblingTrayModel,
    note: DomainTypes.Note,
    view: SiblingTrayView,
  ): Pick<BodyProperties, BodyDataKeys> {
    return {
      collections: model.properties.collections,
      error: model.resources.siblings.error,
      inShowcase: view.inShowcase,
      loading: model.resources.siblings.loading,
      note,
      selectedId: model.interaction.selectedId,
      siblings: model.resources.siblings.data,
    };
  },
  trayBodyActionProperties = function trayBodyActionProperties(
    model: SiblingTrayModel,
  ): Pick<BodyProperties, BodyActionKeys> {
    return {
      onOpenCurrentImage: createCurrentImageHandler(model),
      onOpenSiblingPhoto: createOpenSiblingPhoto(model),
      onRetry: model.resources.siblings.reload,
      onSelect: model.interaction.selectSibling,
    };
  },
  SiblingTrayBodySlot = function SiblingTrayBodySlot({
    model,
    note,
    view,
  }: SiblingTrayBodySlotProperties): JSX.Element {
    return (
      <ShowcaseSiblingTrayBody
        {...trayBodyDataProperties(model, note, view)}
        {...trayBodyActionProperties(model)}
      />
    );
  },
  TrayBrowseButton = function TrayBrowseButton({
    model,
  }: TrayBrowseButtonProperties): JSX.Element {
    return (
      <button
        className="showcase-tray-browse"
        onClick={browseAllHandler(model)}
        type="button"
      >
        Browse all notes…
      </button>
    );
  },
  SiblingTrayFooter = function SiblingTrayFooter({
    model,
    view,
  }: SiblingTrayFooterProperties): JSX.Element {
    return (
      <footer className="showcase-tray-foot">
        <TrayBrowseButton model={model} />
        <ShowcaseTrayActions
          onClose={model.properties.onClose}
          onConfirm={createConfirmReplaceHandler(model, view.selected)}
          replaceButtonRef={model.interaction.replaceButtonReference}
          replacing={model.interaction.replacing}
          selected={view.selected}
        />
      </footer>
    );
  },
  SiblingTraySurfaceContent = function SiblingTraySurfaceContent({
    model,
    note,
  }: SiblingTraySurfaceContentProperties): JSX.Element {
    const view = siblingTrayView(model);
    return (
      <ModalBackdrop {...modalProperties(model)}>
        <ShowcaseTrayHeader {...headerProperties(model, note, view)} />
        <SiblingTrayBodySlot model={model} note={note} view={view} />
        <SiblingTrayFooter model={model} view={view} />
        <SiblingPreviewPopover model={model} />
      </ModalBackdrop>
    );
  },
  SiblingTraySurface = function SiblingTraySurface({
    model,
  }: SiblingTraySurfaceProperties): JSX.Element | undefined {
    const { note } = model;
    if (!note) {
      return undefined;
    }
    return <SiblingTraySurfaceContent model={model} note={note} />;
  };

export default SiblingTraySurface;
