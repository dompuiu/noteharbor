import type {
  EditingNote,
  PresentationNote,
  ShowcasePreviewItem,
} from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";
import ImagePopover from "./image-popover";
import type { JSX } from "react";
import KeyboardShortcutsHelp from "./keyboard-shortcuts-help";
import NoteEditForm from "./note-edit-form";
import type { SaveSuccessHandler } from "../lib/note-form";
import ShowcaseSiblingTray from "./showcase-sibling-tray";
import Slideshow from "./slideshow";

interface ShowcaseScreenOverlaysProperties {
  readonly activePreviewItem: ShowcasePreviewItem | undefined;
  readonly collectionNames: Readonly<Record<number, string>>;
  readonly collections?: readonly DomainTypes.Collection[];
  readonly confirmDialog: LockedReactNode;
  readonly confirmOpen: boolean;
  readonly editingNote: EditingNote | undefined;
  readonly noteEditorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly presentationNotes: readonly PresentationNote[];
  readonly presentIndex: number | undefined;
  readonly previewIndex: number;
  readonly previewItems: readonly ShowcasePreviewItem[];
  readonly previewOpen: boolean;
  readonly showcaseName: string;
  readonly showcaseNoteIds: readonly number[];
  readonly showShortcutsHelp: boolean;
  readonly siblingTrayNode: DomainTypes.ShowcaseNode | undefined;
  readonly onBrowseAllSiblings: (node: DomainTypes.ShowcaseNode) => void;
  readonly onCloseNoteEditor: () => void;
  readonly onClosePresentation: () => void;
  readonly onCloseSiblingTray: () => void;
  readonly onGuardNoteEditorExit: (action: () => void) => void;
  readonly onJumpPreview: (position: number) => boolean;
  readonly onMovePreview: (offset: number) => void;
  readonly onNoteDirtyChange: (isDirty: boolean) => void;
  readonly onNoteSaved: SaveSuccessHandler;
  readonly onOpenCurrentImage: (node: DomainTypes.ShowcaseNode) => void;
  readonly onPreviewEnd: () => boolean;
  readonly onPreviewStart: () => boolean;
  readonly onReplaceSibling: (note: DomainTypes.Note) => Promise<void> | void;
  readonly onSelectPreviewSide: (kind: string) => void;
  readonly onSetPresentIndex: (
    updater: number | ((current: number) => number),
  ) => void;
  readonly onShowShortcutsHelp: (isShow: boolean) => void;
  readonly onClosePreview: () => void;
}

// Every full-screen layer above the canvas: the slideshow, the shared Note
// Editor, the shortcut sheet, the Compare tray, the Image popover and the
// Confirmation dialog.
const NoteEditOverlay = function NoteEditOverlay({
    children,
    overlayRef,
  }: {
    readonly children: LockedReactNode;
    readonly overlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  }): JSX.Element {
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
  ShowcaseScreenOverlays = function ShowcaseScreenOverlays({
    activePreviewItem,
    collectionNames,
    collections,
    confirmDialog,
    confirmOpen,
    editingNote,
    noteEditorOverlayRef,
    presentationNotes,
    presentIndex,
    previewIndex,
    previewItems,
    previewOpen,
    showcaseName,
    showcaseNoteIds,
    showShortcutsHelp,
    siblingTrayNode,
    onBrowseAllSiblings,
    onCloseNoteEditor,
    onClosePresentation,
    onCloseSiblingTray,
    onGuardNoteEditorExit,
    onJumpPreview,
    onMovePreview,
    onNoteDirtyChange,
    onNoteSaved,
    onOpenCurrentImage,
    onPreviewEnd,
    onPreviewStart,
    onReplaceSibling,
    onSelectPreviewSide,
    onSetPresentIndex,
    onShowShortcutsHelp,
    onClosePreview,
  }: ShowcaseScreenOverlaysProperties): JSX.Element {
    return (
      <>
        {presentIndex !== undefined &&
          presentIndex >= 0 &&
          presentIndex < presentationNotes.length && (
            <Slideshow
              collectionName={showcaseName}
              collectionNames={collectionNames}
              currentIndex={presentIndex}
              notes={presentationNotes.map((item) => item.note)}
              onChangeIndex={onSetPresentIndex}
              onClose={onClosePresentation}
              onJump={(position: number) => {
                onSetPresentIndex(position - 1);
              }}
              readOnly
            />
          )}

        {editingNote && (
          <NoteEditOverlay overlayRef={noteEditorOverlayRef}>
            <NoteEditForm
              cancelLabel="Close"
              noteId={editingNote.id}
              onCancel={() => {
                onGuardNoteEditorExit(onCloseNoteEditor);
              }}
              onDirtyChange={onNoteDirtyChange}
              onSaveSuccess={onNoteSaved}
              overlay
              selectedCollectionId={editingNote.collectionId}
              showCounter={false}
              shortcutsDisabled={confirmOpen}
            />
          </NoteEditOverlay>
        )}

        {showShortcutsHelp && (
          <KeyboardShortcutsHelp
            onClose={() => {
              onShowShortcutsHelp(false);
            }}
          />
        )}

        {siblingTrayNode !== undefined &&
          siblingTrayNode.node_type === "note" &&
          siblingTrayNode.note && (
            <ShowcaseSiblingTray
              collections={collections ?? []}
              inShowcaseNoteIds={showcaseNoteIds}
              node={siblingTrayNode}
              onBrowseAll={onBrowseAllSiblings}
              onClose={onCloseSiblingTray}
              onOpenCurrentImage={onOpenCurrentImage}
              onReplace={onReplaceSibling}
              previewOpen={previewOpen}
            />
          )}

        {previewOpen && activePreviewItem && (
          <ImagePopover
            alt={activePreviewItem.alt}
            availableSides={previewItems
              .filter((item) => item.nodeId === activePreviewItem.nodeId)
              .map((item) => item.kind)}
            canGoNext={previewItems.length > 1}
            canGoPrevious={previewItems.length > 1}
            collectionName={
              (activePreviewItem.note.collection_name ?? "").trim() ||
              collectionNames[activePreviewItem.note.collection_id] ||
              ""
            }
            counterPosition={previewIndex + 1}
            counterTotal={previewItems.length}
            noteKey={activePreviewItem.noteId}
            noteLabel={activePreviewItem.noteLabel}
            onClose={onClosePreview}
            onJump={(position) => {
              onJumpPreview(position);
            }}
            onNext={() => {
              onMovePreview(1);
            }}
            onPrevious={() => {
              onMovePreview(-1);
            }}
            onPreviewEnd={onPreviewEnd}
            onPreviewStart={onPreviewStart}
            onSelectSide={onSelectPreviewSide}
            placeholderText="No image exists for this note yet."
            side={activePreviewItem.kind}
            src={activePreviewItem.src}
            thumb={activePreviewItem.thumb}
          />
        )}

        {confirmDialog}
      </>
    );
  };

export default ShowcaseScreenOverlays;
