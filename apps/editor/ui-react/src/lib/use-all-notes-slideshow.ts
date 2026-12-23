import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";

interface UseAllNotesSlideshowOptions {
  readonly loading: boolean;
  readonly onMissingNote: () => void;
  readonly resetKey: unknown;
  readonly rowsPending: boolean;
  readonly slideshowActive: boolean;
  readonly slideshowIndex: number;
  readonly visibleNotes: readonly DomainTypes.Note[];
}

interface SlideshowOutputOptions {
  readonly loading: boolean;
  readonly noteDetails: Readonly<Map<number, DomainTypes.Note>>;
  readonly onMissingNote: () => void;
  readonly rowsPending: boolean;
  readonly slideshowActive: boolean;
  readonly slideshowIndex: number;
  readonly visibleNotes: readonly DomainTypes.Note[];
}

// The slideshow prefetches the open note and its two neighbours; a small cache
// Keeps a walk from re-fetching a row the collector steps back to. The fetch
// Waits for the last move: the projected list already carries the images, and
// Only the scraped details are missing.
const { getNote } = apiModule,
  noteDetailCacheLimit = 12,
  noteDetailPrefetchDelayMs = 250,
  prefetchNoteDetail = async function prefetchNoteDetail({
    detailMountedReference,
    detailRequestsReference,
    setNoteDetails,
    target,
  }: {
    readonly detailMountedReference: { readonly current: boolean };
    readonly detailRequestsReference: {
      readonly current: Readonly<Set<number>>;
    };
    readonly setNoteDetails: Dispatch<
      SetStateAction<Readonly<Map<number, DomainTypes.Note>>>
    >;
    readonly target: DomainTypes.Note;
  }): Promise<void> {
    const payload = await (async function loadNotePayload(): Promise<
      ApiTypes.NotePayload | undefined
    > {
      try {
        return await getNote(target.id, target.collection_id);
      } catch {
        // The projected note still paints; a later open retries.
        return undefined;
      }
    })();
    if (payload === undefined) {
      detailRequestsReference.current.delete(target.id);
      return;
    }

    {
      const note = payload.note as DomainTypes.Note | undefined;
      detailRequestsReference.current.delete(target.id);

      if (!detailMountedReference.current || !note) {
        return;
      }

      setNoteDetails((current) => {
        const next = new Map([...current, [target.id, note]]);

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
      });
    }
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
  mergeSlideshowNotes = function mergeSlideshowNotes(
    noteDetails: Readonly<Map<number, DomainTypes.Note>>,
    visibleNotes: readonly DomainTypes.Note[],
  ): readonly DomainTypes.Note[] {
    if (noteDetails.size === 0) {
      return visibleNotes;
    }

    return visibleNotes.map((note) => {
      const detail = noteDetails.get(note.id);

      if (detail) {
        return { ...note, ...detail };
      }
      return note;
    });
  },
  useSlideshowOutput = function useSlideshowOutput({
    loading,
    noteDetails,
    onMissingNote,
    rowsPending,
    slideshowActive,
    slideshowIndex,
    visibleNotes,
  }: SlideshowOutputOptions): {
    slideshowNotes: readonly DomainTypes.Note[];
    slideshowOpen: boolean;
  } {
    const slideshowNotes: readonly DomainTypes.Note[] = mergeSlideshowNotes(
        noteDetails,
        visibleNotes,
      ),
      // The room only exists once the note resolves in the visible list. The page
      // Behind it is inert on the same condition, so a cold link or a list still
      // Loading can never leave a dead, inert screen.
      slideshowOpen = slideshowActive && slideshowIndex >= 0;

    useEffect(() => {
      // The deferred view can still be one render behind the hash: wait for it
      // To land before deciding a deep link names no row.
      if (!slideshowActive || loading || rowsPending) {
        return;
      }

      if (slideshowIndex < 0) {
        onMissingNote();
      }
    }, [loading, onMissingNote, rowsPending, slideshowActive, slideshowIndex]);

    return { slideshowNotes, slideshowOpen };
  },
  // The All notes slideshow's data: the scraped details the projected rows lack,
  // The merged list the room walks, and the redirect that closes a hash naming a
  // Row the view no longer shows.
  useAllNotesSlideshow = function useAllNotesSlideshow({
    loading,
    onMissingNote,
    resetKey,
    rowsPending,
    slideshowActive,
    slideshowIndex,
    visibleNotes,
  }: UseAllNotesSlideshowOptions): {
    slideshowNotes: readonly DomainTypes.Note[];
    slideshowOpen: boolean;
  } {
    const [noteDetails, setNoteDetails] = useState<
        Map<number, DomainTypes.Note>
      >(() => new Map()),
      detailRequestsReference = useRef<Set<number>>(new Set()),
      noteDetailsReference = useRef(noteDetails),
      detailMountedReference = useRef(true);

    useEffect(() => {
      noteDetailsReference.current = noteDetails;
    }, [noteDetails]);

    useResetDetailsOnKeyChange(resetKey, setNoteDetails);

    useEffect(() => {
      detailRequestsReference.current = new Set();
    }, [resetKey]);

    useEffect(() => {
      detailMountedReference.current = true;

      return (): void => {
        detailMountedReference.current = false;
      };
    }, []);

    useEffect((): (() => void) | undefined => {
      if (!slideshowActive || slideshowIndex < 0) {
        return undefined;
      }

      // A held arrow key changes the index faster than the full note can
      // Arrive. Wait for the walk to settle; the projected row already has the
      // Images, so only the scraped details are delayed. The room's walk stops
      // At the ends, so only the reachable neighbour is warmed.
      const timer = setTimeout(() => {
        // Warm the open note and the neighbours the walk can actually reach.
        const targets = [
            visibleNotes[slideshowIndex],
            visibleNotes[slideshowIndex - 1],
            visibleNotes[slideshowIndex + 1],
          ].filter(Boolean),
          pendingTargets = targets.filter(
            function isPendingTarget(target): boolean {
              return (
                !noteDetailsReference.current.has(target.id) &&
                !detailRequestsReference.current.has(target.id)
              );
            },
          );

        for (const target of pendingTargets) {
          detailRequestsReference.current.add(target.id);
          void prefetchNoteDetail({
            detailMountedReference,
            detailRequestsReference,
            setNoteDetails,
            target,
          });
        }
      }, noteDetailPrefetchDelayMs);

      return (): void => {
        clearTimeout(timer);
      };
    }, [slideshowActive, slideshowIndex, visibleNotes]);

    return useSlideshowOutput({
      loading,
      noteDetails,
      onMissingNote,
      rowsPending,
      slideshowActive,
      slideshowIndex,
      visibleNotes,
    });
  };

export default useAllNotesSlideshow;
