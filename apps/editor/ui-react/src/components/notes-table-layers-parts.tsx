import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import NoteEditorOverlay from "./note-editor-overlay";
import type { SaveSuccessHandler } from "../lib/note-form";
import Slideshow from "./slideshow";
import { createPortal } from "react-dom";

interface NotesTableLayersProperties {
  readonly changeSlideshowIndex: (
    updater: number | ((currentIndex: number) => number),
  ) => void;
  readonly closePreview: (noteId: number) => void;
  readonly closeSlideshow: () => void;
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number | undefined;
  readonly confirmDialog: LockedReactNode;
  readonly createPositionMode: "after" | "before" | "end";
  readonly createPositionReferenceId: number | undefined;
  readonly currentEditingNotePosition: number | undefined;
  readonly currentPreviewKind: string | undefined;
  readonly editorOverlayOpen: boolean;
  readonly editorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly editingNoteId: number | undefined;
  readonly filterConditions: readonly DomainTypes.FilterCondition[];
  readonly frontThumb: string | undefined;
  readonly handleAddBeforeEditingNote: () => void;
  readonly handleDeleteEditingNote: () => void | Promise<void>;
  readonly handleEditorDirtyChange: (isDirty: boolean) => void;
  readonly handleEditorImagePreviewChange: (isOpen: boolean) => void;
  readonly handleSaveEditedNote: SaveSuccessHandler;
  readonly jumpPreview: (edge: "start" | "end") => boolean;
  readonly jumpToPreview: (position: number) => void;
  readonly movePreview: (offset: number) => void;
  readonly nextEditingNoteId: number | undefined;
  readonly notes: readonly DomainTypes.Note[];
  readonly onAdd: (noteId: number) => void;
  readonly onCancelEditor: () => void;
  readonly onCopyError: (message: string) => void;
  readonly onEdit: (noteId: number) => void;
  readonly onEditorReady: () => void;
  readonly onJumpEditor: (position: number) => void;
  readonly onNavigateNext: () => void;
  readonly onNavigatePrevious: () => void;
  readonly onOpenPreview: (noteId: number, kind: string) => void;
  readonly onThumbPreviewError: () => void;
  readonly previousEditingNoteId: number | undefined;
  readonly shortcutsDisabled: boolean;
  readonly slideshowIndex: number;
  readonly slideshowOpen: boolean;
  readonly thumbPreview:
    | {
        readonly noteId: number;
      }
    | undefined;
  readonly thumbPreviewRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly totalNotesInEditorList: number;
}

type SlideshowProperties = ComponentProps<typeof Slideshow>;
type NoteEditorOverlayProperties = ComponentProps<typeof NoteEditorOverlay>;

type SlideshowBaseProperties = Pick<
  SlideshowProperties,
  | "collectionName"
  | "currentIndex"
  | "filterConditions"
  | "keyboardDisabled"
  | "notes"
  | "previewKind"
>;
type SlideshowActionProperties = Pick<
  SlideshowProperties,
  | "onAdd"
  | "onChangeIndex"
  | "onClose"
  | "onClosePreview"
  | "onCopy"
  | "onEdit"
  | "onJump"
  | "onJumpPreview"
  | "onMovePreview"
  | "onOpenPreview"
  | "onPreviewEnd"
  | "onPreviewStart"
>;
type NoteEditorStateProperties = Pick<
  NoteEditorOverlayProperties,
  | "collectionId"
  | "currentNotePosition"
  | "editorOverlayRef"
  | "initialPositionMode"
  | "initialPositionReferenceId"
  | "nextNoteId"
  | "noteId"
  | "previousNoteId"
  | "shortcutsDisabled"
  | "totalNotesInView"
>;
type NoteEditorCallbackProperties = Pick<
  NoteEditorOverlayProperties,
  | "onAddBefore"
  | "onCancel"
  | "onDelete"
  | "onDirtyChange"
  | "onImagePreviewChange"
  | "onJumpToPosition"
  | "onNavigateNext"
  | "onNavigatePrevious"
  | "onReady"
  | "onSaveSuccess"
>;

interface FloatingThumbPortalProperties {
  readonly frontThumb: string | undefined;
  readonly onError: () => void;
  readonly thumbPreviewRef: LockedReferenceObject<LockedHTMLElement | null>;
}

const floatingThumbClass =
    "table-thumb-preview table-thumb-preview--floating is-visible",
  // oxlint-disable-next-line max-lines-per-function -- small portal with ref positioning
  FloatingThumbPortal = function FloatingThumbPortal({
    frontThumb,
    onError,
    thumbPreviewRef,
  }: Readonly<FloatingThumbPortalProperties>): JSX.Element {
    const setPreviewReference = (element: LockedHTMLElement | null): void => {
      Reflect.set(thumbPreviewRef, "current", element);
      if (element?.style.transform !== "") {
        return;
      }
      Reflect.set(element.style, "left", "0px");
      Reflect.set(element.style, "top", "0px");
      Reflect.set(element.style, "transform", "translate(-9999px, -9999px)");
    };
    return createPortal(
      <span className={floatingThumbClass} ref={setPreviewReference}>
        <img
          alt=""
          decoding="async"
          onError={onError}
          src={frontThumb ?? undefined}
        />
      </span>,
      document.body,
    );
  },
  FloatingThumbPreview = function FloatingThumbPreview(
    properties: NotesTableLayersProperties,
  ): JSX.Element | undefined {
    const { thumbPreview } = properties;
    if (thumbPreview === undefined) {
      return undefined;
    }
    return (
      <FloatingThumbPortal
        frontThumb={properties.frontThumb}
        onError={properties.onThumbPreviewError}
        thumbPreviewRef={properties.thumbPreviewRef}
      />
    );
  },
  createSlideshowJumpHandler = function createSlideshowJumpHandler(
    changeSlideshowIndex: NotesTableLayersProperties["changeSlideshowIndex"],
  ): (position: number) => void {
    return function handleSlideshowJump(position): void {
      changeSlideshowIndex(position - 1);
    };
  },
  createPreviewEdgeHandler = function createPreviewEdgeHandler(
    jumpPreview: NotesTableLayersProperties["jumpPreview"],
    edge: "start" | "end",
  ): () => boolean {
    return function shouldPreviewEdge(): boolean {
      return jumpPreview(edge);
    };
  },
  buildSlideshowBaseProperties = function buildSlideshowBaseProperties(
    properties: NotesTableLayersProperties,
  ): SlideshowBaseProperties {
    return {
      collectionName: properties.collection?.name,
      currentIndex: properties.slideshowIndex,
      filterConditions: properties.filterConditions,
      keyboardDisabled: properties.editorOverlayOpen,
      notes: properties.notes,
      previewKind: properties.currentPreviewKind,
    };
  },
  buildSlideshowActionProperties = function buildSlideshowActionProperties(
    properties: NotesTableLayersProperties,
  ): SlideshowActionProperties {
    return {
      onAdd: properties.onAdd,
      onChangeIndex: properties.changeSlideshowIndex,
      onClose: properties.closeSlideshow,
      onClosePreview: properties.closePreview,
      onCopy: properties.onCopyError,
      onEdit: properties.onEdit,
      onJump: createSlideshowJumpHandler(properties.changeSlideshowIndex),
      onJumpPreview: properties.jumpToPreview,
      onMovePreview: properties.movePreview,
      onOpenPreview: properties.onOpenPreview,
      onPreviewEnd: createPreviewEdgeHandler(properties.jumpPreview, "end"),
      onPreviewStart: createPreviewEdgeHandler(properties.jumpPreview, "start"),
    };
  },
  buildSlideshowProperties = function buildSlideshowProperties(
    properties: NotesTableLayersProperties,
  ): SlideshowProperties {
    return {
      ...buildSlideshowActionProperties(properties),
      ...buildSlideshowBaseProperties(properties),
    };
  },
  SlideshowOverlay = function SlideshowOverlay(
    properties: NotesTableLayersProperties,
  ): JSX.Element | undefined {
    if (!properties.slideshowOpen) {
      return undefined;
    }
    return <Slideshow {...buildSlideshowProperties(properties)} />;
  },
  buildNoteEditorStateProperties = function buildNoteEditorStateProperties(
    properties: NotesTableLayersProperties,
  ): NoteEditorStateProperties {
    return {
      collectionId: properties.collectionId,
      currentNotePosition: properties.currentEditingNotePosition,
      editorOverlayRef: properties.editorOverlayRef,
      initialPositionMode: properties.createPositionMode,
      initialPositionReferenceId: properties.createPositionReferenceId,
      nextNoteId: properties.nextEditingNoteId,
      noteId: properties.editingNoteId,
      previousNoteId: properties.previousEditingNoteId,
      shortcutsDisabled: properties.shortcutsDisabled,
      totalNotesInView: properties.totalNotesInEditorList,
    };
  },
  buildNoteEditorCallbackProperties =
    function buildNoteEditorCallbackProperties(
      properties: NotesTableLayersProperties,
    ): NoteEditorCallbackProperties {
      return {
        onAddBefore: properties.handleAddBeforeEditingNote,
        onCancel: properties.onCancelEditor,
        onDelete: properties.handleDeleteEditingNote,
        onDirtyChange: properties.handleEditorDirtyChange,
        onImagePreviewChange: properties.handleEditorImagePreviewChange,
        onJumpToPosition: properties.onJumpEditor,
        onNavigateNext: properties.onNavigateNext,
        onNavigatePrevious: properties.onNavigatePrevious,
        onReady: properties.onEditorReady,
        onSaveSuccess: properties.handleSaveEditedNote,
      };
    },
  buildNoteEditorProperties = function buildNoteEditorProperties(
    properties: NotesTableLayersProperties,
  ): NoteEditorOverlayProperties {
    return {
      ...buildNoteEditorCallbackProperties(properties),
      ...buildNoteEditorStateProperties(properties),
    };
  },
  NoteEditorOverlaySection = function NoteEditorOverlaySection(
    properties: NotesTableLayersProperties,
  ): JSX.Element | undefined {
    if (!properties.editorOverlayOpen) {
      return undefined;
    }
    return <NoteEditorOverlay {...buildNoteEditorProperties(properties)} />;
  },
  notesTableLayersPartsModule = {
    FloatingThumbPreview,
    NoteEditorOverlaySection,
    SlideshowOverlay,
  };

export default notesTableLayersPartsModule;
