import type AllNotesScreenTypes from "../lib/all-notes-screen-types";
import allNotesScreenHelpers from "../lib/all-notes-screen-helpers";
import type allNotesScreenQueryModule from "./all-notes-screen-query";
import { createSignal } from "solid-js";

type QueryBase = ReturnType<
  typeof allNotesScreenQueryModule.useAllNotesQueryBase
>;
type ScreenServices = ReturnType<
  typeof allNotesScreenQueryModule.useAllNotesScreenServices
>;
type Toast = ScreenServices["toast"];
type Confirmation = AllNotesScreenTypes["ConfirmationController"];
type EditTarget = AllNotesScreenTypes["AllNotesEditTarget"];

interface EditorReferences {
  readonly clearImagePreviewOpen: () => void;
  readonly isEditorDirty: () => boolean;
  readonly isImagePreviewOpen: () => boolean;
  readonly setEditorDirty: (isDirty: boolean) => void;
  readonly setImagePreviewOpen: (isOpen: boolean) => void;
}

interface CreateNoteSignal {
  readonly creatingNote: () => boolean;
  readonly setCreatingNote: (isCreating: boolean) => void;
}

interface CreateHandlers {
  readonly handleAddNote: () => void;
  readonly handleCloseCreateNote: () => void;
  readonly handleCreateNoteSaved: () => void;
}

interface CreateOverlay extends CreateNoteSignal, CreateHandlers {}

interface EditTargetState {
  readonly closeEditNote: () => void;
  readonly editingNote: () => EditTarget | undefined;
  readonly openEditNote: (target: EditTarget) => void;
}

interface EditGuard {
  readonly guardEditNoteExit: () => void;
  readonly isConfirmOpen: () => boolean;
}

interface EditState extends EditTargetState, EditGuard {}

interface EditHandlers {
  readonly handleEditNote: (noteId: number) => void;
  readonly handleEditNoteSaved: (
    result: Readonly<{ readonly intent: string }>,
  ) => void;
}

const { discardChangesOptions } = allNotesScreenHelpers,
  useEditorDirtyReference = function useEditorDirtyReference(): Pick<
    EditorReferences,
    "isEditorDirty" | "setEditorDirty"
  > {
    const reference: LockedReferenceObject<boolean> = { current: false };
    return {
      isEditorDirty: (): boolean => reference.current,
      setEditorDirty: function setEditorDirty(isDirty: boolean): void {
        reference.current = isDirty;
      },
    };
  },
  useImagePreviewReference = function useImagePreviewReference(): Pick<
    EditorReferences,
    "clearImagePreviewOpen" | "isImagePreviewOpen" | "setImagePreviewOpen"
  > {
    const reference: LockedReferenceObject<boolean> = { current: false };
    return {
      clearImagePreviewOpen: function clearImagePreviewOpen(): void {
        reference.current = false;
      },
      isImagePreviewOpen: (): boolean => reference.current,
      setImagePreviewOpen: function setImagePreviewOpen(isOpen: boolean): void {
        reference.current = isOpen;
      },
    };
  },
  useAllNotesEditorReferences =
    function useAllNotesEditorReferences(): EditorReferences {
      const editorDirty = useEditorDirtyReference(),
        imagePreview = useImagePreviewReference();
      return { ...editorDirty, ...imagePreview };
    },
  useCreateNoteSignal = function useCreateNoteSignal(
    editorReferences: EditorReferences,
  ): CreateNoteSignal {
    const [creatingNote, setCreatingNoteSignal] = createSignal(false),
      setCreatingNote = function setCreatingNote(isCreating: boolean): void {
        editorReferences.clearImagePreviewOpen();
        setCreatingNoteSignal(isCreating);
      };
    return { creatingNote, setCreatingNote };
  },
  useAllNotesCreateHandlers = function useAllNotesCreateHandlers(
    base: QueryBase,
    signal: CreateNoteSignal,
  ): CreateHandlers {
    const handleAddNote = (): void => {
        signal.setCreatingNote(true);
      },
      handleCloseCreateNote = (): void => {
        signal.setCreatingNote(false);
      },
      handleCreateNoteSaved = (): void => {
        signal.setCreatingNote(false);
        base.notesData.reload();
      };
    return { handleAddNote, handleCloseCreateNote, handleCreateNoteSaved };
  },
  useAllNotesCreateOverlay = function useAllNotesCreateOverlay(
    base: QueryBase,
    editorReferences: EditorReferences,
  ): CreateOverlay {
    const signal = useCreateNoteSignal(editorReferences),
      handlers = useAllNotesCreateHandlers(base, signal);
    return { ...signal, ...handlers };
  },
  confirmDiscardChanges = function confirmDiscardChanges(
    confirmation: Confirmation,
    onDiscard: () => void,
  ): void {
    void confirmation.confirm(discardChangesOptions).then((confirmed) => {
      if (confirmed) {
        onDiscard();
      }
    });
  },
  useAllNotesEditTarget = function useAllNotesEditTarget(
    editorReferences: EditorReferences,
  ): EditTargetState {
    const [editingNote, setEditingNote] = createSignal<
        EditTarget | undefined
      >(),
      closeEditNote = function closeEditNote(): void {
        editorReferences.clearImagePreviewOpen();
        setEditingNote(undefined);
      },
      openEditNote = function openEditNote(target: EditTarget): void {
        editorReferences.clearImagePreviewOpen();
        setEditingNote(target);
      };
    return { closeEditNote, editingNote, openEditNote };
  },
  useAllNotesEditGuard = function useAllNotesEditGuard(
    confirmation: Confirmation,
    editorReferences: EditorReferences,
    targetState: EditTargetState,
  ): EditGuard {
    const isConfirmOpen = (): boolean => confirmation.isOpen,
      guardEditNoteExit = function guardEditNoteExit(): void {
        if (confirmation.isOpen) {
          return;
        }
        if (!editorReferences.isEditorDirty()) {
          targetState.closeEditNote();
          return;
        }
        confirmDiscardChanges(confirmation, targetState.closeEditNote);
      };
    return { guardEditNoteExit, isConfirmOpen };
  },
  useAllNotesEditState = function useAllNotesEditState(
    confirmation: Confirmation,
    editorReferences: EditorReferences,
  ): EditState {
    const targetState = useAllNotesEditTarget(editorReferences),
      guard = useAllNotesEditGuard(confirmation, editorReferences, targetState);
    return { ...targetState, ...guard };
  },
  useAllNotesEditNoteHandler = function useAllNotesEditNoteHandler(
    base: QueryBase,
    editState: EditState,
  ): Pick<EditHandlers, "handleEditNote"> {
    return {
      handleEditNote: function handleEditNote(noteId): void {
        const note = base.notesData
          .notes()
          .find((entry) => entry.id === noteId);
        if (!note) {
          return;
        }
        editState.openEditNote({
          collectionId: note.collection_id,
          id: noteId,
        });
      },
    };
  },
  useAllNotesEditNoteSavedHandler = function useAllNotesEditNoteSavedHandler(
    base: QueryBase,
    toast: Toast,
    editState: EditState,
  ): Pick<EditHandlers, "handleEditNoteSaved"> {
    return {
      handleEditNoteSaved: function handleEditNoteSaved(result): void {
        if (result.intent !== "stay") {
          editState.closeEditNote();
          toast?.show("Note saved", "success");
        }
        base.notesData.reload();
      },
    };
  },
  useAllNotesEditHandlers = function useAllNotesEditHandlers(
    base: QueryBase,
    toast: Toast,
    editState: EditState,
  ): EditHandlers {
    const noteHandler = useAllNotesEditNoteHandler(base, editState),
      savedHandler = useAllNotesEditNoteSavedHandler(base, toast, editState);
    return { ...noteHandler, ...savedHandler };
  },
  allNotesScreenEditorsModule = {
    useAllNotesCreateOverlay,
    useAllNotesEditHandlers,
    useAllNotesEditState,
    useAllNotesEditorReferences,
  };

export default allNotesScreenEditorsModule;
