import type allNotesScreenEditorsModule from "./all-notes-screen-editors";
import allNotesScreenHelpers from "../lib/all-notes-screen-helpers";
import type allNotesScreenQueryModule from "./all-notes-screen-query";
import { onSettled } from "solid-js";

type QueryBase = ReturnType<
  typeof allNotesScreenQueryModule.useAllNotesQueryBase
>;
type EditorReferences = ReturnType<
  typeof allNotesScreenEditorsModule.useAllNotesEditorReferences
>;
type EditState = ReturnType<
  typeof allNotesScreenEditorsModule.useAllNotesEditState
>;
type CreateOverlay = ReturnType<
  typeof allNotesScreenEditorsModule.useAllNotesCreateOverlay
>;

interface EscapeContext {
  readonly base: QueryBase;
  readonly createOverlay: CreateOverlay;
  readonly editState: EditState;
  readonly editorReferences: EditorReferences;
}

const { doesBlurEditableEscapeTarget, isOverlayEscapeTarget } =
    allNotesScreenHelpers,
  shouldHandleEscape = function shouldHandleEscape(
    context: EscapeContext,
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return (
      event.key === "Escape" &&
      !context.editorReferences.isImagePreviewOpen() &&
      !context.editState.isConfirmOpen() &&
      !isOverlayEscapeTarget(event.target) &&
      !doesBlurEditableEscapeTarget(event.target)
    );
  },
  shouldCloseOverlayOnEscape = function shouldCloseOverlayOnEscape(
    context: EscapeContext,
    event: LockedDOMKeyboardEvent,
  ): boolean {
    if (context.editState.editingNote()) {
      event.preventDefault();
      context.editState.guardEditNoteExit();
      return true;
    }
    if (!context.createOverlay.creatingNote()) {
      return false;
    }
    event.preventDefault();
    context.createOverlay.setCreatingNote(false);
    return true;
  },
  handleEscapeAction = function handleEscapeAction(
    context: EscapeContext,
    event: LockedDOMKeyboardEvent,
  ): void {
    const { route } = context.base.persisted;
    if (
      shouldCloseOverlayOnEscape(context, event) ||
      !route.slideshowActive()
    ) {
      return;
    }
    event.preventDefault();
    route.handleCloseSlideshow();
  },
  attachEscapeListener = function attachEscapeListener(
    listener: (event: LockedDOMKeyboardEvent) => void,
  ): () => void {
    addEventListener("keydown", listener);
    return (): void => {
      removeEventListener("keydown", listener);
    };
  },
  useAllNotesEscapeHandler = function useAllNotesEscapeHandler(
    context: EscapeContext,
  ): void {
    const handleEscape = function handleEscape(
      event: LockedDOMKeyboardEvent,
    ): void {
      if (!shouldHandleEscape(context, event)) {
        return;
      }
      handleEscapeAction(context, event);
    };
    onSettled((): (() => void) => attachEscapeListener(handleEscape));
  },
  allNotesScreenEscapeModule = {
    useAllNotesEscapeHandler,
  };

export default allNotesScreenEscapeModule;
