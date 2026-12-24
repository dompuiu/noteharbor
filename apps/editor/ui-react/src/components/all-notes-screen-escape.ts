import { useEffect, useEffectEvent } from "react";
import allNotesScreenKeyboardModule from "./all-notes-screen-keyboard";
import type useAllNotesScreenActions from "./use-all-notes-screen-actions";
import type useAllNotesScreenData from "./use-all-notes-screen-data";

interface EscapeKeyParameters {
  readonly confirmOpen: boolean;
  readonly creatingNote: boolean;
  readonly editingNote: { readonly id: number } | undefined;
  readonly guardEditNoteExit: (action: () => void) => void;
  readonly handleCloseEditNote: () => void;
  readonly imagePreviewOpenReference: LockedReferenceObject<boolean>;
  readonly setCreatingNote: (isCreating: boolean) => void;
  readonly setImagePreviewOpen: (isOpen: boolean) => void;
}

type AllNotesData = Readonly<ReturnType<typeof useAllNotesScreenData>>;
type AllNotesActions = Readonly<ReturnType<typeof useAllNotesScreenActions>>;

const { doesBlurEditableKeyTarget, isOverlayKeyEventTarget } =
    allNotesScreenKeyboardModule,
  createEscapeKeyParameters = function createEscapeKeyParameters(
    data: AllNotesData,
    actions: AllNotesActions,
  ): EscapeKeyParameters {
    return {
      confirmOpen: data.confirmOpen,
      creatingNote: data.creatingNote,
      editingNote: data.editingNote,
      guardEditNoteExit: actions.guardEditNoteExit,
      handleCloseEditNote: actions.handleCloseEditNote,
      imagePreviewOpenReference: data.imagePreviewOpenReference,
      setCreatingNote: data.setCreatingNote,
      setImagePreviewOpen: data.setImagePreviewOpen,
    };
  },
  shouldIgnoreEscapeKey = function shouldIgnoreEscapeKey(
    event: LockedDOMKeyboardEvent,
    imagePreviewOpenReference: LockedReferenceObject<boolean>,
  ): boolean {
    return (
      event.key !== "Escape" ||
      imagePreviewOpenReference.current ||
      isOverlayKeyEventTarget(event) ||
      doesBlurEditableKeyTarget(event)
    );
  },
  handleAllNotesEscapeKey = function handleAllNotesEscapeKey(
    event: LockedDOMKeyboardEvent,
    parameters: EscapeKeyParameters,
  ): void {
    if (shouldIgnoreEscapeKey(event, parameters.imagePreviewOpenReference)) {
      return;
    }
    event.preventDefault();
    if (parameters.editingNote) {
      parameters.guardEditNoteExit(parameters.handleCloseEditNote);
      return;
    }
    parameters.setCreatingNote(false);
  },
  registerEscapeKeyListener = function registerEscapeKeyListener(
    parameters: EscapeKeyParameters,
  ): undefined | (() => void) {
    if (!parameters.creatingNote && !parameters.editingNote) {
      return undefined;
    }
    const handleKeyDown = function handleKeyDown(
      event: LockedDOMKeyboardEvent,
    ): void {
      handleAllNotesEscapeKey(event, parameters);
    };
    addEventListener("keydown", handleKeyDown);
    return (): void => {
      removeEventListener("keydown", handleKeyDown);
    };
  },
  useAllNotesEscapeKey = function useAllNotesEscapeKey(
    data: AllNotesData,
    actions: AllNotesActions,
  ): void {
    const parameters = createEscapeKeyParameters(data, actions),
      sync = useEffectEvent(() => registerEscapeKeyListener(parameters));
    useEffect(
      () => sync(),
      [
        parameters.confirmOpen,
        parameters.creatingNote,
        parameters.editingNote,
        parameters.guardEditNoteExit,
        parameters.handleCloseEditNote,
        parameters.imagePreviewOpenReference,
        parameters.setCreatingNote,
        parameters.setImagePreviewOpen,
      ],
    );
  };

export default useAllNotesEscapeKey;
