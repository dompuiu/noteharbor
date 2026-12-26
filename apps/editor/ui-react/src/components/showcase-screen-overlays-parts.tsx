"use no memo";

import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import ImagePopover from "./image-popover";
import KeyboardShortcutsHelp from "./keyboard-shortcuts-help";
import NoteEditForm from "./note-edit-form";
import type ShowcaseScreenOverlaysTypes from "./showcase-screen-overlays-types";
import ShowcaseSiblingTray from "./showcase-sibling-tray";
import Slideshow from "./slideshow";

type ShowcaseScreenOverlaysProperties =
  ShowcaseScreenOverlaysTypes["ShowcaseScreenOverlaysProperties"];
type PreviewItem = NonNullable<
  ShowcaseScreenOverlaysProperties["activePreviewItem"]
>;
type SlideshowProperties = ComponentProps<typeof Slideshow>;
type NoteEditFormProperties = ComponentProps<typeof NoteEditForm>;
type SiblingTrayProperties = ComponentProps<typeof ShowcaseSiblingTray>;
type ImagePopoverProperties = ComponentProps<typeof ImagePopover>;

interface OverlaySlotProperties {
  readonly properties: ShowcaseScreenOverlaysProperties;
}

interface NoteEditOverlayProperties {
  readonly children: LockedReactNode;
  readonly overlayRef: LockedReferenceObject<LockedHTMLElement | null>;
}

type PreviewIdentityKeys =
  | "alt"
  | "availableSides"
  | "canGoNext"
  | "canGoPrevious"
  | "collectionName"
  | "counterPosition"
  | "counterTotal";
type PreviewActionKeys =
  | "onClose"
  | "onJump"
  | "onNext"
  | "onPreviewEnd"
  | "onPreviewStart"
  | "onPrevious"
  | "onSelectSide";

const createSlideshowJump = function createSlideshowJump(
    properties: ShowcaseScreenOverlaysProperties,
  ): (position: number) => void {
    return (position): void => {
      properties.onSetPresentIndex(position - 1);
    };
  },
  slideshowProperties = function slideshowProperties(
    properties: ShowcaseScreenOverlaysProperties,
    presentIndex: number,
  ): SlideshowProperties {
    return {
      collectionName: properties.showcaseName,
      collectionNames: properties.collectionNames,
      currentIndex: presentIndex,
      notes: properties.presentationNotes.map((item) => item.note),
      onChangeIndex: properties.onSetPresentIndex,
      onClose: properties.onClosePresentation,
      onJump: createSlideshowJump(properties),
      readOnly: true,
    };
  },
  SlideshowSlot = function SlideshowSlot({
    properties,
  }: OverlaySlotProperties): JSX.Element | undefined {
    const { presentIndex } = properties;
    if (
      presentIndex === undefined ||
      presentIndex < 0 ||
      presentIndex >= properties.presentationNotes.length
    ) {
      return undefined;
    }
    return <Slideshow {...slideshowProperties(properties, presentIndex)} />;
  },
  NoteEditOverlay = function NoteEditOverlay({
    children,
    overlayRef,
  }: NoteEditOverlayProperties): JSX.Element {
    return (
      <section
        className="edit-note-overlay"
        ref={(element: LockedHTMLElement | null): void => {
          Reflect.set(overlayRef, "current", element);
        }}
      >
        <div className="edit-note-overlay-frame">{children}</div>
      </section>
    );
  },
  createGuardExitHandler = function createGuardExitHandler(
    properties: ShowcaseScreenOverlaysProperties,
  ): () => void {
    return (): void => {
      properties.onGuardNoteEditorExit(properties.onCloseNoteEditor);
    };
  },
  noteEditFormProperties = function noteEditFormProperties(
    properties: ShowcaseScreenOverlaysProperties,
    note: NonNullable<ShowcaseScreenOverlaysProperties["editingNote"]>,
  ): NoteEditFormProperties {
    return {
      cancelLabel: "Close",
      noteId: note.id,
      onCancel: createGuardExitHandler(properties),
      onDirtyChange: properties.onNoteDirtyChange,
      onSaveSuccess: properties.onNoteSaved,
      overlay: true,
      selectedCollectionId: note.collectionId,
      shortcutsDisabled: properties.confirmOpen,
      showCounter: false,
    };
  },
  NoteEditorSlot = function NoteEditorSlot({
    properties,
  }: OverlaySlotProperties): JSX.Element | undefined {
    const { editingNote } = properties;
    if (!editingNote) {
      return undefined;
    }
    return (
      <NoteEditOverlay overlayRef={properties.noteEditorOverlayRef}>
        <NoteEditForm {...noteEditFormProperties(properties, editingNote)} />
      </NoteEditOverlay>
    );
  },
  createShortcutsClose = function createShortcutsClose(
    properties: ShowcaseScreenOverlaysProperties,
  ): () => void {
    return (): void => {
      properties.onShowShortcutsHelp(false);
    };
  },
  ShortcutsHelpSlot = function ShortcutsHelpSlot({
    properties,
  }: OverlaySlotProperties): JSX.Element | undefined {
    if (!properties.showShortcutsHelp) {
      return undefined;
    }
    return <KeyboardShortcutsHelp onClose={createShortcutsClose(properties)} />;
  },
  siblingTrayProperties = function siblingTrayProperties(
    properties: ShowcaseScreenOverlaysProperties,
    node: DomainTypes.ShowcaseNode,
  ): SiblingTrayProperties {
    return {
      collections: properties.collections ?? [],
      inShowcaseNoteIds: properties.showcaseNoteIds,
      node,
      onBrowseAll: properties.onBrowseAllSiblings,
      onClose: properties.onCloseSiblingTray,
      onOpenCurrentImage: properties.onOpenCurrentImage,
      onReplace: properties.onReplaceSibling,
      previewOpen: properties.previewOpen,
    };
  },
  SiblingTraySlot = function SiblingTraySlot({
    properties,
  }: OverlaySlotProperties): JSX.Element | undefined {
    const node = properties.siblingTrayNode;
    if (node?.node_type !== "note" || !node.note) {
      return undefined;
    }
    return <ShowcaseSiblingTray {...siblingTrayProperties(properties, node)} />;
  },
  previewAvailableSides = function previewAvailableSides(
    properties: ShowcaseScreenOverlaysProperties,
    item: PreviewItem,
  ): readonly string[] {
    return properties.previewItems
      .filter((candidate) => candidate.nodeId === item.nodeId)
      .map((candidate) => candidate.kind);
  },
  previewCollectionName = function previewCollectionName(
    properties: ShowcaseScreenOverlaysProperties,
    item: PreviewItem,
  ): string {
    return (
      (item.note.collection_name ?? "").trim() ||
      properties.collectionNames[item.note.collection_id] ||
      ""
    );
  },
  previewCardIdentityProperties = function previewCardIdentityProperties(
    properties: ShowcaseScreenOverlaysProperties,
    item: PreviewItem,
  ): Pick<ImagePopoverProperties, PreviewIdentityKeys> {
    return {
      alt: item.alt,
      availableSides: previewAvailableSides(properties, item),
      canGoNext: properties.previewItems.length > 1,
      canGoPrevious: properties.previewItems.length > 1,
      collectionName: previewCollectionName(properties, item),
      counterPosition: properties.previewIndex + 1,
      counterTotal: properties.previewItems.length,
    };
  },
  previewCardMediaProperties = function previewCardMediaProperties(
    item: PreviewItem,
  ): Pick<
    ImagePopoverProperties,
    "noteKey" | "noteLabel" | "placeholderText" | "side" | "src" | "thumb"
  > {
    return {
      noteKey: item.noteId,
      noteLabel: item.noteLabel,
      placeholderText: "No image exists for this note yet.",
      side: item.kind,
      src: item.src,
      thumb: item.thumb,
    };
  },
  createPreviewJumpHandler = function createPreviewJumpHandler(
    properties: ShowcaseScreenOverlaysProperties,
  ): (position: number) => void {
    return (position): void => {
      properties.onJumpPreview(position);
    };
  },
  createPreviewMoveHandler = function createPreviewMoveHandler(
    properties: ShowcaseScreenOverlaysProperties,
    offset: number,
  ): () => void {
    return (): void => {
      properties.onMovePreview(offset);
    };
  },
  previewCardActionProperties = function previewCardActionProperties(
    properties: ShowcaseScreenOverlaysProperties,
  ): Pick<ImagePopoverProperties, PreviewActionKeys> {
    return {
      onClose: properties.onClosePreview,
      onJump: createPreviewJumpHandler(properties),
      onNext: createPreviewMoveHandler(properties, 1),
      onPreviewEnd: properties.onPreviewEnd,
      onPreviewStart: properties.onPreviewStart,
      onPrevious: createPreviewMoveHandler(properties, -1),
      onSelectSide: properties.onSelectPreviewSide,
    };
  },
  PreviewImageSlot = function PreviewImageSlot({
    properties,
  }: OverlaySlotProperties): JSX.Element | undefined {
    const item = properties.activePreviewItem;
    if (!properties.previewOpen || !item) {
      return undefined;
    }
    return (
      <ImagePopover
        {...previewCardIdentityProperties(properties, item)}
        {...previewCardMediaProperties(item)}
        {...previewCardActionProperties(properties)}
      />
    );
  },
  showcaseScreenOverlaysPartsModule = {
    NoteEditorSlot,
    PreviewImageSlot,
    ShortcutsHelpSlot,
    SiblingTraySlot,
    SlideshowSlot,
  };

export default showcaseScreenOverlaysPartsModule;
