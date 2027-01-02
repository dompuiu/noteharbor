import type DomainTypes from "../types/domain";
import type allNotesScreenQueryModule from "./all-notes-screen-query";
import allNotesSlideshowStateModule from "../lib/use-all-notes-slideshow-state";
import { createMemo } from "solid-js";

type QueryBase = ReturnType<
  typeof allNotesScreenQueryModule.useAllNotesQueryBase
>;
type QueryDetails = ReturnType<
  typeof allNotesScreenQueryModule.useAllNotesQueryDetails
>;
type SlideshowOptions = Parameters<
  typeof allNotesSlideshowStateModule.useAllNotesSlideshow
>[0];
type SlideshowData = ReturnType<
  typeof allNotesSlideshowStateModule.useAllNotesSlideshow
>;

interface AllNotesLocation {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
}

interface SlideshowDataOptions {
  readonly details: QueryDetails;
  readonly location: AllNotesLocation;
  readonly slideshowIndex: () => number;
}

interface AllNotesSlideshowModel {
  readonly slideshowData: SlideshowData;
  readonly slideshowIndex: () => number;
}

const { useAllNotesSlideshow } = allNotesSlideshowStateModule,
  readCloseLocation = function readCloseLocation(
    location: AllNotesLocation,
  ): AllNotesLocation {
    return {
      hash: location.hash,
      pathname: location.pathname,
      search: location.search,
    };
  },
  createSlideshowResetKey = function createSlideshowResetKey(
    base: QueryBase,
  ): string {
    const collectionIds = base.collections.collections
        .map((entry) => entry.id)
        .join(","),
      token = base.notesData.reloadToken();
    return `${String(token)}:${collectionIds}`;
  },
  createEmptySlideshowOptions = function createEmptySlideshowOptions(
    base: QueryBase,
  ): SlideshowOptions {
    return {
      closeLocation: { hash: "", pathname: "", search: "" },
      loading: false,
      onMissingNote: (missingLocation): void => {
        base.persisted.route.handleCloseSlideshow(missingLocation);
      },
      resetKey: undefined,
      rowsPending: false,
      slideshowActive: false,
      slideshowIndex: 0,
      visibleNotes: [],
    };
  },
  addReactiveGetters = function addReactiveGetters(
    target: object,
    readers: Readonly<Record<string, () => unknown>>,
  ): void {
    for (const [key, get] of Object.entries(readers)) {
      Object.defineProperty(target, key, { enumerable: true, get });
    }
  },
  useAllNotesSlideshowIndex = function useAllNotesSlideshowIndex(
    base: QueryBase,
    visibleNotes: () => readonly DomainTypes.Note[],
  ): () => number {
    const slideshowIndexMemo = function slideshowIndexMemo(): number {
      return visibleNotes().findIndex(
        (note) => note.id === base.persisted.route.slideshowNoteId(),
      );
    };
    return createMemo(slideshowIndexMemo);
  },
  useAllNotesSlideshowData = function useAllNotesSlideshowData(
    base: QueryBase,
    options: SlideshowDataOptions,
  ): SlideshowData {
    const slideshowOptions = createEmptySlideshowOptions(base),
      { route } = base.persisted;
    addReactiveGetters(slideshowOptions, {
      closeLocation: () => readCloseLocation(options.location),
      loading: () =>
        base.collections.loadingCollections || base.notesData.loading(),
      resetKey: () => createSlideshowResetKey(base),
      slideshowActive: () => route.slideshowActive(),
      slideshowIndex: () => options.slideshowIndex(),
      visibleNotes: () => options.details.visibleNotes(),
    });
    return useAllNotesSlideshow(slideshowOptions);
  },
  useAllNotesSlideshowModel = function useAllNotesSlideshowModel(
    base: QueryBase,
    details: QueryDetails,
    location: AllNotesLocation,
  ): AllNotesSlideshowModel {
    const slideshowIndex = useAllNotesSlideshowIndex(
        base,
        details.visibleNotes,
      ),
      slideshowData = useAllNotesSlideshowData(base, {
        details,
        location,
        slideshowIndex,
      });
    return { slideshowData, slideshowIndex };
  },
  allNotesScreenSlideshowModule = {
    useAllNotesSlideshowModel,
  };

export default allNotesScreenSlideshowModule;
