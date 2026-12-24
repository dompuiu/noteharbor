import type DomainTypes from "../types/domain";
import type { SaveSuccessResult } from "../lib/note-form";
import allNotesColumnsModule from "../lib/all-notes-columns";
import type useAllNotesScreenData from "./use-all-notes-screen-data";
import { useCallback } from "react";

type ActionsData = Readonly<ReturnType<typeof useAllNotesScreenData>>;

interface AllNotesScreenActions {
  readonly guardEditNoteExit: (action: () => void) => void;
  readonly handleAddNote: () => void;
  readonly handleCloseCreateNote: () => void;
  readonly handleCloseEditNote: () => void;
  readonly handleCreateNoteSaved: () => void;
  readonly handleEditNote: (noteId: number) => void;
  readonly handleEditNoteSaved: (result: SaveSuccessResult) => void;
  readonly handleOpenNote: (note: DomainTypes.Note) => void;
  readonly handleRetry: () => Promise<void>;
  readonly handleToggleColumn: (key: string) => void;
}

interface EditGuardOptions {
  readonly confirm: ActionsData["confirm"];
  readonly confirmOpen: boolean;
  readonly editorDirtyReference: ActionsData["editorDirtyReference"];
}

interface ActionHandlerBundle {
  readonly handleAddNote: () => void;
  readonly handleCloseCreateNote: () => void;
  readonly handleCreateNoteSaved: () => void;
  readonly handleEditNote: (noteId: number) => void;
  readonly handleEditNoteSaved: (result: SaveSuccessResult) => void;
  readonly handleOpenNote: (note: DomainTypes.Note) => void;
  readonly handleRetry: () => Promise<void>;
  readonly handleToggleColumn: (key: string) => void;
}

const { allNotesColumns, hideableAllNotesColumnKeys } = allNotesColumnsModule,
  DISCARD_CHANGES_OPTIONS = {
    body: "Your changes will be lost.",
    cancelLabel: "Keep editing",
    confirmLabel: "Discard",
    title: "Discard changes?",
  },
  closeEditNote = function closeEditNote(data: ActionsData): void {
    data.setImagePreviewOpen(false);
    data.setEditingNote(undefined);
  },
  runGuardEditNoteExit = function runGuardEditNoteExit(
    options: EditGuardOptions,
    action: () => void,
  ): void {
    if (options.confirmOpen) {
      return;
    }
    if (!options.editorDirtyReference.current) {
      action();
      return;
    }
    void options.confirm(DISCARD_CHANGES_OPTIONS).then((isConfirmed) => {
      if (isConfirmed) {
        action();
      }
    });
  },
  dropHiddenColumnFilters = function dropHiddenColumnFilters(
    data: ActionsData,
    key: string,
  ): void {
    if (data.conditions.every((condition) => condition.field !== key)) {
      return;
    }
    // A hidden column must not keep hiding rows: drop its chips with it.
    data.route.handleConditionsChange((current) =>
      current.filter((condition) => condition.field !== key),
    );
  },
  fallbackColumnSort = function fallbackColumnSort(
    data: ActionsData,
    key: string,
  ): void {
    if (data.sortKey !== key) {
      return;
    }
    // The sorted column is about to disappear: fall back to the screen's
    // Default collection order so the active sort always names a header.
    data.setSavedSort({ sortDirection: "asc", sortKey: undefined });
    data.route.clearSortParam();
  },
  hideVisibleColumn = function hideVisibleColumn(
    data: ActionsData,
    key: string,
  ): void {
    const remaining = data.visibleColumnKeys.filter(
      (currentKey) => currentKey !== key,
    );
    if (remaining.length === 0) {
      return;
    }
    dropHiddenColumnFilters(data, key);
    fallbackColumnSort(data, key);
    data.setVisibleColumnKeys(remaining);
  },
  applyColumnToggle = function applyColumnToggle(
    data: ActionsData,
    key: string,
  ): void {
    const column = allNotesColumns.find((entry) => entry.key === key);
    if (column?.hideable !== true) {
      return;
    }
    if (!data.visibleColumnKeys.includes(key)) {
      const restoredColumns = hideableAllNotesColumnKeys.filter(
        (currentKey) =>
          currentKey === key || data.visibleColumnKeys.includes(currentKey),
      );
      data.setVisibleColumnKeys(restoredColumns);
      return;
    }
    hideVisibleColumn(data, key);
  },
  createToggleColumnHandler = function createToggleColumnHandler(
    data: ActionsData,
  ): (key: string) => void {
    return (key): void => {
      applyColumnToggle(data, key);
    };
  },
  createOpenNoteHandler = function createOpenNoteHandler(
    data: ActionsData,
  ): (note: DomainTypes.Note) => void {
    return (note): void => {
      data.route.openSlideshow(note.id);
    };
  },
  createAddNoteHandler = function createAddNoteHandler(
    data: ActionsData,
  ): () => void {
    return (): void => {
      data.setImagePreviewOpen(false);
      data.setCreatingNote(true);
    };
  },
  createCloseCreateNoteHandler = function createCloseCreateNoteHandler(
    data: ActionsData,
  ): () => void {
    return (): void => {
      data.setImagePreviewOpen(false);
      data.setCreatingNote(false);
    };
  },
  createEditNoteHandler = function createEditNoteHandler(
    data: ActionsData,
  ): (noteId: number) => void {
    return (noteId): void => {
      const note =
        data.slideshowNotes.find((entry) => entry.id === noteId) ??
        data.visibleNotes.find((entry) => entry.id === noteId);
      if (!note) {
        return;
      }
      data.setImagePreviewOpen(false);
      data.setEditingNote({ collectionId: note.collection_id, id: noteId });
    };
  },
  createEditNoteSavedHandler = function createEditNoteSavedHandler(
    data: ActionsData,
  ): (result: SaveSuccessResult) => void {
    return ({ intent }: SaveSuccessResult): void => {
      if (intent !== "stay") {
        closeEditNote(data);
        data.toastHostReference?.current?.show("Note saved", "success");
      }
      data.reload();
    };
  },
  createCreateNoteSavedHandler = function createCreateNoteSavedHandler(
    data: ActionsData,
  ): () => void {
    return (): void => {
      data.setImagePreviewOpen(false);
      data.setCreatingNote(false);
      data.reload();
    };
  },
  createRetryHandler = function createRetryHandler(
    data: ActionsData,
  ): () => Promise<void> {
    return async (): Promise<void> => {
      if (data.collectionsError) {
        await data.refreshCollections();
        return;
      }
      data.reload();
    };
  },
  createAllNotesScreenActionHandlers =
    function createAllNotesScreenActionHandlers(
      data: ActionsData,
    ): ActionHandlerBundle {
      return {
        handleAddNote: createAddNoteHandler(data),
        handleCloseCreateNote: createCloseCreateNoteHandler(data),
        handleCreateNoteSaved: createCreateNoteSavedHandler(data),
        handleEditNote: createEditNoteHandler(data),
        handleEditNoteSaved: createEditNoteSavedHandler(data),
        handleOpenNote: createOpenNoteHandler(data),
        handleRetry: createRetryHandler(data),
        handleToggleColumn: createToggleColumnHandler(data),
      };
    },
  useCloseEditNoteHandler = function useCloseEditNoteHandler(
    data: ActionsData,
  ): () => void {
    const { setEditingNote, setImagePreviewOpen } = data;
    return useCallback((): void => {
      setImagePreviewOpen(false);
      setEditingNote(undefined);
    }, [setEditingNote, setImagePreviewOpen]);
  },
  useEditNoteExitGuard = function useEditNoteExitGuard(
    data: ActionsData,
  ): (action: () => void) => void {
    const { confirm, confirmOpen, editorDirtyReference } = data;
    return useCallback(
      (action: () => void): void => {
        runGuardEditNoteExit(
          { confirm, confirmOpen, editorDirtyReference },
          action,
        );
      },
      [confirm, confirmOpen, editorDirtyReference],
    );
  },
  useAllNotesScreenActions: (data: ActionsData) => AllNotesScreenActions =
    function useAllNotesScreenActions(
      data: ActionsData,
    ): AllNotesScreenActions {
      const handleCloseEditNote = useCloseEditNoteHandler(data),
        guardEditNoteExit = useEditNoteExitGuard(data);
      return {
        ...createAllNotesScreenActionHandlers(data),
        guardEditNoteExit,
        handleCloseEditNote,
      };
    },
  actionsModelModule = { useAllNotesScreenActions };

export default actionsModelModule;
