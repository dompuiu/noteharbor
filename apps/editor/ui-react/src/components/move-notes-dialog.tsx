import { type RefObject, useEffect, useId, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import type { PositionMode } from "../lib/note-form";
import apiModule from "../lib/api";
import chooseLazy from "../lib/choose-lazy";
import collectionPositionFieldsModule from "./collection-position-fields";
import routesModule from "../lib/routes";
import useFocusTrap from "../lib/use-focus-trap";
import { useNavigate } from "react-router-dom";
import useWindowShortcuts from "../lib/use-window-shortcuts";

interface MoveNotesDialogProperties {
  collections: DomainTypes.Collection[];
  currentCollectionId: number;
  noteIds: number[];
  onClose: () => void;
  onMoved?: (destinationCollectionId: number, movedCount: number) => void;
  onStayed?: (message: string | undefined, movedIds: number[]) => void;
}

interface UseMoveNotesTargetOptions {
  destinationCollectionId: number | undefined;
  noteIds: number[];
  requestKey: string;
  sameCollection: boolean;
  setError: (message: string) => void;
  setPositionReferenceId: (id: number | undefined) => void;
}

interface MoveNotesDialogFormProperties {
  cancelRef: RefObject<HTMLButtonElement | null>;
  collections: DomainTypes.Collection[];
  currentCollectionId: number;
  emptyPositionMessage: string;
  error: string;
  onCollectionChange: (collectionId: number) => void;
  onClose: () => void;
  onMove: () => Promise<void>;
  onPositionModeChange: (mode: PositionMode) => void;
  onPositionReferenceChange: (id: number | undefined) => void;
  onShowCollectionAfterChange: (isShow: boolean) => void;
  positionInvalid: boolean;
  positionMode: PositionMode;
  positionNotes: DomainTypes.Note[];
  positionReferenceId: number | undefined;
  saving: boolean;
  selectedCollectionId: number | undefined;
  showCollectionAfter: boolean;
}

const { CollectionPositionFields, needsPositionReference } =
    collectionPositionFieldsModule,
  { getNotes, moveNotes } = apiModule,
  { CATALOG_ROUTES } = routesModule,
  errorMessage = function errorMessage(error: unknown): string {
    if (Error.isError(error)) {
      return error.message;
    }
    return String(error);
  },
  // The Table screen's one way of moving notes to another collection: the bulk
  // Bar and a row's actions menu both open it. It always calls the scoped bulk
  // Endpoint (one note travels as a list of one), so the row menu and the bulk
  // Bar move notes through the same all-or-nothing path.
  firstOtherCollection = function firstOtherCollection(
    collections: DomainTypes.Collection[],
    currentCollectionId: number,
  ): DomainTypes.Collection | undefined {
    return (
      collections.find((collection) => collection.id !== currentCollectionId) ??
      collections.at(0)
    );
  },
  resolveEmptyPositionMessage = function resolveEmptyPositionMessage(
    noteCount: number,
  ): string {
    if (noteCount === 1) {
      return "This note will be the only one in the destination collection.";
    }
    return "These notes will be the only ones in the destination collection.";
  },
  resolveSubmitLabel = function resolveSubmitLabel(isSaving: boolean): string {
    if (isSaving) {
      return "Moving...";
    }
    return "Move";
  },
  resolveMovedMessage = function resolveMovedMessage(
    noteCount: number,
    collectionName: string,
  ): string {
    if (noteCount === 1) {
      return `Moved to ${collectionName}.`;
    }
    return `Moved ${noteCount} notes to ${collectionName}.`;
  },
  useMoveNotesTarget = function useMoveNotesTarget({
    destinationCollectionId,
    noteIds,
    requestKey,
    sameCollection,
    setError,
    setPositionReferenceId,
  }: UseMoveNotesTargetOptions) {
    const targetRequestReference = useRef(0),
      [targetNotes, setTargetNotes] = useState<DomainTypes.Note[]>([]),
      [preparedRequestKey, setPreparedRequestKey] = useState<
        string | undefined
      >();
    if (preparedRequestKey !== requestKey) {
      setPreparedRequestKey(requestKey);
      setPositionReferenceId(undefined);
      setError("");
      if (destinationCollectionId == undefined || sameCollection) {
        setTargetNotes([]);
      }
    }

    useEffect(() => {
      const requestId = ++targetRequestReference.current;

      if (destinationCollectionId == undefined || sameCollection) {
        return () => {
          targetRequestReference.current += 1;
        };
      }

      {
        const applyTargetNotes = function applyTargetNotes(
            payload: Awaited<ReturnType<typeof getNotes>>,
          ): void {
            if (requestId !== targetRequestReference.current) {
              return;
            }

            const movingIds = new Set(noteIds);
            setTargetNotes(
              ((payload.notes as DomainTypes.Note[] | undefined) ?? []).filter(
                (note) => !movingIds.has(note.id),
              ),
            );
          },
          loadTargetNotes = async function loadTargetNotes(): Promise<void> {
            try {
              applyTargetNotes(await getNotes(destinationCollectionId));
            } catch (fetchError: unknown) {
              if (requestId === targetRequestReference.current) {
                setError(errorMessage(fetchError));
              }
            }
          };
        void loadTargetNotes();
      }

      return () => {
        targetRequestReference.current += 1;
      };
    }, [destinationCollectionId, noteIds, sameCollection, setError]);

    return { targetNotes };
  },
  MoveNotesDialogForm = function MoveNotesDialogForm({
    cancelRef,
    collections,
    currentCollectionId,
    emptyPositionMessage,
    error,
    onCollectionChange,
    onClose,
    onMove,
    onPositionModeChange,
    onPositionReferenceChange,
    onShowCollectionAfterChange,
    positionInvalid,
    positionMode,
    positionNotes,
    positionReferenceId,
    saving,
    selectedCollectionId,
    showCollectionAfter,
  }: MoveNotesDialogFormProperties) {
    return (
      <form
        className="move-dialog-form"
        onSubmit={(event) => {
          event.preventDefault();
          void onMove();
        }}
      >
        <CollectionPositionFields
          collections={collections}
          currentCollectionId={currentCollectionId}
          emptyPositionMessage={emptyPositionMessage}
          onCollectionChange={onCollectionChange}
          onPositionModeChange={onPositionModeChange}
          onPositionReferenceChange={onPositionReferenceChange}
          onShowCollectionAfterChange={onShowCollectionAfterChange}
          positionMode={positionMode}
          positionNotes={positionNotes}
          positionReferenceId={positionReferenceId}
          selectedCollectionId={selectedCollectionId}
          showAfterAction="moving"
          showCollectionAfter={showCollectionAfter}
        />
        {Boolean(error) && <p className="error-text">{error}</p>}
        <MoveNotesDialogActions
          cancelRef={cancelRef}
          onClose={onClose}
          positionInvalid={positionInvalid}
          saving={saving}
        />
      </form>
    );
  },
  MoveNotesDialogActions = function MoveNotesDialogActions({
    cancelRef,
    onClose,
    positionInvalid,
    saving,
  }: {
    cancelRef: RefObject<HTMLButtonElement | null>;
    onClose: () => void;
    positionInvalid: boolean;
    saving: boolean;
  }) {
    return (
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
          {resolveSubmitLabel(saving)}
        </button>
      </div>
    );
  },
  MoveNotesDialog = function MoveNotesDialog({
    collections,
    currentCollectionId,
    noteIds,
    onClose,
    onMoved,
    onStayed,
  }: MoveNotesDialogProperties) {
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
        positionReferenceId == undefined,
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
        ) {
          setDestinationCollectionId(collectionId);
          setPositionMode("end");
        },
        finishMove = function finishMove(collectionId: number) {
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
        executeMove = async function executeMove(collectionId: number) {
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
        handleMove = async function handleMove() {
          if (saving) {
            return;
          }

          setError("");

          // Moving to the collection the notes already live in is a no-op: no
          // Request, no toast and no navigation, only the selection clears.
          if (isSameCollection || destinationCollectionId == undefined) {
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
