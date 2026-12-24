import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import connectionModule from "./connection";
import errorsModule from "./errors";

interface UseNotesStateOptions {
  readonly collectionId: number | undefined;
  readonly loadingCollections: boolean;
}

interface NotesStateCore {
  readonly notes: readonly DomainTypes.Note[];
  readonly notesCollectionIdReference: LockedReferenceObject<
    number | undefined
  >;
  readonly notesReference: LockedReferenceObject<readonly DomainTypes.Note[]>;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
}

interface NotesLoadFields {
  readonly loadAttempt: number;
  readonly loadError: string;
  readonly loading: boolean;
  readonly retryNotesLoad: () => void;
  readonly setLoadError: Dispatch<SetStateAction<string>>;
  readonly setLoading: Dispatch<SetStateAction<boolean>>;
}

interface NotesStateActions {
  readonly loadNotes: () => Promise<readonly DomainTypes.Note[]>;
  readonly showNotes: (
    nextNotes: readonly DomainTypes.Note[],
    ownerCollectionId?: number,
  ) => void;
}

interface NotesLoadDependencies {
  readonly actions: NotesStateActions;
  readonly load: NotesLoadFields;
}

interface NotesStateResult {
  readonly loadAttempt: number;
  readonly loadError: string;
  readonly loadNotes: () => Promise<readonly DomainTypes.Note[]>;
  readonly loading: boolean;
  readonly notes: readonly DomainTypes.Note[];
  readonly notesCollectionIdRef: RefObject<number | undefined>;
  readonly notesRef: RefObject<readonly DomainTypes.Note[]>;
  readonly retryNotesLoad: () => void;
  readonly setLoadError: Dispatch<SetStateAction<string>>;
  readonly setLoading: Dispatch<SetStateAction<boolean>>;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
  readonly showNotes: (
    nextNotes: readonly DomainTypes.Note[],
    ownerCollectionId?: number,
  ) => void;
}

interface LoadCollectionNotesOptions {
  readonly activeReference: LockedReferenceObject<boolean>;
  readonly collectionId: number | undefined;
  readonly setLoadError: Dispatch<SetStateAction<string>>;
  readonly setLoading: Dispatch<SetStateAction<boolean>>;
  readonly showNotes: (
    nextNotes: readonly DomainTypes.Note[],
    ownerCollectionId?: number,
  ) => void;
}

const { errorMessage } = errorsModule,
  { getNotes } = apiModule,
  { reportConnectionFailure } = connectionModule,
  readErrorReason = function readErrorReason(error: unknown): unknown {
    if (Error.isError(error) && "reason" in error) {
      return error.reason;
    }
    return undefined;
  },
  handleNotesLoadFailure = function handleNotesLoadFailure({
    fetchError,
    isActive,
    setLoadError,
  }: {
    readonly fetchError: unknown;
    readonly isActive: boolean;
    readonly setLoadError: Dispatch<SetStateAction<string>>;
  }): void {
    // An unreachable server or database is the shell's card, not this
    // Table's: hand it up and paint no second "Couldn't load" panel, which
    // Would hide the one recovery that also reconnects every other screen.
    if (!isActive || reportConnectionFailure(readErrorReason(fetchError))) {
      return;
    }

    setLoadError(errorMessage(fetchError));
  },
  applyLoadedNotes = function applyLoadedNotes(
    options: LoadCollectionNotesOptions,
    notes: readonly DomainTypes.Note[],
  ): void {
    if (options.activeReference.current) {
      options.showNotes(notes, options.collectionId);
    }
  },
  loadCollectionNotes = async function loadCollectionNotes(
    options: LoadCollectionNotesOptions,
  ): Promise<void> {
    try {
      const notesPayload = await getNotes(options.collectionId);
      applyLoadedNotes(options, notesPayload.notes);
    } catch (fetchError) {
      handleNotesLoadFailure({
        fetchError,
        isActive: options.activeReference.current,
        setLoadError: options.setLoadError,
      });
    } finally {
      if (options.activeReference.current) {
        options.setLoading(false);
      }
    }
  },
  startCollectionNotesLoad = function startCollectionNotesLoad(
    dependencies: NotesLoadDependencies,
    collectionId: number | undefined,
    activeReference: LockedReferenceObject<boolean>,
  ): void {
    void loadCollectionNotes({
      activeReference,
      collectionId,
      setLoadError: dependencies.load.setLoadError,
      setLoading: dependencies.load.setLoading,
      showNotes: dependencies.actions.showNotes,
    });
  },
  prepareCollectionNotesLoad = function prepareCollectionNotesLoad(
    options: UseNotesStateOptions,
    core: NotesStateCore,
  ): number | undefined {
    if (options.loadingCollections) {
      return undefined;
    }
    if (!Number.isInteger(options.collectionId)) {
      Reflect.set(core.notesCollectionIdReference, "current", undefined);
      return undefined;
    }
    return options.collectionId;
  },
  runNotesCollectionLoad = function runNotesCollectionLoad(
    options: UseNotesStateOptions,
    core: NotesStateCore,
    dependencies: NotesLoadDependencies,
  ): (() => void) | undefined {
    const collectionId = prepareCollectionNotesLoad(options, core);

    if (collectionId === undefined) {
      return undefined;
    }
    {
      const activeReference = { current: true };

      Reflect.set(core.notesCollectionIdReference, "current", undefined);
      startCollectionNotesLoad(dependencies, collectionId, activeReference);
      return (): void => {
        Reflect.set(activeReference, "current", false);
      };
    }
  },
  useNotesCollectionLoad = function useNotesCollectionLoad(
    options: UseNotesStateOptions,
    core: NotesStateCore,
    dependencies: NotesLoadDependencies,
  ): void {
    const runLoad = useEffectEvent(() => {
      runNotesCollectionLoad(options, core, dependencies);
    });
    useEffect(() => {
      runLoad();
    }, [
      options.collectionId,
      options.loadingCollections,
      dependencies.load.loadAttempt,
    ]);
  },
  useNotesReferenceSync = function useNotesReferenceSync(
    notes: readonly DomainTypes.Note[],
    notesReference: LockedReferenceObject<readonly DomainTypes.Note[]>,
  ): void {
    useEffect(() => {
      Reflect.set(notesReference, "current", notes);
    }, [notes, notesReference]);
  },
  useNotesStateCore = function useNotesStateCore(): NotesStateCore {
    const [notes, setNotes] = useState<readonly DomainTypes.Note[]>([]),
      notesReference: RefObject<readonly DomainTypes.Note[]> = useRef(notes),
      notesCollectionIdReference = useRef<number | undefined>(undefined);
    return { notes, notesCollectionIdReference, notesReference, setNotes };
  },
  useNotesLoadFields = function useNotesLoadFields(): NotesLoadFields {
    const [loading, setLoading] = useState(true),
      [loadError, setLoadError] = useState(""),
      [loadAttempt, setLoadAttempt] = useState(0),
      retryNotesLoad = function retryNotesLoad(): void {
        setLoadAttempt((attempt) => attempt + 1);
      };
    return {
      loadAttempt,
      loadError,
      loading,
      retryNotesLoad,
      setLoadError,
      setLoading,
    };
  },
  createShowNotes = function createShowNotes(
    notesCollectionIdReference: LockedReferenceObject<number | undefined>,
    setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>,
  ): NotesStateActions["showNotes"] {
    return function showNotes(
      nextNotes: readonly DomainTypes.Note[],
      ownerCollectionId?: number,
    ): void {
      Reflect.set(notesCollectionIdReference, "current", ownerCollectionId);
      setNotes(nextNotes);
    };
  },
  createLoadNotes = function createLoadNotes(
    collectionId: number | undefined,
    showNotes: NotesStateActions["showNotes"],
  ): NotesStateActions["loadNotes"] {
    return async function loadNotes(): Promise<readonly DomainTypes.Note[]> {
      if (!Number.isInteger(collectionId)) {
        showNotes([]);
        return [];
      }
      const payload = await getNotes(collectionId);
      showNotes(payload.notes, collectionId);
      return payload.notes;
    };
  },
  createNotesStateActions = function createNotesStateActions(
    collectionId: number | undefined,
    core: NotesStateCore,
  ): NotesStateActions {
    const showNotes = createShowNotes(
      core.notesCollectionIdReference,
      core.setNotes,
    );

    return {
      loadNotes: createLoadNotes(collectionId, showNotes),
      showNotes,
    };
  },
  createNotesStateResult = function createNotesStateResult(
    core: NotesStateCore,
    load: NotesLoadFields,
    actions: NotesStateActions,
  ): NotesStateResult {
    return {
      loadAttempt: load.loadAttempt,
      loadError: load.loadError,
      loadNotes: actions.loadNotes,
      loading: load.loading,
      notes: core.notes,
      notesCollectionIdRef: core.notesCollectionIdReference,
      notesRef: core.notesReference,
      retryNotesLoad: load.retryNotesLoad,
      setLoadError: load.setLoadError,
      setLoading: load.setLoading,
      setNotes: core.setNotes,
      showNotes: actions.showNotes,
    };
  },
  useNotesState = function useNotesState(
    options: UseNotesStateOptions,
  ): NotesStateResult {
    const core = useNotesStateCore(),
      load = useNotesLoadFields(),
      actions = createNotesStateActions(options.collectionId, core);

    useNotesReferenceSync(core.notes, core.notesReference);
    useNotesCollectionLoad(options, core, { actions, load });
    return createNotesStateResult(core, load, actions);
  },
  notesStateModule = {
    useNotesState,
  };

export default notesStateModule;
