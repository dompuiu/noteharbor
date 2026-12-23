import type DomainTypes from "../types/domain";
import type { SaveSuccessResult } from "../lib/note-form";
import allNotesColumnsModule from "../lib/all-notes-columns";
import type useAllNotesScreenData from "./use-all-notes-screen-data";
import { useCallback } from "react";

const { allNotesColumns, hideableAllNotesColumnKeys } = allNotesColumnsModule,
  useAllNotesScreenActions = function useAllNotesScreenActions(
    data: Readonly<ReturnType<typeof useAllNotesScreenData>>,
  ): {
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
  } {
    const {
        collectionsError,
        conditions,
        confirm,
        confirmOpen,
        editorDirtyReference,
        reload,
        refreshCollections,
        route,
        setCreatingNote,
        setEditingNote,
        setImagePreviewOpen,
        setSavedSort,
        setVisibleColumnKeys,
        slideshowNotes,
        sortKey,
        toastHostReference,
        visibleColumnKeys,
        visibleNotes,
      } = data,
      handleCloseEditNote = useCallback(() => {
        setImagePreviewOpen(false);
        setEditingNote(undefined);
      }, [setEditingNote, setImagePreviewOpen]),
      guardEditNoteExit = useCallback(
        (action: () => void) => {
          if (confirmOpen) {
            return;
          }

          if (!editorDirtyReference.current) {
            action();
            return;
          }

          void confirm({
            body: "Your changes will be lost.",
            cancelLabel: "Keep editing",
            confirmLabel: "Discard",
            title: "Discard changes?",
          }).then((isConfirmed: boolean) => {
            if (isConfirmed) {
              action();
            }
          });
        },
        [confirm, confirmOpen, editorDirtyReference],
      );

    {
      const dropHiddenColumnFilters = function dropHiddenColumnFilters(
          key: string,
        ): void {
          if (conditions.every((condition) => condition.field !== key)) {
            return;
          }

          // A hidden column must not keep hiding rows: drop its chips with it.
          route.handleConditionsChange((current) =>
            current.filter((condition) => condition.field !== key),
          );
        },
        fallbackColumnSort = function fallbackColumnSort(key: string): void {
          if (sortKey !== key) {
            return;
          }

          // The sorted column is about to disappear: fall back to the screen's
          // Default collection order so the active sort always names a header.
          setSavedSort({ sortDirection: "asc", sortKey: undefined });
          route.clearSortParam();
        },
        hideVisibleColumn = function hideVisibleColumn(key: string): void {
          const remaining = visibleColumnKeys.filter(
            (currentKey) => currentKey !== key,
          );

          if (remaining.length === 0) {
            return;
          }

          dropHiddenColumnFilters(key);
          fallbackColumnSort(key);
          setVisibleColumnKeys(remaining);
        },
        handleToggleColumn = function handleToggleColumn(key: string): void {
          const column = allNotesColumns.find((entry) => entry.key === key);

          if (column?.hideable !== true) {
            return;
          }

          if (!visibleColumnKeys.includes(key)) {
            const restoredColumns = hideableAllNotesColumnKeys.filter(
              (currentKey) =>
                currentKey === key || visibleColumnKeys.includes(currentKey),
            );

            setVisibleColumnKeys(restoredColumns);
            return;
          }

          hideVisibleColumn(key);
        },
        handleOpenNote = function handleOpenNote(note: DomainTypes.Note): void {
          route.openSlideshow(note.id);
        },
        handleAddNote = function handleAddNote(): void {
          setImagePreviewOpen(false);
          setCreatingNote(true);
        },
        handleCloseCreateNote = function handleCloseCreateNote(): void {
          setImagePreviewOpen(false);
          setCreatingNote(false);
        },
        handleEditNote = function handleEditNote(noteId: number): void {
          const note =
            slideshowNotes.find((entry) => entry.id === noteId) ??
            visibleNotes.find((entry) => entry.id === noteId);

          if (!note) {
            return;
          }

          setImagePreviewOpen(false);
          setEditingNote({ collectionId: note.collection_id, id: noteId });
        },
        handleEditNoteSaved = function handleEditNoteSaved({
          intent,
        }: SaveSuccessResult): void {
          if (intent !== "stay") {
            handleCloseEditNote();
            toastHostReference?.current?.show("Note saved", "success");
          }

          reload();
        },
        handleCreateNoteSaved = function handleCreateNoteSaved(): void {
          setImagePreviewOpen(false);
          setCreatingNote(false);
          reload();
        },
        handleRetry = async function handleRetry(): Promise<void> {
          if (collectionsError) {
            await refreshCollections();
            return;
          }

          reload();
        };

      return {
        guardEditNoteExit,
        handleAddNote,
        handleCloseCreateNote,
        handleCloseEditNote,
        handleCreateNoteSaved,
        handleEditNote,
        handleEditNoteSaved,
        handleOpenNote,
        handleRetry,
        handleToggleColumn,
      };
    }
  };

export default useAllNotesScreenActions;
