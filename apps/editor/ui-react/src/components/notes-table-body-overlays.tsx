import BulkOwnershipPanel from "./bulk-ownership-panel";
import BulkTagPanel from "./bulk-tag-panel";
import type { JSX } from "react";
import MoveNotesDialog from "./move-notes-dialog";
import type NotesTableBodyModels from "./notes-table-body-models";
import type UiTypes from "../types/ui";
import toastModule from "./toast";

interface NotesTableBodyOverlaysProperties {
  readonly actionError: string;
  readonly collectionsError: string;
  readonly localToastRef: LockedReferenceObject<UiTypes.ToastHandle | null>;
  readonly move: NotesTableBodyModels["move"] | undefined;
  readonly panels: NotesTableBodyModels["panels"];
  readonly showLocalToastHost: boolean;
}

const { ToastHost } = toastModule,
  NotesTableBodyOverlays = function NotesTableBodyOverlays({
    actionError,
    collectionsError,
    localToastRef,
    move,
    panels,
    showLocalToastHost,
  }: NotesTableBodyOverlaysProperties): JSX.Element {
    return (
      <>
        {Boolean(collectionsError) && (
          <p className="error-text" role="alert">
            {collectionsError}
          </p>
        )}
        {Boolean(actionError) && (
          <p className="error-text" role="alert">
            {actionError}
          </p>
        )}
        {showLocalToastHost && <ToastHost toastRef={localToastRef} />}

        {move && move.currentCollectionId !== undefined && (
          <MoveNotesDialog
            collections={move.collections}
            currentCollectionId={move.currentCollectionId}
            noteIds={move.noteIds}
            onClose={move.onClose}
            onMoved={move.onMoved}
            onStayed={move.onStayed}
          />
        )}

        {panels.ownershipOpen && panels.selectedNotes.length > 0 && (
          <BulkOwnershipPanel
            anchorRef={panels.bulkBarRef}
            error={panels.ownershipError}
            notes={panels.selectedNotes}
            onApply={(isOwned) => {
              void panels.onApplyOwnership(isOwned);
            }}
            onClose={panels.onCloseOwnership}
            saving={panels.ownershipSaving}
          />
        )}

        {panels.tagsOpen && panels.selectedNotes.length > 0 && (
          <BulkTagPanel
            anchorRef={panels.bulkBarRef}
            error={panels.tagsError}
            notes={panels.selectedNotes}
            onApply={(change) => {
              void panels.onApplyTags(change);
            }}
            onClearAll={(tagNames) => {
              void panels.onClearAllTags(tagNames);
            }}
            onClose={panels.onCloseTags}
            saving={panels.tagsSaving}
            vocabulary={panels.tagVocabulary}
            vocabularyError={panels.tagVocabularyError}
            vocabularyLoading={panels.tagVocabularyLoading}
          />
        )}
      </>
    );
  };

export default NotesTableBodyOverlays;
