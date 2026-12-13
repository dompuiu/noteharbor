import { KeyboardShortcutsHelp } from "./KeyboardShortcutsHelp";
import { NoteEditForm } from "./NoteEditForm";
import { ShowcaseSiblingTray } from "./ShowcaseSiblingTray";
import { ImagePopover, Slideshow } from "./Slideshow";
import type {
  EditingNote,
  PresentationNote,
  ShowcasePreviewItem,
} from "../lib/showcaseScreen";
import type { RefObject, ReactNode } from "react";
import type { Collection, Note, ShowcaseNode } from "../types/domain";

interface ShowcaseScreenOverlaysProps {
  activePreviewItem: ShowcasePreviewItem | null;
  collectionNames: Record<number, string>;
  collections?: Collection[];
  confirmDialog: ReactNode;
  confirmOpen: boolean;
  editingNote: EditingNote | null;
  noteEditorOverlayRef: RefObject<HTMLElement | null>;
  presentationNotes: PresentationNote[];
  presentIndex: number | null;
  previewIndex: number;
  previewItems: ShowcasePreviewItem[];
  previewOpen: boolean;
  showcaseName: string;
  showcaseNoteIds: number[];
  showShortcutsHelp: boolean;
  siblingTrayNode: ShowcaseNode | null;
  onBrowseAllSiblings: (node: ShowcaseNode) => void;
  onCloseNoteEditor: () => void;
  onClosePresentation: () => void;
  onCloseSiblingTray: () => void;
  onGuardNoteEditorExit: (action: () => void) => void;
  onJumpPreview: (position: number) => boolean;
  onMovePreview: (offset: number) => void;
  onNoteDirtyChange: (dirty: boolean) => void;
  onNoteSaved: (
    note: Note,
    reorderedNotes: Note[] | null,
    collection: Collection | null | undefined,
    intent?: string,
  ) => Promise<void>;
  onOpenCurrentImage: (node: ShowcaseNode) => void;
  onPreviewEnd: () => boolean;
  onPreviewStart: () => boolean;
  onReplaceSibling: (note: Note) => Promise<void> | void;
  onSelectPreviewSide: (kind: string) => void;
  onSetPresentIndex: (updater: number | ((current: number) => number)) => void;
  onShowPreview: (node: ShowcaseNode, kind: "front" | "back") => void;
  onShowShortcutsHelp: (show: boolean) => void;
  onClosePreview: () => void;
}

// Every full-screen layer above the canvas: the slideshow, the shared Note
// editor, the shortcut sheet, the Compare tray, the Image popover and the
// confirmation dialog.
export function ShowcaseScreenOverlays({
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
  onShowPreview,
  onShowShortcutsHelp,
  onClosePreview,
}: ShowcaseScreenOverlaysProps) {
  return (
    <>
      {presentIndex != null && presentationNotes[presentIndex] ? (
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
      ) : null}

      {editingNote ? (
        <section className="edit-note-overlay" ref={noteEditorOverlayRef}>
          <div className="edit-note-overlay-frame">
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
          </div>
        </section>
      ) : null}

      {showShortcutsHelp ? (
        <KeyboardShortcutsHelp onClose={() => onShowShortcutsHelp(false)} />
      ) : null}

      {siblingTrayNode?.node_type === "note" && siblingTrayNode.note ? (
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
      ) : null}

      {previewOpen && activePreviewItem ? (
        <ImagePopover
          alt={activePreviewItem.alt}
          availableSides={previewItems
            .filter((item) => item.nodeId === activePreviewItem.nodeId)
            .map((item) => item.kind)}
          canGoNext={previewItems.length > 1}
          canGoPrevious={previewItems.length > 1}
          collectionName={
            String(activePreviewItem.note?.collection_name ?? "").trim() ||
            collectionNames[activePreviewItem.note?.collection_id] ||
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
      ) : null}

      {confirmDialog}
    </>
  );
}
