import type { Collection, Note } from "../types/domain";
import {
  CollectionPositionFields,
  needsPositionReference,
} from "./CollectionPositionFields";
import { getNotes, moveNotes } from "../lib/api";
import { useEffect, useId, useRef, useState } from "react";
import { CATALOG_ROUTES } from "../lib/routes";
import type { PositionMode } from "./CollectionPositionFields";
import { chooseLazy } from "../lib/chooseLazy";
import { useFocusTrap } from "../lib/useFocusTrap";
import { useNavigate } from "react-router-dom";
import { useWindowShortcuts } from "../lib/useWindowShortcuts";

interface MoveNotesDialogProps {
  collections: Collection[];
  currentCollectionId: number;
  noteIds: number[];
  onClose: () => void;
  onMoved?: (destinationCollectionId: number, movedCount: number) => void;
  onStayed?: (message: string | undefined, movedIds: number[]) => void;
}

const errorMessage = function errorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    return String(error);
  },
  // The Table screen's one way of moving notes to another collection: the bulk
  // Bar and a row's actions menu both open it. It always calls the scoped bulk
  // Endpoint (one note travels as a list of one), so the row menu and the bulk
  // Bar move notes through the same all-or-nothing path.
  firstOtherCollection = function firstOtherCollection(
    collections: Collection[],
    currentCollectionId: number,
  ): Collection | undefined {
    return (
      collections.find((collection) => collection.id !== currentCollectionId) ??
      (collections[0] as Collection | undefined) ??
      undefined
    );
  },
  MoveNotesDialog = function MoveNotesDialog({
    collections,
    currentCollectionId,
    noteIds,
    onClose,
    onMoved,
    onStayed,
  }: MoveNotesDialogProps) {
    const navigate = useNavigate(),
      titleId = useId(),
      cancelRef = useRef<HTMLButtonElement>(null),
      dialogRef = useRef<HTMLDivElement>(null),
      targetRequestRef = useRef(0),
      initialTarget = firstOtherCollection(collections, currentCollectionId),
      [destinationCollectionId, setDestinationCollectionId] = useState<
        number | undefined
      >(initialTarget?.id ?? undefined),
      [positionMode, setPositionMode] = useState<PositionMode>("end"),
      [positionReferenceId, setPositionReferenceId] = useState<
        number | undefined
      >(undefined),
      [showCollectionAfter, setShowCollectionAfter] = useState(true),
      [targetNotes, setTargetNotes] = useState<Note[]>([]),
      [saving, setSaving] = useState(false),
      [error, setError] = useState(""),
      targetCollection =
        collections.find(
          (collection) => collection.id === destinationCollectionId,
        ) ?? undefined,
      sameCollection = destinationCollectionId === currentCollectionId,
      positionInvalid =
        needsPositionReference(positionMode) &&
        positionReferenceId == undefined,
      title = chooseLazy(
        noteIds.length === 1,
        () => "Move note",
        () => `Move ${noteIds.length} notes`,
      ),
      // The position picker names notes in the destination, so a collection change
      // Loads that collection's list. The source collection needs none: choosing
      // It is the no-op the dialog closes on.
      requestKey = `${destinationCollectionId ?? "none"}:${chooseLazy(
        sameCollection,
        () => "same",
        () => "other",
      )}:${noteIds.join(",")}`,
      [preparedRequestKey, setPreparedRequestKey] = useState<
        string | undefined
      >(undefined);
    if (preparedRequestKey !== requestKey) {
      setPreparedRequestKey(requestKey);
      setPositionReferenceId(undefined);
      setError("");
      if (destinationCollectionId == undefined || sameCollection) {
        setTargetNotes([]);
      }
    }

    useEffect(() => {
      const requestId = ++targetRequestRef.current;

      if (destinationCollectionId == undefined || sameCollection) {
        return () => {
          targetRequestRef.current += 1;
        };
      }

      getNotes(destinationCollectionId)
        .then((payload) => {
          if (requestId !== targetRequestRef.current) {
            return;
          }

          const movingIds = new Set(noteIds);
          setTargetNotes(
            ((payload.notes as Note[] | undefined) ?? []).filter(
              (note) => !movingIds.has(note.id),
            ),
          );
        })
        .catch((fetchError: unknown) => {
          if (requestId !== targetRequestRef.current) {
            return;
          }

          setError(errorMessage(fetchError));
        });

      return () => {
        targetRequestRef.current += 1;
      };
    }, [destinationCollectionId, noteIds, sameCollection]);

    useEffect(() => {
      cancelRef.current?.focus();
    }, []);

    {
      const focusTrap = useFocusTrap(dialogRef, {
        dismissible: !saving,
        onDismiss: onClose,
      });
      useWindowShortcuts([focusTrap]);
    }

    let handleCollectionChange = function handleCollectionChange(
        collectionId: number,
      ) {
        setDestinationCollectionId(collectionId);
        setPositionMode("end");
      },
      handleMove = async function handleMove() {
        if (saving) {
          return;
        }

        setError("");

        // Moving to the collection the notes already live in is a no-op: no
        // Request, no toast and no navigation, only the selection clears.
        if (sameCollection || destinationCollectionId == undefined) {
          onStayed?.(undefined, []);
          onClose();
          return;
        }

        setSaving(true);

        try {
          await moveNotes(
            noteIds,
            currentCollectionId,
            destinationCollectionId,
            {
              mode: positionMode,
              referenceId: positionReferenceId,
            },
          );

          const collectionName = targetCollection?.name ?? "the collection";
          let message;
          if (noteIds.length === 1) {
            message = `Moved to ${collectionName}.`;
          } else {
            message = `Moved ${noteIds.length} notes to ${collectionName}.`;
          }

          // The badge counts a move on both sides: this table drops the rows (its
          // Own list reports that), while the destination's badge only learns about
          // Them here when the table stays put instead of following the move.
          onMoved?.(destinationCollectionId, noteIds.length);

          onClose();

          if (showCollectionAfter) {
            // The destination table shows the moved note and the toast; it opens
            // Fresh because the collection switch owns the filter and view reset.
            void navigate(CATALOG_ROUTES.collection(destinationCollectionId), {
              state: { highlightNoteIds: noteIds, toast: message },
            });
          } else {
            onStayed?.(message, noteIds);
          }
        } catch (moveError: unknown) {
          setError(errorMessage(moveError));
        }
        setSaving(false);
      },
      resolvedEmptyPositionMessage,
      content;

    if (noteIds.length === 1) {
      resolvedEmptyPositionMessage =
        "This note will be the only one in the destination collection.";
    } else {
      resolvedEmptyPositionMessage =
        "These notes will be the only ones in the destination collection.";
    }

    if (saving) {
      content = "Moving...";
    } else {
      content = "Move";
    }
    return (
      <div className="confirm-dialog-overlay" role="presentation">
        <div
          aria-labelledby={titleId}
          aria-modal="true"
          className="confirm-dialog move-dialog"
          ref={dialogRef}
          role="dialog"
        >
          <h2 className="confirm-dialog-title" id={titleId}>
            {title}
          </h2>
          <form
            className="move-dialog-form"
            onSubmit={(event) => {
              event.preventDefault();
              void handleMove();
            }}
          >
            <CollectionPositionFields
              collections={collections}
              currentCollectionId={currentCollectionId}
              emptyPositionMessage={resolvedEmptyPositionMessage}
              onCollectionChange={handleCollectionChange}
              onPositionModeChange={(mode) => {
                setPositionMode(mode);
                setPositionReferenceId(undefined);
              }}
              onPositionReferenceChange={setPositionReferenceId}
              onShowCollectionAfterChange={setShowCollectionAfter}
              positionMode={positionMode}
              positionNotes={targetNotes}
              positionReferenceId={positionReferenceId}
              selectedCollectionId={destinationCollectionId}
              showAfterAction="moving"
              showCollectionAfter={showCollectionAfter}
            />
            {Boolean(error) && <p className="error-text">{error}</p>}
            <div className="confirm-dialog-actions">
              <button
                className="button"
                disabled={saving}
                onClick={onClose}
                ref={cancelRef}
                type="button"
              >
                Cancel
              </button>
              <button
                className="button button-primary"
                disabled={saving || positionInvalid}
                type="submit"
              >
                {content}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  };

export { MoveNotesDialog };
