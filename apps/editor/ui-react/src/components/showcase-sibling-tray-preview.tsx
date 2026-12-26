"use no memo";

import type { ComponentProps, JSX } from "react";
import ImagePopover from "./image-popover";
import type ShowcaseSiblingTrayTypes from "./showcase-sibling-tray-types";
import showcaseTrayNoteCardModule from "./showcase-tray-note-card";

type SiblingTrayModel = ShowcaseSiblingTrayTypes["SiblingTrayModel"];
type SiblingPreviewItem = ShowcaseSiblingTrayTypes["SiblingPreviewItem"];
type ImagePopoverProperties = ComponentProps<typeof ImagePopover>;
type PreviewIdentityKeys =
  | "alt"
  | "availableSides"
  | "canGoNext"
  | "canGoPrevious"
  | "collectionName"
  | "counterPosition"
  | "counterTotal";
type PreviewMediaKeys =
  | "noteKey"
  | "noteLabel"
  | "placeholderText"
  | "side"
  | "src"
  | "thumb";
type PreviewActionKeys =
  | "onClose"
  | "onJump"
  | "onNext"
  | "onPrevious"
  | "onSelectSide";

interface SiblingPreviewPopoverProperties {
  readonly model: SiblingTrayModel;
}

const { collectionName } = showcaseTrayNoteCardModule,
  previewAvailableSides = function previewAvailableSides(
    model: SiblingTrayModel,
    item: SiblingPreviewItem,
  ): readonly string[] {
    return model.resources.previewItems
      .filter((candidate) => candidate.nodeId === item.nodeId)
      .map((candidate) => candidate.kind);
  },
  previewCollectionName = function previewCollectionName(
    model: SiblingTrayModel,
    item: SiblingPreviewItem,
  ): string {
    return collectionName(
      model.properties.collections,
      item.note.collection_id,
    );
  },
  previewIdentityProperties = function previewIdentityProperties(
    model: SiblingTrayModel,
    item: SiblingPreviewItem,
  ): Pick<ImagePopoverProperties, PreviewIdentityKeys> {
    return {
      alt: item.alt,
      availableSides: previewAvailableSides(model, item),
      canGoNext: model.resources.previewItems.length > 1,
      canGoPrevious: model.resources.previewItems.length > 1,
      collectionName: previewCollectionName(model, item),
      counterPosition: (model.preview.previewIndex ?? 0) + 1,
      counterTotal: model.resources.previewItems.length,
    };
  },
  previewMediaProperties = function previewMediaProperties(
    item: SiblingPreviewItem,
  ): Pick<ImagePopoverProperties, PreviewMediaKeys> {
    return {
      noteKey: item.noteId,
      noteLabel: item.noteLabel,
      placeholderText: "",
      side: item.kind,
      src: item.src,
      thumb: item.thumb,
    };
  },
  createPreviewStepHandler = function createPreviewStepHandler(
    model: SiblingTrayModel,
    offset: number,
  ): () => void {
    return (): void => {
      model.preview.stepPreview(offset);
    };
  },
  previewActionProperties = function previewActionProperties(
    model: SiblingTrayModel,
  ): Pick<ImagePopoverProperties, PreviewActionKeys> {
    return {
      onClose: model.preview.closePreview,
      onJump: model.preview.jumpPreview,
      onNext: createPreviewStepHandler(model, 1),
      onPrevious: createPreviewStepHandler(model, -1),
      onSelectSide: model.preview.selectPreviewSide,
    };
  },
  SiblingPreviewPopover = function SiblingPreviewPopover({
    model,
  }: SiblingPreviewPopoverProperties): JSX.Element | undefined {
    const item = model.preview.previewItem;
    if (!item) {
      return undefined;
    }
    return (
      <ImagePopover
        {...previewIdentityProperties(model, item)}
        {...previewMediaProperties(item)}
        {...previewActionProperties(model)}
      />
    );
  };

export default SiblingPreviewPopover;
