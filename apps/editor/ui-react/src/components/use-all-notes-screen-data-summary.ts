import type DomainTypes from "../types/domain";
import allNotesColumnsModule from "../lib/all-notes-columns";
import collectTagNames from "../lib/tag-names";
import useAllNotesCounts from "../lib/use-all-notes-counts";
import useAllNotesSlideshow from "../lib/use-all-notes-slideshow";
import { useMemo } from "react";

interface SummaryInputs {
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly loadError: string;
  readonly loadingCollections: boolean;
  readonly notes: readonly DomainTypes.Note[];
  readonly notesLoading: boolean;
  readonly reloadToken: number;
  readonly visibleColumnKeys: readonly string[];
}

interface SummaryRoute {
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly handleCloseSlideshow: () => void;
  readonly slideshowActive: boolean;
  readonly slideshowNoteId: number | undefined;
}

interface SummaryRouteState {
  readonly route: SummaryRoute;
  readonly selection: {
    readonly selectedCollectionId: number | undefined;
  };
}

interface SummaryDeferredView {
  readonly isRowsPending: boolean;
  readonly visibleNotes: readonly DomainTypes.Note[];
}

interface ScreenMeta {
  readonly displayError: string;
  readonly lastVisibleDataColumnKey: string | undefined;
  readonly loading: boolean;
}

interface ScreenCounts {
  readonly collectionCount: number;
  readonly collectionOptions: readonly {
    readonly label: string;
    readonly value: string;
  }[];
  readonly hasActiveFilters: boolean;
  readonly isEmptyLibrary: boolean;
  readonly subtitle: string;
  readonly totalCount: number;
}

interface ScreenSlideshow {
  readonly displayError: string;
  readonly lastVisibleDataColumnKey: string | undefined;
  readonly loading: boolean;
  readonly slideshowIndex: number;
  readonly slideshowNotes: readonly DomainTypes.Note[];
  readonly slideshowOpen: boolean;
}

const { lastVisibleAllNotesDataColumnKey } = allNotesColumnsModule,
  collectionIdsKey = function collectionIdsKey(
    collections: readonly DomainTypes.Collection[],
  ): string {
    return collections.map((entry) => entry.id).join(",");
  },
  slideshowIndexFor = function slideshowIndexFor(
    visibleNotes: readonly DomainTypes.Note[],
    slideshowNoteId: number | undefined,
  ): number {
    return visibleNotes.findIndex(
      (note) => slideshowNoteId !== undefined && note.id === slideshowNoteId,
    );
  },
  screenMetaFor = function screenMetaFor(inputs: SummaryInputs): ScreenMeta {
    return {
      displayError: inputs.collectionsError || inputs.loadError,
      lastVisibleDataColumnKey: lastVisibleAllNotesDataColumnKey(
        inputs.visibleColumnKeys,
      ),
      loading: inputs.loadingCollections || inputs.notesLoading,
    };
  },
  createSlideshowOptions = function createSlideshowOptions(
    inputs: SummaryInputs,
    routeState: SummaryRouteState,
    deferred: SummaryDeferredView,
  ): Parameters<typeof useAllNotesSlideshow>[0] {
    return {
      loading: inputs.loadingCollections || inputs.notesLoading,
      onMissingNote: routeState.route.handleCloseSlideshow,
      resetKey: `${inputs.reloadToken}:${collectionIdsKey(inputs.collections)}`,
      rowsPending: deferred.isRowsPending,
      slideshowActive: routeState.route.slideshowActive,
      slideshowIndex: slideshowIndexFor(
        deferred.visibleNotes,
        routeState.route.slideshowNoteId,
      ),
      visibleNotes: deferred.visibleNotes,
    };
  },
  useScreenTagNames = function useScreenTagNames(
    notes: readonly DomainTypes.Note[],
  ): readonly string[] {
    return useMemo(() => collectTagNames(notes), [notes]);
  },
  useNotesCounts = function useNotesCounts(
    inputs: SummaryInputs,
    shownCount: number,
  ): ReturnType<typeof useAllNotesCounts> {
    return useAllNotesCounts({
      collections: inputs.collections,
      notes: inputs.notes,
      shownCount,
    });
  },
  useScreenCounts = function useScreenCounts(
    inputs: SummaryInputs,
    routeState: SummaryRouteState,
    shownCount: number,
  ): ScreenCounts {
    const counts = useNotesCounts(inputs, shownCount),
      hasActiveFilters =
        Boolean(routeState.selection.selectedCollectionId) ||
        routeState.route.conditions.length > 0,
      subtitle = `${counts.countText(hasActiveFilters)} ${counts.scopeText}`;
    return {
      collectionCount: counts.collectionCount,
      collectionOptions: counts.collectionOptions,
      hasActiveFilters,
      isEmptyLibrary: counts.totalCount === 0,
      subtitle,
      totalCount: counts.totalCount,
    };
  },
  useScreenSlideshow = function useScreenSlideshow(
    inputs: SummaryInputs,
    routeState: SummaryRouteState,
    deferred: SummaryDeferredView,
  ): ScreenSlideshow {
    const meta = screenMetaFor(inputs),
      slideshowIndex = slideshowIndexFor(
        deferred.visibleNotes,
        routeState.route.slideshowNoteId,
      ),
      { slideshowNotes, slideshowOpen } = useAllNotesSlideshow(
        createSlideshowOptions(inputs, routeState, deferred),
      );
    return { ...meta, slideshowIndex, slideshowNotes, slideshowOpen };
  },
  screenDataSummaryModule = {
    useScreenCounts,
    useScreenSlideshow,
    useScreenTagNames,
  };

export default screenDataSummaryModule;
