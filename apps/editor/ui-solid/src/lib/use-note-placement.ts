/* oxlint-disable eslint/arrow-body-style, eslint/func-name-matching, eslint/max-lines, eslint/max-lines-per-function, eslint/one-var, eslint/sort-imports, import/no-named-export, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/consistent-boolean-name -- Destination loading, position state, and target resolution share one placement model. */
import { createEffect, createMemo, createSignal } from "solid-js";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import errorsModule from "./errors";
import noteFormModule, { type PositionMode } from "./note-form";

interface UseNotePlacementOptions {
  readonly collections: readonly DomainTypes.Collection[];
  readonly initialPositionMode: PositionMode;
  readonly initialPositionReferenceId: number | undefined;
  readonly isCreateMode: boolean;
  readonly noteId: number | string | undefined;
  readonly selectedCollectionId: number | undefined;
  readonly setError: (message: string) => void;
  readonly setSuggestions: (tags: readonly string[]) => void;
}
interface NotePlacementModel {
  readonly captionCollection: DomainTypes.Collection | undefined;
  readonly destinationCollectionId: number | undefined;
  readonly destinationDiffers: boolean;
  readonly destinationNotesError: string;
  readonly destinationNotesLoading: boolean;
  readonly handleDestinationCollectionChange: (
    rawCollectionId: string | number,
  ) => void;
  readonly handlePositionModeChange: (mode: PositionMode) => void;
  readonly hasTargetCollection: boolean;
  readonly movingToDifferentCollection: boolean;
  readonly otherNotes: readonly DomainTypes.Note[];
  readonly positionInvalid: boolean;
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly reset: () => void;
  readonly setAllNotes: (notes: readonly DomainTypes.Note[]) => void;
  readonly setPositionReferenceId: (id: number | undefined) => void;
  readonly setShowCollectionAfterSave: (isChecked: boolean) => void;
  readonly showCollectionAfterSave: boolean;
  readonly targetCollection: DomainTypes.Collection | undefined;
  readonly targetCollectionId: number | undefined;
}

const { getNotes, getTags } = apiModule,
  { isCollectionId, isEmptyNoteId, needsPositionReference } = noteFormModule,
  DESTINATION_NOTES_ERROR_MESSAGE = "Could not load this collection’s notes.",
  initialPositionModeFor = function initialPositionModeFor(
    options: UseNotePlacementOptions,
  ): PositionMode {
    if (!isEmptyNoteId(options.noteId)) {
      return "keep";
    }
    return options.initialPositionMode;
  },
  initialPositionReferenceIdFor = function initialPositionReferenceIdFor(
    options: UseNotePlacementOptions,
  ): number | undefined {
    if (!isEmptyNoteId(options.noteId)) {
      return undefined;
    }
    return options.initialPositionReferenceId;
  },
  useNotePlacement = function useNotePlacement(
    options: UseNotePlacementOptions,
  ): NotePlacementModel {
    const [positionMode, setPositionMode] = createSignal<PositionMode>(
        initialPositionModeFor(options),
      ),
      [positionReferenceId, setPositionReferenceId] = createSignal<
        number | undefined
      >(initialPositionReferenceIdFor(options)),
      [destinationCollectionId, setDestinationCollectionId] = createSignal<
        number | undefined
      >(options.selectedCollectionId),
      [showCollectionAfterSave, setShowCollectionAfterSave] =
        createSignal(true),
      [allNotes, setAllNotes] = createSignal<readonly DomainTypes.Note[]>([]),
      [destinationNotesOverride, setDestinationNotesOverride] = createSignal<
        readonly DomainTypes.Note[] | undefined
      >(),
      [destinationNotesLoading, setDestinationNotesLoading] =
        createSignal(false),
      [destinationNotesError, setDestinationNotesError] = createSignal(""),
      destinationRequestReference: LockedReferenceObject<number> = {
        current: 0,
      },
      isSourceCollectionSelected = (): boolean =>
        isCollectionId(options.selectedCollectionId),
      isCreateMode = (): boolean => options.isCreateMode,
      isCurrentRequest = function isCurrentRequest(requestId: number): boolean {
        return destinationRequestReference.current === requestId;
      },
      resolveTargetCollection = function resolveTargetCollection():
        | DomainTypes.Collection
        | undefined {
        const targetId =
          destinationCollectionId() ?? options.selectedCollectionId;
        return options.collections.find((entry) => entry.id === targetId);
      },
      targetCollectionId = createMemo(
        (): number | undefined =>
          destinationCollectionId() ?? options.selectedCollectionId,
      ),
      targetCollectionMemo = createMemo(resolveTargetCollection),
      captionCollectionMemo = createMemo(
        (): DomainTypes.Collection | undefined => {
          if (isCreateMode()) {
            return targetCollectionMemo();
          }
          return options.collections.find(
            (entry) => entry.id === options.selectedCollectionId,
          );
        },
      ),
      otherNotesMemo = createMemo((): readonly DomainTypes.Note[] => {
        const source = destinationNotesOverride() ?? allNotes();
        return source.filter((note) => note.id !== Number(options.noteId));
      }),
      isPositionInvalid = (): boolean => {
        const needsReference = needsPositionReference(positionMode());
        return needsReference && positionReferenceId() === undefined;
      },
      movingToDifferentCollection = (): boolean => {
        return (
          !isCreateMode() &&
          destinationCollectionId() !== options.selectedCollectionId
        );
      },
      applyDestinationTags = function applyDestinationTags(
        requestId: number,
        tags: readonly string[],
      ): void {
        if (isCurrentRequest(requestId)) {
          options.setSuggestions(tags);
        }
      },
      applyDestinationNotes = function applyDestinationNotes(
        requestId: number,
        notes: readonly DomainTypes.Note[],
      ): void {
        if (isCurrentRequest(requestId)) {
          setDestinationNotesOverride(notes);
        }
      },
      loadDestinationNotes = async function loadDestinationNotes(
        requestId: number,
        nextCollectionId: number,
      ): Promise<void> {
        try {
          const payload = await getNotes(nextCollectionId);
          applyDestinationNotes(requestId, payload.notes);
        } catch (fetchError: unknown) {
          if (!isCurrentRequest(requestId)) {
            return;
          }
          setDestinationNotesError(DESTINATION_NOTES_ERROR_MESSAGE);
          options.setError(errorsModule.errorMessage(fetchError));
        } finally {
          if (isCurrentRequest(requestId)) {
            setDestinationNotesLoading(false);
          }
        }
      },
      loadDestinationTags = async function loadDestinationTags(
        requestId: number,
        nextCollectionId: number,
      ): Promise<void> {
        if (isSourceCollectionSelected()) {
          return;
        }
        try {
          const payload = await getTags(nextCollectionId);
          applyDestinationTags(
            requestId,
            payload.tags.map((tag) => tag.name),
          );
        } catch {
          // A missing suggestion list never blocks the save.
        }
      },
      loadDestinationCollection = function loadDestinationCollection(
        requestId: number,
        nextCollectionId: number,
      ): void {
        setDestinationNotesOverride([]);
        setDestinationNotesLoading(true);
        setDestinationNotesError("");
        void Promise.all([
          loadDestinationNotes(requestId, nextCollectionId),
          loadDestinationTags(requestId, nextCollectionId),
        ]);
      },
      restoreSameCollectionPosition =
        function restoreSameCollectionPosition(): PositionMode {
          setDestinationNotesOverride(undefined);
          setDestinationNotesLoading(false);
          setDestinationNotesError("");
          if (isCreateMode()) {
            return options.initialPositionMode;
          }
          return "keep";
        },
      handleDestinationCollectionChange =
        function handleDestinationCollectionChange(
          rawCollectionId: string | number,
        ): void {
          const nextCollectionId = Number(rawCollectionId);
          destinationRequestReference.current += 1;
          const requestId = destinationRequestReference.current;
          setPositionReferenceId(undefined);
          setPositionMode("end");
          setDestinationCollectionId(nextCollectionId);
          if (nextCollectionId === options.selectedCollectionId) {
            setPositionMode(restoreSameCollectionPosition());
            return;
          }
          loadDestinationCollection(requestId, nextCollectionId);
        },
      handlePositionModeChange = function handlePositionModeChange(
        mode: PositionMode,
      ): void {
        setPositionMode(mode);
        setPositionReferenceId(undefined);
      },
      reset = function reset(): void {
        const placementMode = initialPositionModeFor(options);
        setPositionMode(placementMode);
        setPositionReferenceId(initialPositionReferenceIdFor(options));
        setDestinationCollectionId(options.selectedCollectionId);
        setDestinationNotesOverride(undefined);
        setDestinationNotesLoading(false);
        setDestinationNotesError("");
        setShowCollectionAfterSave(true);
      };

    createEffect(
      () => {
        return {
          initialPositionMode: options.initialPositionMode,
          initialPositionReferenceId: options.initialPositionReferenceId,
          noteId: options.noteId,
          selectedCollectionId: options.selectedCollectionId,
        };
      },
      () => {
        destinationRequestReference.current += 1;
      },
    );

    return {
      get captionCollection(): DomainTypes.Collection | undefined {
        return captionCollectionMemo();
      },
      get destinationCollectionId(): number | undefined {
        return destinationCollectionId();
      },
      get destinationDiffers(): boolean {
        return targetCollectionId() !== options.selectedCollectionId;
      },
      get destinationNotesError(): string {
        return destinationNotesError();
      },
      get destinationNotesLoading(): boolean {
        return destinationNotesLoading();
      },
      handleDestinationCollectionChange,
      handlePositionModeChange,
      get hasTargetCollection(): boolean {
        return isCollectionId(targetCollectionId());
      },
      get movingToDifferentCollection(): boolean {
        return movingToDifferentCollection();
      },
      get otherNotes(): readonly DomainTypes.Note[] {
        return otherNotesMemo();
      },
      get positionInvalid(): boolean {
        return isPositionInvalid();
      },
      get positionMode(): PositionMode {
        return positionMode();
      },
      get positionReferenceId(): number | undefined {
        return positionReferenceId();
      },
      reset,
      setAllNotes: function setAllNotesValue(
        notes: readonly DomainTypes.Note[],
      ): void {
        setAllNotes(notes);
      },
      setPositionReferenceId,
      setShowCollectionAfterSave,
      get showCollectionAfterSave(): boolean {
        return showCollectionAfterSave();
      },
      get targetCollection(): DomainTypes.Collection | undefined {
        return targetCollectionMemo();
      },
      get targetCollectionId(): number | undefined {
        return targetCollectionId();
      },
    };
  };

export type { NotePlacementModel };
export default useNotePlacement;
