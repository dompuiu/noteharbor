/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, eslint/no-ternary, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- The showcase-screen-overlays-parts module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { type ComponentProps, Show } from "solid-js";
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";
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
  readonly children: ReadonlyContent;
  /* jscpd:ignore-end */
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

const createSlideshowJumpSolid = function createSlideshowJumpSolid(
    propertiesSolid: ShowcaseScreenOverlaysProperties,
  ): (positionSolid: number) => void {
    return (positionSolid): void => {
      propertiesSolid.onSetPresentIndex(positionSolid - 1);
    };
  },
  slideshowPropertiesSolid = function slideshowPropertiesSolid(
    propertiesSolid: ShowcaseScreenOverlaysProperties,
    presentIndexSolid: number,
  ): SlideshowProperties {
    return {
      collectionName: propertiesSolid.showcaseName,
      collectionNames: propertiesSolid.collectionNames,
      currentIndex: presentIndexSolid,
      notes: propertiesSolid.presentationNotes.map(
        (itemSolid) => itemSolid.note,
      ),
      onChangeIndex: propertiesSolid.onSetPresentIndex,
      onClose: propertiesSolid.onClosePresentation,
      onJump: createSlideshowJumpSolid(propertiesSolid),
      readOnly: true,
    };
  },
  SlideshowSlot = function SlideshowSlot(
    propertiesSolid: OverlaySlotProperties,
  ): JSX.Element {
    const slideshowTargetSolid = function slideshowTargetSolid():
      | { readonly index: number }
      | undefined {
      const presentIndexSolid = propertiesSolid.properties.presentIndex;
      if (
        presentIndexSolid === undefined ||
        presentIndexSolid < 0 ||
        presentIndexSolid >= propertiesSolid.properties.presentationNotes.length
      ) {
        return undefined;
      }
      return { index: presentIndexSolid };
    };
    return (
      <Show when={slideshowTargetSolid()}>
        {(targetSolid) => {
          return (
            <Slideshow
              {...slideshowPropertiesSolid(
                propertiesSolid.properties,
                targetSolid().index,
              )}
            />
          );
        }}
      </Show>
    );
  },
  NoteEditOverlay = function NoteEditOverlay(
    propertiesSolid: NoteEditOverlayProperties,
  ): JSX.Element {
    return (
      <section
        class="edit-note-overlay"
        ref={(elementSolid: LockedHTMLElement | null): void => {
          Reflect.set(propertiesSolid.overlayRef, "current", elementSolid);
        }}
      >
        <div class="edit-note-overlay-frame">{propertiesSolid.children}</div>
      </section>
    );
  },
  createGuardExitHandlerSolid = function createGuardExitHandlerSolid(
    propertiesSolid: ShowcaseScreenOverlaysProperties,
  ): () => void {
    return (): void => {
      propertiesSolid.onGuardNoteEditorExit(propertiesSolid.onCloseNoteEditor);
    };
  },
  noteEditFormPropertiesSolid = function noteEditFormPropertiesSolid(
    propertiesSolid: ShowcaseScreenOverlaysProperties,
    noteSolid: NonNullable<ShowcaseScreenOverlaysProperties["editingNote"]>,
  ): NoteEditFormProperties {
    return {
      cancelLabel: "Close",
      noteId: noteSolid.id,
      onCancel: createGuardExitHandlerSolid(propertiesSolid),
      onDirtyChange: propertiesSolid.onNoteDirtyChange,
      onSaveSuccess: propertiesSolid.onNoteSaved,
      overlay: true,
      selectedCollectionId: noteSolid.collectionId,
      shortcutsDisabled: propertiesSolid.confirmOpen,
      showCounter: false,
    };
  },
  NoteEditorSlot = function NoteEditorSlot(
    propertiesSolid: OverlaySlotProperties,
  ): JSX.Element {
    return (
      <Show when={propertiesSolid.properties.editingNote}>
        {(editingNoteSolid) => {
          return (
            <NoteEditOverlay
              overlayRef={propertiesSolid.properties.noteEditorOverlayRef}
            >
              <NoteEditForm
                {...noteEditFormPropertiesSolid(
                  propertiesSolid.properties,
                  editingNoteSolid(),
                )}
              />
            </NoteEditOverlay>
          );
        }}
      </Show>
    );
  },
  createShortcutsCloseSolid = function createShortcutsCloseSolid(
    propertiesSolid: ShowcaseScreenOverlaysProperties,
  ): () => void {
    return (): void => {
      propertiesSolid.onShowShortcutsHelp(false);
    };
  },
  ShortcutsHelpSlot = function ShortcutsHelpSlot(
    propertiesSolid: OverlaySlotProperties,
  ): JSX.Element {
    return (
      <Show when={propertiesSolid.properties.showShortcutsHelp}>
        <KeyboardShortcutsHelp
          onClose={createShortcutsCloseSolid(propertiesSolid.properties)}
        />
      </Show>
    );
  },
  siblingTrayPropertiesSolid = function siblingTrayPropertiesSolid(
    propertiesSolid: ShowcaseScreenOverlaysProperties,
    nodeSolid: DomainTypes.ShowcaseNode,
  ): SiblingTrayProperties {
    return {
      collections: propertiesSolid.collections ?? [],
      inShowcaseNoteIds: propertiesSolid.showcaseNoteIds,
      node: nodeSolid,
      onBrowseAll: propertiesSolid.onBrowseAllSiblings,
      onClose: propertiesSolid.onCloseSiblingTray,
      onOpenCurrentImage: propertiesSolid.onOpenCurrentImage,
      onReplace: propertiesSolid.onReplaceSibling,
      previewOpen: propertiesSolid.previewOpen,
    };
  },
  SiblingTraySlot = function SiblingTraySlot(
    propertiesSolid: OverlaySlotProperties,
  ): JSX.Element {
    return (
      <Show when={propertiesSolid.properties.siblingTrayNode}>
        {(nodeSolid) => {
          return (
            <Show
              when={
                nodeSolid().node_type === "note" ? nodeSolid().note : undefined
              }
            >
              <ShowcaseSiblingTray
                {...siblingTrayPropertiesSolid(
                  propertiesSolid.properties,
                  nodeSolid(),
                )}
              />
            </Show>
          );
        }}
      </Show>
    );
  },
  previewAvailableSidesSolid = function previewAvailableSidesSolid(
    propertiesSolid: ShowcaseScreenOverlaysProperties,
    itemSolid: PreviewItem,
  ): readonly string[] {
    return propertiesSolid.previewItems
      .filter((candidateSolid) => candidateSolid.nodeId === itemSolid.nodeId)
      .map((candidateSolid) => candidateSolid.kind);
  },
  previewCollectionNameSolid = function previewCollectionNameSolid(
    propertiesSolid: ShowcaseScreenOverlaysProperties,
    itemSolid: PreviewItem,
  ): string {
    return (
      (itemSolid.note.collection_name ?? "").trim() ||
      propertiesSolid.collectionNames[itemSolid.note.collection_id] ||
      ""
    );
  },
  previewCardIdentityPropertiesSolid =
    function previewCardIdentityPropertiesSolid(
      propertiesSolid: ShowcaseScreenOverlaysProperties,
      itemSolid: PreviewItem,
    ): Pick<ImagePopoverProperties, PreviewIdentityKeys> {
      return {
        alt: itemSolid.alt,
        availableSides: previewAvailableSidesSolid(propertiesSolid, itemSolid),
        canGoNext: propertiesSolid.previewItems.length > 1,
        canGoPrevious: propertiesSolid.previewItems.length > 1,
        collectionName: previewCollectionNameSolid(propertiesSolid, itemSolid),
        counterPosition: propertiesSolid.previewIndex + 1,
        counterTotal: propertiesSolid.previewItems.length,
      };
    },
  previewCardMediaPropertiesSolid = function previewCardMediaPropertiesSolid(
    itemSolid: PreviewItem,
  ): Pick<
    ImagePopoverProperties,
    "noteKey" | "noteLabel" | "placeholderText" | "side" | "src" | "thumb"
  > {
    return {
      noteKey: itemSolid.noteId,
      noteLabel: itemSolid.noteLabel,
      placeholderText: "No image exists for this note yet.",
      side: itemSolid.kind,
      src: itemSolid.src,
      thumb: itemSolid.thumb,
    };
  },
  createPreviewJumpHandlerSolid = function createPreviewJumpHandlerSolid(
    propertiesSolid: ShowcaseScreenOverlaysProperties,
  ): (positionSolid: number) => void {
    return (positionSolid): void => {
      propertiesSolid.onJumpPreview(positionSolid);
    };
  },
  createPreviewMoveHandlerSolid = function createPreviewMoveHandlerSolid(
    propertiesSolid: ShowcaseScreenOverlaysProperties,
    offsetSolid: number,
  ): () => void {
    return (): void => {
      propertiesSolid.onMovePreview(offsetSolid);
    };
  },
  previewCardActionPropertiesSolid = function previewCardActionPropertiesSolid(
    propertiesSolid: ShowcaseScreenOverlaysProperties,
  ): Pick<ImagePopoverProperties, PreviewActionKeys> {
    return {
      onClose: propertiesSolid.onClosePreview,
      onJump: createPreviewJumpHandlerSolid(propertiesSolid),
      onNext: createPreviewMoveHandlerSolid(propertiesSolid, 1),
      onPreviewEnd: propertiesSolid.onPreviewEnd,
      onPreviewStart: propertiesSolid.onPreviewStart,
      onPrevious: createPreviewMoveHandlerSolid(propertiesSolid, -1),
      onSelectSide: propertiesSolid.onSelectPreviewSide,
    };
  },
  PreviewImageSlot = function PreviewImageSlot(
    propertiesSolid: OverlaySlotProperties,
  ): JSX.Element {
    const activeItemSolid = function activeItemSolid():
      | PreviewItem
      | undefined {
      if (!propertiesSolid.properties.previewOpen) {
        return undefined;
      }
      return propertiesSolid.properties.activePreviewItem;
    };
    return (
      <Show when={activeItemSolid()}>
        {(itemSolid) => {
          return (
            <ImagePopover
              {...previewCardIdentityPropertiesSolid(
                propertiesSolid.properties,
                itemSolid(),
              )}
              {...previewCardMediaPropertiesSolid(itemSolid())}
              {...previewCardActionPropertiesSolid(propertiesSolid.properties)}
            />
          );
        }}
      </Show>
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
