/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-duplicate-imports, eslint/no-ternary, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/consistent-boolean-name, unicorn-js/try-complexity, unicorn/no-null -- Move dialog owns destination, position, validation, focus, and submit state for one move. */
import {
  Show,
  createEffect,
  createMemo,
  createSignal,
  onSettled,
  untrack,
} from "solid-js";
import { useNavigate } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import type { PositionMode } from "../lib/note-form";
import CollectionPositionFields from "./collection-position-fields";
import apiModule from "../lib/api";
import errorMessage from "../lib/error-message";
import noteFormModule from "../lib/note-form";
import reactiveModule from "../lib/reactive";
import routesModule from "../lib/routes";
import useFocusTrap from "../lib/use-focus-trap";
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

const { moveNotes } = apiModule,
  { needsPositionReference } = noteFormModule,
  { CATALOG_ROUTES } = routesModule,
  { createDomId } = reactiveModule,
  firstOtherCollection = function firstOtherCollection(
    collections: readonly DomainTypes.Collection[],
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
  resolveMovedMessage = function resolveMovedMessage(
    noteCount: number,
    collectionName: string,
  ): string {
    if (noteCount === 1) {
      return `Moved to ${collectionName}.`;
    }
    return `Moved ${noteCount} notes to ${collectionName}.`;
  },
  resolveMoveTitle = function resolveMoveTitle(noteCount: number): string {
    if (noteCount === 1) {
      return "Move note";
    }
    return `Move ${noteCount} notes`;
  },
  MoveNotesDialog = function MoveNotesDialog(
    properties: MoveNotesDialogProperties,
  ): JSX.Element {
    const navigate = useNavigate(),
      titleId = createDomId("move-notes-title"),
      cancelReference: LockedReferenceObject<LockedHTMLButtonElement | null> = {
        current: null,
      },
      dialogReference: { value?: LockedHTMLElement } = {},
      [destinationCollectionId, setDestinationCollectionId] = createSignal<
        number | undefined
      >(
        untrack(() => {
          return firstOtherCollection(
            properties.collections,
            properties.currentCollectionId,
          );
        })?.id,
      ),
      [positionMode, setPositionMode] = createSignal<PositionMode>("end"),
      [positionReferenceId, setPositionReferenceId] = createSignal<
        number | undefined
      >(),
      [showCollectionAfter, setShowCollectionAfter] = createSignal(true),
      [error, setError] = createSignal(""),
      [saving, setSaving] = createSignal(false),
      [targetNotes, setTargetNotes] = createSignal<readonly DomainTypes.Note[]>(
        [],
      ),
      requestReference: LockedReferenceObject<number> = { current: 0 },
      isSameCollection = (): boolean =>
        destinationCollectionId() === properties.currentCollectionId,
      targetCollection = createMemo(() => {
        return properties.collections.find(
          (collection) => collection.id === destinationCollectionId(),
        );
      }),
      positionInvalid = (): boolean => {
        return (
          needsPositionReference(positionMode()) &&
          positionReferenceId() === undefined
        );
      },
      focusTrap = useFocusTrap(dialogReference, {
        dismissible: (): boolean => !saving(),
        onDismiss: (): void => {
          properties.onClose();
        },
      }),
      handleCollectionChange = function handleCollectionChange(
        collectionId: number,
      ): void {
        setDestinationCollectionId(collectionId);
        setPositionMode("end");
        setPositionReferenceId(undefined);
      },
      handlePositionModeChange = function handlePositionModeChange(
        mode: PositionMode,
      ): void {
        setPositionMode(mode);
        setPositionReferenceId(undefined);
      },
      handleMove = async function handleMove(): Promise<void> {
        if (saving()) {
          return;
        }
        setError("");
        const destinationId = destinationCollectionId();
        if (isSameCollection() || destinationId === undefined) {
          properties.onStayed?.(undefined, []);
          properties.onClose();
          return;
        }
        setSaving(true);
        try {
          await moveNotes({
            ids: properties.noteIds,
            position: {
              mode: positionMode(),
              referenceId: positionReferenceId(),
            },
            sourceCollectionId: properties.currentCollectionId,
            targetCollectionId: destinationId,
          });
          const collectionName = targetCollection()?.name ?? "the collection",
            message = resolveMovedMessage(
              properties.noteIds.length,
              collectionName,
            );
          properties.onMoved?.(destinationId, properties.noteIds.length);
          properties.onClose();
          if (showCollectionAfter()) {
            navigate(CATALOG_ROUTES.collection(destinationId), {
              state: {
                highlightNoteIds: properties.noteIds,
                toast: message,
              },
            });
          } else {
            properties.onStayed?.(message, properties.noteIds);
          }
        } catch (moveError: unknown) {
          setError(errorMessage(moveError));
        }
        setSaving(false);
      };

    createEffect(
      () => {
        return {
          destinationId: destinationCollectionId(),
          noteIds: properties.noteIds,
          same: isSameCollection(),
        };
      },
      (state) => {
        requestReference.current += 1;
        const requestId = requestReference.current;
        setPositionReferenceId(undefined);
        setError("");
        if (state.destinationId === undefined || state.same) {
          setTargetNotes([]);
          return;
        }
        const movingIds = new Set(state.noteIds);
        void apiModule
          .getNotes(state.destinationId)
          .then((payload) => {
            if (requestId === requestReference.current) {
              setTargetNotes(
                payload.notes.filter((note) => !movingIds.has(note.id)),
              );
            }
          })
          .catch((fetchError: unknown) => {
            if (requestId === requestReference.current) {
              setError(errorMessage(fetchError));
            }
          });
      },
    );

    onSettled((): void => {
      cancelReference.current?.focus();
    });

    useWindowShortcuts(() => [focusTrap]);

    return (
      <div class="confirm-dialog-overlay" role="presentation">
        <div
          aria-labelledby={titleId}
          aria-modal="true"
          class="confirm-dialog move-dialog"
          ref={(element: LockedHTMLElement | null): void => {
            dialogReference.value = element ?? undefined;
          }}
          role="dialog"
        >
          <h2 class="confirm-dialog-title" id={titleId}>
            {resolveMoveTitle(properties.noteIds.length)}
          </h2>
          <form
            class="move-dialog-form"
            onSubmit={(event): void => {
              event.preventDefault();
              void handleMove();
            }}
          >
            <CollectionPositionFields
              collections={properties.collections}
              currentCollectionId={properties.currentCollectionId}
              emptyPositionMessage={resolveEmptyPositionMessage(
                properties.noteIds.length,
              )}
              onCollectionChange={handleCollectionChange}
              onPositionModeChange={handlePositionModeChange}
              onPositionReferenceChange={setPositionReferenceId}
              onShowCollectionAfterChange={setShowCollectionAfter}
              positionMode={positionMode()}
              positionNotes={targetNotes()}
              positionReferenceId={positionReferenceId()}
              selectedCollectionId={destinationCollectionId()}
              showAfterAction="moving"
              showCollectionAfter={showCollectionAfter()}
            />
            <Show when={error().length > 0}>
              <p class="error-text" role="alert">
                {error()}
              </p>
            </Show>
            <div class="confirm-dialog-actions">
              <button
                class="button"
                disabled={saving()}
                onClick={(): void => {
                  properties.onClose();
                }}
                ref={(element: LockedHTMLButtonElement | null): void => {
                  cancelReference.current = element;
                }}
                type="button"
              >
                Cancel
              </button>
              <button
                class="button button-primary"
                disabled={saving() || positionInvalid()}
                type="submit"
              >
                {saving() ? "Moving..." : "Move"}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  };

export default MoveNotesDialog;
