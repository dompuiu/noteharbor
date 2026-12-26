"use no memo";

import type { ComponentProps, JSX } from "react";
import NoteEditForm from "./note-edit-form";
import type { SaveSuccessHandler } from "../lib/note-form";

interface NoteEditorOverlayProperties {
  readonly collectionId: number | undefined;
  readonly currentNotePosition: number | undefined;
  readonly editorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly initialPositionMode: "after" | "before" | "end";
  readonly initialPositionReferenceId: number | undefined;
  readonly nextNoteId: number | undefined;
  readonly noteId: number | undefined;
  readonly onAddBefore: () => void;
  readonly onCancel: () => void;
  readonly onDelete: () => void | Promise<void>;
  readonly onDirtyChange: (isDirty: boolean) => void;
  readonly onImagePreviewChange: (isOpen: boolean) => void;
  readonly onJumpToPosition: (position: number) => void;
  readonly onNavigateNext: () => void;
  readonly onNavigatePrevious: () => void;
  readonly onReady: () => void;
  readonly onSaveSuccess: SaveSuccessHandler;
  readonly previousNoteId: number | undefined;
  readonly shortcutsDisabled: boolean;
  readonly totalNotesInView: number;
}

type NoteEditFormProperties = ComponentProps<typeof NoteEditForm>;
type OverlayFormDataProperties = Pick<
  NoteEditFormProperties,
  | "cancelLabel"
  | "currentNotePosition"
  | "initialPositionMode"
  | "initialPositionReferenceId"
  | "nextNoteId"
  | "noteId"
  | "overlay"
  | "previousNoteId"
  | "selectedCollectionId"
  | "shortcutsDisabled"
  | "totalNotesInView"
>;
type OverlayFormHandlerProperties = Pick<
  NoteEditFormProperties,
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

// The Note editor as a modal overlay over the table or the slideshow. The
// Screen owns the navigation and the save; the overlay only mounts the form
// In the frame every Editor overlay uses.
const createOverlayReferenceSetter = function createOverlayReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLElement | null>,
  ): (element: LockedHTMLElement | null) => void {
    return function setOverlayElement(element: LockedHTMLElement | null): void {
      Reflect.set(reference, "current", element);
    };
  },
  buildOverlayFormDataProperties = function buildOverlayFormDataProperties(
    properties: NoteEditorOverlayProperties,
  ): OverlayFormDataProperties {
    return {
      cancelLabel: "Close",
      currentNotePosition: properties.currentNotePosition,
      initialPositionMode: properties.initialPositionMode,
      initialPositionReferenceId: properties.initialPositionReferenceId,
      nextNoteId: properties.nextNoteId,
      noteId: properties.noteId,
      overlay: true,
      previousNoteId: properties.previousNoteId,
      selectedCollectionId: properties.collectionId,
      shortcutsDisabled: properties.shortcutsDisabled,
      totalNotesInView: properties.totalNotesInView,
    };
  },
  buildOverlayFormHandlerProperties =
    function buildOverlayFormHandlerProperties(
      properties: NoteEditorOverlayProperties,
    ): OverlayFormHandlerProperties {
      return {
        onAddBefore: properties.onAddBefore,
        onCancel: properties.onCancel,
        onDelete: function onDelete(): void {
          void properties.onDelete();
        },
        onDirtyChange: properties.onDirtyChange,
        onImagePreviewChange: properties.onImagePreviewChange,
        onJumpToPosition: properties.onJumpToPosition,
        onNavigateNext: properties.onNavigateNext,
        onNavigatePrevious: properties.onNavigatePrevious,
        onReady: properties.onReady,
        onSaveSuccess: properties.onSaveSuccess,
      };
    },
  NoteEditorOverlay = function NoteEditorOverlay(
    properties: NoteEditorOverlayProperties,
  ): JSX.Element {
    const formProperties = {
      ...buildOverlayFormDataProperties(properties),
      ...buildOverlayFormHandlerProperties(properties),
    };
    return (
      <section
        className="edit-note-overlay"
        ref={createOverlayReferenceSetter(properties.editorOverlayRef)}
      >
        <div className="edit-note-overlay-frame">
          <NoteEditForm {...formProperties} />
        </div>
      </section>
    );
  };

export default NoteEditorOverlay;
