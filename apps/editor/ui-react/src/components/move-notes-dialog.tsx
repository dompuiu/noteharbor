import { type JSX, useEffect, useId, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import MoveNotesDialogForm from "./move-notes-dialog-form";
import type { PositionMode } from "../lib/note-form";
import apiModule from "../lib/api";
import chooseLazy from "../lib/choose-lazy";
import collectionPositionFieldsModule from "./collection-position-fields";
import moveNotesTargetModule from "./move-notes-target";
import routesModule from "../lib/routes";
import useFocusTrap from "../lib/use-focus-trap";
import { useNavigate } from "react-router-dom";
import useWindowShortcuts from "../lib/use-window-shortcuts";

interface MoveNotesDialogProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly currentCollectionId: number;
  readonly noteIds: readonly number[];
  readonly onClose: () => void;
  readonly onMoved?: (
    destinationCollectionId: number,
    movedCount: number,
  ) => void;
  readonly onStayed?: (
    message: string | undefined,
    movedIds: readonly number[],
  ) => void;
}

const { needsPositionReference } = collectionPositionFieldsModule,
  { moveNotes } = apiModule,
  { CATALOG_ROUTES } = routesModule,
  {
    errorMessage,
    firstOtherCollection,
    resolveEmptyPositionMessage,
    resolveMovedMessage,
    useMoveNotesTarget,
  } = moveNotesTargetModule,
  MoveNotesDialog = function MoveNotesDialog({
    collections,
    currentCollectionId,
    noteIds,
    onClose,
    onMoved,
    onStayed,
  }: MoveNotesDialogProperties): JSX.Element {
    const navigate = useNavigate(),
      titleId = useId(),
      cancelReference = useRef<HTMLButtonElement>(null),
      dialogReference = useRef<HTMLDivElement>(null),
      initialTarget = firstOtherCollection(collections, currentCollectionId),
      [destinationCollectionId, setDestinationCollectionId] = useState<
        number | undefined
      >(initialTarget?.id ?? undefined),
      [positionMode, setPositionMode] = useState<PositionMode>("end"),
      [positionReferenceId, setPositionReferenceId] = useState<
        number | undefined
      >(),
      [showCollectionAfter, setShowCollectionAfter] = useState(true),
      [saving, setSaving] = useState(false),
      [error, setError] = useState(""),
      targetCollection =
        collections.find(
          (collection) => collection.id === destinationCollectionId,
        ) ?? undefined,
      isSameCollection = destinationCollectionId === currentCollectionId,
      positionInvalid =
        needsPositionReference(positionMode) &&
        positionReferenceId === undefined,
      title = chooseLazy(
        noteIds.length === 1,
        () => "Move note",
        () => `Move ${noteIds.length} notes`,
      ),
      // The position picker names notes in the destination, so a collection
      // Change loads that collection's list. The source collection needs none:
      // Choosing it is the no-op the dialog closes on.
      requestKey = `${destinationCollectionId ?? "none"}:${chooseLazy(
        isSameCollection,
        () => "same",
        () => "other",
      )}:${noteIds.join(",")}`,
      { targetNotes } = useMoveNotesTarget({
        destinationCollectionId,
        noteIds,
        requestKey,
        sameCollection: isSameCollection,
        setError,
        setPositionReferenceId,
      });

    useEffect(() => {
      cancelReference.current?.focus();
    }, []);

    {
      const focusTrap = useFocusTrap(dialogReference, {
        dismissible: !saving,
        onDismiss: onClose,
      });
      useWindowShortcuts([focusTrap]);
    }

    {
      const handleCollectionChange = function handleCollectionChange(
          collectionId: number,
        ): void {
          setDestinationCollectionId(collectionId);
          setPositionMode("end");
        },
        finishMove = function finishMove(collectionId: number): void {
          const collectionName = targetCollection?.name ?? "the collection",
            message = resolveMovedMessage(noteIds.length, collectionName);

          // The badge counts a move on both sides: this table drops the rows (its
          // Own list reports that), while the destination's badge only learns about
          // Them here when the table stays put instead of following the move.
          onMoved?.(collectionId, noteIds.length);

          onClose();

          if (showCollectionAfter) {
            // The destination table shows the moved note and the toast; it opens
            // Fresh because the collection switch owns the filter and view reset.
            void navigate(CATALOG_ROUTES.collection(collectionId), {
              state: { highlightNoteIds: noteIds, toast: message },
            });
          } else {
            onStayed?.(message, noteIds);
          }
        },
        executeMove = async function executeMove(
          collectionId: number,
        ): Promise<void> {
          try {
            await moveNotes({
              ids: noteIds,
              position: {
                mode: positionMode,
                referenceId: positionReferenceId,
              },
              sourceCollectionId: currentCollectionId,
              targetCollectionId: collectionId,
            });

            finishMove(collectionId);
          } catch (moveError: unknown) {
            setError(errorMessage(moveError));
          }
          setSaving(false);
        },
        handleMove = async function handleMove(): Promise<void> {
          if (saving) {
            return;
          }

          setError("");

          // Moving to the collection the notes already live in is a no-op: no
          // Request, no toast and no navigation, only the selection clears.
          if (isSameCollection || destinationCollectionId === undefined) {
            onStayed?.(undefined, []);
            onClose();
            return;
          }

          setSaving(true);
          await executeMove(destinationCollectionId);
        };

      return (
        <div className="confirm-dialog-overlay" role="presentation">
          <div
            aria-labelledby={titleId}
            aria-modal="true"
            className="confirm-dialog move-dialog"
            ref={dialogReference}
            role="dialog"
          >
            <h2 className="confirm-dialog-title" id={titleId}>
              {title}
            </h2>
            <MoveNotesDialogForm
              cancelRef={cancelReference}
              collections={collections}
              currentCollectionId={currentCollectionId}
              emptyPositionMessage={resolveEmptyPositionMessage(noteIds.length)}
              error={error}
              onCollectionChange={handleCollectionChange}
              onClose={onClose}
              onMove={handleMove}
              onPositionModeChange={(mode) => {
                setPositionMode(mode);
                setPositionReferenceId(undefined);
              }}
              onPositionReferenceChange={setPositionReferenceId}
              onShowCollectionAfterChange={setShowCollectionAfter}
              positionInvalid={positionInvalid}
              positionMode={positionMode}
              positionNotes={targetNotes}
              positionReferenceId={positionReferenceId}
              saving={saving}
              selectedCollectionId={destinationCollectionId}
              showCollectionAfter={showCollectionAfter}
            />
          </div>
        </div>
      );
    }
  };

export default MoveNotesDialog;
