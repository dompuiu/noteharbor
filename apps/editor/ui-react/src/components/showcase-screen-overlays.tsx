import type {
  EditingNote,
  PresentationNote,
  ShowcasePreviewItem,
} from "../lib/showcase-screen";
import type { ReactNode, RefObject } from "react";
import type DomainTypes from "../types/domain";
import ImagePopover from "./image-popover";
import KeyboardShortcutsHelp from "./keyboard-shortcuts-help";
import NoteEditForm from "./note-edit-form";
import type { SaveSuccessHandler } from "../lib/note-form";
import ShowcaseSiblingTray from "./showcase-sibling-tray";
import Slideshow from "./slideshow";

interface ShowcaseScreenOverlaysProperties {
  activePreviewItem: ShowcasePreviewItem | undefined;
  collectionNames: Record<number, string>;
  collections?: DomainTypes.Collection[];
  confirmDialog: ReactNode;
  confirmOpen: boolean;
  editingNote: EditingNote | undefined;
  noteEditorOverlayRef: RefObject<HTMLElement | null>;
  presentationNotes: PresentationNote[];
  presentIndex: number | undefined;
  previewIndex: number;
  previewItems: ShowcasePreviewItem[];
  previewOpen: boolean;
  showcaseName: string;
  showcaseNoteIds: number[];
  showShortcutsHelp: boolean;
  siblingTrayNode: DomainTypes.ShowcaseNode | undefined;
  onBrowseAllSiblings: (node: DomainTypes.ShowcaseNode) => void;
  onCloseNoteEditor: () => void;
  onClosePresentation: () => void;
  onCloseSiblingTray: () => void;
  onGuardNoteEditorExit: (action: () => void) => void;
  onJumpPreview: (position: number) => boolean;
  onMovePreview: (offset: number) => void;
  onNoteDirtyChange: (isDirty: boolean) => void;
  onNoteSaved: SaveSuccessHandler;
  onOpenCurrentImage: (node: DomainTypes.ShowcaseNode) => void;
  onPreviewEnd: () => boolean;
  onPreviewStart: () => boolean;
  onReplaceSibling: (note: DomainTypes.Note) => Promise<void> | void;
  onSelectPreviewSide: (kind: string) => void;
  onSetPresentIndex: (updater: number | ((current: number) => number)) => void;
  onShowShortcutsHelp: (isShow: boolean) => void;
  onClosePreview: () => void;
}

// Every full-screen layer above the canvas: the slideshow, the shared Note
// Editor, the shortcut sheet, the Compare tray, the Image popover and the
// Confirmation dialog.
const NoteEditOverlay = function NoteEditOverlay({
    children,
    overlayRef,
  }: {
    children: ReactNode;
    overlayRef: RefObject<HTMLElement | null>;
  }) {
    return (
      <section className="edit-note-overlay" ref={overlayRef}>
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
  }: ShowcaseScreenOverlaysProperties) {
    return (
      <>
        {presentIndex != undefined && presentationNotes[presentIndex] && (
          <Slideshow
            collectionName={showcaseName}
            collectionNames={collectionNames}
            currentIndex={presentIndex}
            notes={presentationNotes.map((item) => item.note)}
            onChangeIndex={onSetPresentIndex}
            onClose={onClosePresentation}
            onJump={(position: number) => onSetPresentIndex(position - 1)}
            readOnly
          />
        )}

        {editingNote && (
          <NoteEditOverlay overlayRef={noteEditorOverlayRef}>
            <NoteEditForm
              cancelLabel="Close"
              noteId={editingNote.id}
              onCancel={() => onGuardNoteEditorExit(onCloseNoteEditor)}
              onDirtyChange={onNoteDirtyChange}
              onSaveSuccess={onNoteSaved}
              overlay
              selectedCollectionId={editingNote.collectionId}
              showCounter={false}
              shortcutsDisabled={confirmOpen}
            />
          </NoteEditOverlay>
        )}

        {Boolean(showShortcutsHelp) && (
          <KeyboardShortcutsHelp onClose={() => onShowShortcutsHelp(false)} />
        )}

        {siblingTrayNode != undefined &&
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
              String(activePreviewItem.note.collection_name ?? "").trim() ||
              collectionNames[activePreviewItem.note.collection_id] ||
              ""
            }
            counterPosition={previewIndex + 1}
            counterTotal={previewItems.length}
            noteKey={activePreviewItem.noteId}
            noteLabel={activePreviewItem.noteLabel}
            onClose={onClosePreview}
            onJump={onJumpPreview}
            onNext={() => onMovePreview(1)}
            onPrevious={() => onMovePreview(-1)}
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
