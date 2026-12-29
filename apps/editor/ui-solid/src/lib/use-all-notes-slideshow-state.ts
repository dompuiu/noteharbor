/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, import/no-anonymous-default-export, typescript/prefer-readonly-parameter-types -- All notes slideshow state merges detail cache and closes stale routes. */
import { createEffect, createMemo } from "solid-js";
import type DomainTypes from "../types/domain";
import useAllNotesDetailCacheModule from "./use-all-notes-detail-cache";

interface SlideshowCloseLocation {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
}

interface UseAllNotesSlideshowOptions {
  readonly closeLocation: SlideshowCloseLocation;
  readonly loading: boolean;
  readonly onMissingNote: (location: SlideshowCloseLocation) => void;
  readonly resetKey: unknown;
  readonly rowsPending: boolean;
  readonly slideshowActive: boolean;
  readonly slideshowIndex: number;
  readonly visibleNotes: readonly DomainTypes.Note[];
}

interface SlideshowOutput {
  readonly slideshowNotes: readonly DomainTypes.Note[];
  readonly slideshowOpen: boolean;
}

const { useSlideshowDetailCache } = useAllNotesDetailCacheModule,
  mergeSlideshowNotes = function mergeSlideshowNotes(
    noteDetails: ReadonlyMap<number, DomainTypes.Note>,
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
  useAllNotesSlideshow = function useAllNotesSlideshow(
    options: UseAllNotesSlideshowOptions,
  ): SlideshowOutput {
    const detailCache = useSlideshowDetailCache({
        get resetKey(): unknown {
          return options.resetKey;
        },
        get slideshowActive(): boolean {
          return options.slideshowActive;
        },
        get slideshowIndex(): number {
          return options.slideshowIndex;
        },
        get visibleNotes(): readonly DomainTypes.Note[] {
          return options.visibleNotes;
        },
      }),
      slideshowNotes = createMemo(() =>
        mergeSlideshowNotes(detailCache.noteDetails(), options.visibleNotes),
      ),
      slideshowOpen = createMemo(
        () => options.slideshowActive && options.slideshowIndex >= 0,
      );

    createEffect(
      () => {
        return {
          closeLocation: options.closeLocation,
          loading: options.loading,
          rowsPending: options.rowsPending,
          slideshowActive: options.slideshowActive,
          slideshowIndex: options.slideshowIndex,
        };
      },
      (state) => {
        if (!state.slideshowActive || state.loading || state.rowsPending) {
          return;
        }
        if (state.slideshowIndex < 0) {
          options.onMissingNote(state.closeLocation);
        }
      },
    );

    return {
      get slideshowNotes(): readonly DomainTypes.Note[] {
        return slideshowNotes();
      },
      get slideshowOpen(): boolean {
        return slideshowOpen();
      },
    };
  };

export default { useAllNotesSlideshow };
