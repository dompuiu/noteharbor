import type AllNotesScreenTypes from "../lib/all-notes-screen-types";
import type DomainTypes from "../types/domain";
import type allNotesScreenMoveModule from "./all-notes-screen-move";
import type allNotesScreenQueryModule from "./all-notes-screen-query";
import apiModule from "../lib/api";
import copyNoteDetailsModule from "../lib/copy-note-details";
import errorMessage from "../lib/error-message";
import noteDeletionConfirmModule from "../lib/table-note-deletion-confirm";

type QueryBase = ReturnType<
  typeof allNotesScreenQueryModule.useAllNotesQueryBase
>;
type ScreenServices = ReturnType<
  typeof allNotesScreenQueryModule.useAllNotesScreenServices
>;
type Toast = ScreenServices["toast"];
type Confirmation = AllNotesScreenTypes["ConfirmationController"];
type MoveState = ReturnType<
  typeof allNotesScreenMoveModule.useAllNotesMoveState
>;

interface NoteActions {
  readonly handleCopyNote: (note: DomainTypes.Note) => void;
  readonly handleDeleteNote: (noteId: number) => void;
  readonly handleMoveNote: (noteId: number) => void;
  readonly handleOpenNote: (note: DomainTypes.Note) => void;
  readonly handleRetry: () => void;
}

const { deleteNote } = apiModule,
  { copyNoteDetails } = copyNoteDetailsModule,
  { singleDeleteConfirmationOptions } = noteDeletionConfirmModule,
  useAllNotesCopyHandler = function useAllNotesCopyHandler(
    toast: Toast,
  ): (note: DomainTypes.Note) => void {
    return function handleCopyNote(note): void {
      void copyNoteDetails(note)
        .then(() => {
          toast?.show("Note details copied", "success");
        })
        .catch((error: unknown) => {
          toast?.show(errorMessage(error), "danger");
        });
    };
  },
  deleteNoteAfterConfirm = function deleteNoteAfterConfirm(
    note: DomainTypes.Note,
    reload: () => void,
    toast: Toast,
  ): void {
    void deleteNote(note.id, note.collection_id)
      .then(() => {
        toast?.show("Note deleted");
        reload();
      })
      .catch((error: unknown) => {
        toast?.show(errorMessage(error), "danger");
      });
  },
  confirmDeleteNote = function confirmDeleteNote(
    note: DomainTypes.Note,
    confirmation: Confirmation,
    onConfirmed: () => void,
  ): void {
    void confirmation
      .confirm({
        ...singleDeleteConfirmationOptions(note, note.id),
        cancelLabel: "Cancel",
      })
      .then((confirmed) => {
        if (confirmed) {
          onConfirmed();
        }
      });
  },
  useAllNotesDeleteHandler = function useAllNotesDeleteHandler(
    base: QueryBase,
    confirmation: Confirmation,
    toast: Toast,
  ): (noteId: number) => void {
    return function handleDeleteNote(noteId): void {
      const note = base.notesData.notes().find((entry) => entry.id === noteId);
      if (!note) {
        return;
      }
      confirmDeleteNote(note, confirmation, (): void => {
        deleteNoteAfterConfirm(note, base.notesData.reload, toast);
      });
    };
  },
  useAllNotesOpenHandler = function useAllNotesOpenHandler(
    base: QueryBase,
  ): (note: DomainTypes.Note) => void {
    return function handleOpenNote(note): void {
      base.persisted.route.openSlideshow(note.id);
    };
  },
  useAllNotesRetryHandler = function useAllNotesRetryHandler(
    base: QueryBase,
  ): () => void {
    return function handleRetry(): void {
      if (base.collections.collectionsError) {
        void base.collections.refreshCollections();
        return;
      }
      base.notesData.reload();
    };
  },
  useAllNotesMoveNoteHandler = function useAllNotesMoveNoteHandler(
    base: QueryBase,
    moveState: MoveState,
  ): (noteId: number) => void {
    return function handleMoveNote(noteId): void {
      const note = base.notesData.notes().find((entry) => entry.id === noteId);
      if (!note) {
        return;
      }
      moveState.openMoveNote({ collectionId: note.collection_id, noteId });
    };
  },
  useAllNotesClipboardActions = function useAllNotesClipboardActions(
    base: QueryBase,
    services: Readonly<{
      readonly confirmation: Confirmation;
      readonly toast: Toast;
    }>,
  ): Pick<NoteActions, "handleCopyNote" | "handleDeleteNote"> {
    const handleCopyNote = useAllNotesCopyHandler(services.toast),
      handleDeleteNote = useAllNotesDeleteHandler(
        base,
        services.confirmation,
        services.toast,
      );
    return { handleCopyNote, handleDeleteNote };
  },
  useAllNotesNavigationActions = function useAllNotesNavigationActions(
    base: QueryBase,
    moveState: MoveState,
  ): Pick<NoteActions, "handleMoveNote" | "handleOpenNote" | "handleRetry"> {
    const handleMoveNote = useAllNotesMoveNoteHandler(base, moveState),
      handleOpenNote = useAllNotesOpenHandler(base),
      handleRetry = useAllNotesRetryHandler(base);
    return { handleMoveNote, handleOpenNote, handleRetry };
  },
  useAllNotesScreenActions = function useAllNotesScreenActions(
    base: QueryBase,
    services: Readonly<{
      readonly confirmation: Confirmation;
      readonly toast: Toast;
    }>,
    moveState: MoveState,
  ): NoteActions {
    const clipboard = useAllNotesClipboardActions(base, services),
      navigation = useAllNotesNavigationActions(base, moveState);
    return { ...clipboard, ...navigation };
  },
  allNotesScreenActionsModule = {
    useAllNotesScreenActions,
  };

export default allNotesScreenActionsModule;
