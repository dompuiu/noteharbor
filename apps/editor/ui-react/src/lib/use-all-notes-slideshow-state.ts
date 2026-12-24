import type DomainTypes from "../types/domain";
import useAllNotesDetailCacheModule from "./use-all-notes-detail-cache";
import { useEffect } from "react";

interface UseAllNotesSlideshowOptions {
  readonly loading: boolean;
  readonly onMissingNote: () => void;
  readonly resetKey: unknown;
  readonly rowsPending: boolean;
  readonly slideshowActive: boolean;
  readonly slideshowIndex: number;
  readonly visibleNotes: readonly DomainTypes.Note[];
}

interface SlideshowOutputOptions extends UseAllNotesSlideshowOptions {
  readonly noteDetails: Readonly<Map<number, DomainTypes.Note>>;
}

interface SlideshowOutput {
  readonly slideshowNotes: readonly DomainTypes.Note[];
  readonly slideshowOpen: boolean;
}

const { useSlideshowDetailCache } = useAllNotesDetailCacheModule,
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
  useSlideshowMissingNoteEffect = function useSlideshowMissingNoteEffect({
    loading,
    onMissingNote,
    rowsPending,
    slideshowActive,
    slideshowIndex,
  }: SlideshowOutputOptions): void {
    // The deferred view can still be one render behind the hash: wait for it
    // To land before deciding a deep link names no row.
    useEffect(() => {
      if (!slideshowActive || loading || rowsPending) {
        return;
      }
      if (slideshowIndex < 0) {
        onMissingNote();
      }
    }, [loading, onMissingNote, rowsPending, slideshowActive, slideshowIndex]);
  },
  useSlideshowOutput = function useSlideshowOutput(
    options: SlideshowOutputOptions,
  ): SlideshowOutput {
    const slideshowNotes = mergeSlideshowNotes(
        options.noteDetails,
        options.visibleNotes,
      ),
      // The room only exists once the note resolves in the visible list. The page
      // Behind it is inert on the same condition, so a cold link or a list still
      // Loading can never leave a dead, inert screen.
      slideshowOpen = options.slideshowActive && options.slideshowIndex >= 0;
    useSlideshowMissingNoteEffect(options);
    return { slideshowNotes, slideshowOpen };
  },
  useAllNotesSlideshow = function useAllNotesSlideshow(
    options: UseAllNotesSlideshowOptions,
  ): SlideshowOutput {
    const noteDetails = useSlideshowDetailCache(options);
    return useSlideshowOutput({ ...options, noteDetails });
  },
  useAllNotesSlideshowStateModule = {
    useAllNotesSlideshow,
  };

export default useAllNotesSlideshowStateModule;
