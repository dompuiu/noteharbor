import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";

interface SlideshowCacheOptions {
  readonly resetKey: unknown;
  readonly slideshowActive: boolean;
  readonly slideshowIndex: number;
  readonly visibleNotes: readonly DomainTypes.Note[];
}

interface NoteDetailPrefetchOptions {
  readonly detailMountedReference: LockedReferenceObject<boolean>;
  readonly detailRequestsReference: LockedReferenceObject<
    Readonly<Set<number>>
  >;
  readonly setNoteDetails: Dispatch<
    SetStateAction<Readonly<Map<number, DomainTypes.Note>>>
  >;
  readonly target: DomainTypes.Note;
}

interface NoteDetailsState {
  readonly noteDetails: Readonly<Map<number, DomainTypes.Note>>;
  readonly noteDetailsReference: LockedReferenceObject<
    Readonly<Map<number, DomainTypes.Note>>
  >;
  readonly setNoteDetails: Dispatch<
    SetStateAction<Readonly<Map<number, DomainTypes.Note>>>
  >;
}

interface DetailRequestReferences {
  readonly detailMountedReference: LockedReferenceObject<boolean>;
  readonly detailRequestsReference: LockedReferenceObject<
    Readonly<Set<number>>
  >;
}

interface PrefetchSlideshowOptions extends DetailRequestReferences {
  readonly noteDetailsReference: LockedReferenceObject<
    Readonly<Map<number, DomainTypes.Note>>
  >;
  readonly setNoteDetails: Dispatch<
    SetStateAction<Readonly<Map<number, DomainTypes.Note>>>
  >;
  readonly slideshowActive: boolean;
  readonly slideshowIndex: number;
  readonly visibleNotes: readonly DomainTypes.Note[];
}

const { getNote } = apiModule,
  noteDetailCacheLimit = 12,
  noteDetailPrefetchDelayMs = 250,
  loadNotePayload = async function loadNotePayload(
    target: DomainTypes.Note,
  ): Promise<ApiTypes.NotePayload | undefined> {
    try {
      return await getNote(target.id, target.collection_id);
    } catch {
      // The projected note still paints; a later open retries.
      return undefined;
    }
  },
  trimNoteDetailCache = function trimNoteDetailCache(
    next: Readonly<Map<number, DomainTypes.Note>>,
  ): Readonly<Map<number, DomainTypes.Note>> {
    // Bound the cache: only the open note and its neighbours are
    // Needed, so a long slideshow walk cannot hold the whole
    // Library.
    while (next.size > noteDetailCacheLimit) {
      const oldest = next.keys().next().value;
      if (oldest !== undefined) {
        next.delete(oldest);
      }
    }
    return next;
  },
  applyLoadedNote = function applyLoadedNote(
    options: NoteDetailPrefetchOptions,
    payload: Readonly<ApiTypes.NotePayload>,
  ): void {
    const note = payload.note as DomainTypes.Note | undefined;
    options.detailRequestsReference.current.delete(options.target.id);
    if (!options.detailMountedReference.current || !note) {
      return;
    }
    options.setNoteDetails((current) =>
      trimNoteDetailCache(new Map([...current, [options.target.id, note]])),
    );
  },
  prefetchNoteDetail = async function prefetchNoteDetail(
    options: NoteDetailPrefetchOptions,
  ): Promise<void> {
    const payload = await loadNotePayload(options.target);
    if (payload === undefined) {
      options.detailRequestsReference.current.delete(options.target.id);
      return;
    }
    applyLoadedNote(options, payload);
  },
  useResetDetailsOnKeyChange = function useResetDetailsOnKeyChange(
    resetKey: unknown,
    setNoteDetails: Dispatch<
      SetStateAction<Readonly<Map<number, DomainTypes.Note>>>
    >,
  ): void {
    // A reload replaces every row, so a detail cached from the old list may be
    // Stale and its request marker would suppress the new one.
    const [previousResetKey, setPreviousResetKey] = useState(resetKey);
    if (previousResetKey === resetKey) {
      return;
    }
    setPreviousResetKey(resetKey);
    setNoteDetails(new Map());
  },
  collectSlideshowTargets = function collectSlideshowTargets(
    visibleNotes: readonly DomainTypes.Note[],
    slideshowIndex: number,
  ): readonly DomainTypes.Note[] {
    const candidates = [
      visibleNotes[slideshowIndex],
      visibleNotes[slideshowIndex - 1],
      visibleNotes[slideshowIndex + 1],
    ];
    return candidates.filter(Boolean);
  },
  pendingSlideshowTargets = function pendingSlideshowTargets(
    targets: readonly DomainTypes.Note[],
    noteDetailsReference: LockedReferenceObject<
      Readonly<Map<number, DomainTypes.Note>>
    >,
    detailRequestsReference: LockedReferenceObject<Readonly<Set<number>>>,
  ): readonly DomainTypes.Note[] {
    return targets.filter((target): boolean => {
      const isPendingTarget =
        !noteDetailsReference.current.has(target.id) &&
        !detailRequestsReference.current.has(target.id);
      return isPendingTarget;
    });
  },
  startTargetPrefetch = function startTargetPrefetch(
    options: PrefetchSlideshowOptions,
    target: DomainTypes.Note,
  ): void {
    options.detailRequestsReference.current.add(target.id);
    void prefetchNoteDetail({
      detailMountedReference: options.detailMountedReference,
      detailRequestsReference: options.detailRequestsReference,
      setNoteDetails: options.setNoteDetails,
      target,
    });
  },
  prefetchSlideshowTargets = function prefetchSlideshowTargets(
    options: PrefetchSlideshowOptions,
  ): void {
    const targets = collectSlideshowTargets(
        options.visibleNotes,
        options.slideshowIndex,
      ),
      pendingTargets = pendingSlideshowTargets(
        targets,
        options.noteDetailsReference,
        options.detailRequestsReference,
      );
    for (const target of pendingTargets) {
      startTargetPrefetch(options, target);
    }
  },
  // A held arrow key changes the index faster than the full note can
  // Arrive. Wait for the walk to settle; the projected row already has the
  // Images, so only the scraped details are delayed. The room's walk stops
  // At the ends, so only the reachable neighbour is warmed.
  usePrefetchSlideshowDetails = function usePrefetchSlideshowDetails(
    options: PrefetchSlideshowOptions,
  ): void {
    const prefetch = useEffectEvent(() => {
        prefetchSlideshowTargets(options);
      }),
      { slideshowActive, slideshowIndex, visibleNotes } = options;
    useEffect((): (() => void) | undefined => {
      if (!slideshowActive || slideshowIndex < 0) {
        return undefined;
      }
      const timer = setTimeout(prefetch, noteDetailPrefetchDelayMs);
      return (): void => {
        clearTimeout(timer);
      };
    }, [slideshowActive, slideshowIndex, visibleNotes]);
  },
  useNoteDetailsState = function useNoteDetailsState(
    resetKey: unknown,
  ): NoteDetailsState {
    const [noteDetails, setNoteDetails] = useState<
        Map<number, DomainTypes.Note>
      >(() => new Map()),
      noteDetailsReference = useRef(noteDetails);
    useEffect(() => {
      noteDetailsReference.current = noteDetails;
    }, [noteDetails]);
    useResetDetailsOnKeyChange(resetKey, setNoteDetails);
    return { noteDetails, noteDetailsReference, setNoteDetails };
  },
  useDetailRequestReferences = function useDetailRequestReferences(
    resetKey: unknown,
  ): DetailRequestReferences {
    const detailRequestsReference = useRef<Set<number>>(new Set()),
      detailMountedReference = useRef(true);
    useEffect(() => {
      detailRequestsReference.current = new Set();
    }, [resetKey]);
    useEffect(() => {
      detailMountedReference.current = true;
      return (): void => {
        detailMountedReference.current = false;
      };
    }, []);
    return { detailMountedReference, detailRequestsReference };
  },
  useSlideshowDetailCache = function useSlideshowDetailCache(
    options: SlideshowCacheOptions,
  ): Readonly<Map<number, DomainTypes.Note>> {
    const details = useNoteDetailsState(options.resetKey),
      requests = useDetailRequestReferences(options.resetKey);
    usePrefetchSlideshowDetails({
      detailMountedReference: requests.detailMountedReference,
      detailRequestsReference: requests.detailRequestsReference,
      noteDetailsReference: details.noteDetailsReference,
      setNoteDetails: details.setNoteDetails,
      slideshowActive: options.slideshowActive,
      slideshowIndex: options.slideshowIndex,
      visibleNotes: options.visibleNotes,
    });
    return details.noteDetails;
  },
  detailCacheModule = {
    useSlideshowDetailCache,
  };

export default detailCacheModule;
