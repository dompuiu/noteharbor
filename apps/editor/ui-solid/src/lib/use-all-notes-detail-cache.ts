/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-continue, import/no-anonymous-default-export, import/no-named-export, typescript/consistent-return, typescript/no-unnecessary-condition, typescript/prefer-readonly-parameter-types, unicorn/no-immediate-mutation -- Detail cache owns requests, trimming, reset, and prefetch timing. */
import { type Accessor, createEffect, createSignal, onCleanup } from "solid-js";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";

interface SlideshowCacheOptions {
  readonly resetKey: unknown;
  readonly slideshowActive: boolean;
  readonly slideshowIndex: number;
  readonly visibleNotes: readonly DomainTypes.Note[];
}

interface SlideshowDetailCache {
  readonly noteDetails: Accessor<ReadonlyMap<number, DomainTypes.Note>>;
}

const { getNote } = apiModule,
  NOTE_DETAIL_CACHE_LIMIT = 12,
  NOTE_DETAIL_PREFETCH_DELAY_MS = 250,
  loadNotePayload = async function loadNotePayload(
    target: DomainTypes.Note,
  ): Promise<ApiTypes.NotePayload | undefined> {
    try {
      return await getNote(target.id, target.collection_id);
    } catch {
      return undefined;
    }
  },
  trimNoteDetailCache = function trimNoteDetailCache(
    next: Map<number, DomainTypes.Note>,
  ): Map<number, DomainTypes.Note> {
    while (next.size > NOTE_DETAIL_CACHE_LIMIT) {
      const oldest = next.keys().next().value;
      if (oldest !== undefined) {
        next.delete(oldest);
      }
    }
    return next;
  },
  slideshowTargets = function slideshowTargets(
    visibleNotes: readonly DomainTypes.Note[],
    slideshowIndex: number,
  ): readonly DomainTypes.Note[] {
    return [
      visibleNotes[slideshowIndex],
      visibleNotes[slideshowIndex - 1],
      visibleNotes[slideshowIndex + 1],
    ].filter((note): note is DomainTypes.Note => note !== undefined);
  },
  useSlideshowDetailCache = function useSlideshowDetailCache(
    options: SlideshowCacheOptions,
  ): SlideshowDetailCache {
    const [noteDetails, setNoteDetails] = createSignal<
        ReadonlyMap<number, DomainTypes.Note>
      >(new Map()),
      requests: LockedReferenceObject<Readonly<Set<number>>> = {
        current: new Set(),
      },
      mounted: LockedReferenceObject<boolean> = { current: true };

    createEffect(
      () => options.resetKey,
      () => {
        setNoteDetails(new Map());
        requests.current = new Set();
      },
    );

    createEffect(
      () => {
        return {
          active: options.slideshowActive,
          index: options.slideshowIndex,
          notes: options.visibleNotes,
        };
      },
      (state) => {
        if (!state.active || state.index < 0) {
          return;
        }
        const timer = setTimeout((): void => {
          const currentDetails = noteDetails();
          for (const target of slideshowTargets(state.notes, state.index)) {
            if (
              currentDetails.has(target.id) ||
              requests.current.has(target.id)
            ) {
              continue;
            }
            requests.current.add(target.id);
            void loadNotePayload(target).then((payload) => {
              requests.current.delete(target.id);
              const note = payload?.note;
              if (!mounted.current || !note) {
                return;
              }
              setNoteDetails((current) => {
                const next = new Map(current);
                next.set(target.id, note);
                return trimNoteDetailCache(next);
              });
            });
          }
        }, NOTE_DETAIL_PREFETCH_DELAY_MS);
        return (): void => {
          clearTimeout(timer);
        };
      },
    );

    onCleanup((): void => {
      mounted.current = false;
    });

    return { noteDetails };
  };

export default { useSlideshowDetailCache };
