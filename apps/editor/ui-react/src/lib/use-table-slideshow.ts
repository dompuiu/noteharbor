import { type RefObject, useEffect, useEffectEvent, useRef } from "react";
import tableRouteModule, {
  type TableRoute,
  type TableRouteInput,
  type TableSlideshowContext,
} from "./table-route";
import tableSlideshowViewModule, {
  type PendingSlideshowLanding,
  type UseTableSlideshowOptions,
} from "./table-slideshow-view";
import type DomainTypes from "../types/domain";
import tableSlideshowPreviewModule from "./table-slideshow-preview";
import tableSlideshowSyncModule from "./table-slideshow-sync";

const {
    buildTableHash,
    emptyTableRoute,
    hasSlideshowContext,
    validPreviewKinds,
  } = tableRouteModule,
  {
    buildSlideshowContextNotes,
    deriveSlideshowView,
    resolveSlideshowCollectionId,
  } = tableSlideshowViewModule,
  {
    resolveJumpPreview,
    resolveJumpPreviewEdge,
    resolveMovedPreview,
    resolveNextSlideshowNote,
  } = tableSlideshowPreviewModule,
  { syncSlideshowRoute } = tableSlideshowSyncModule,
  useTableSlideshow = function useTableSlideshow({
    collectionId,
    conditions,
    currentRoute,
    focusRestoreNoteIdRef,
    loading,
    navigate,
    notes,
    orderedNotes,
    pathname,
    resetColumnScroll,
    setActiveNoteId,
    sortDirection,
    sortKey,
  }: UseTableSlideshowOptions): {
    changeSlideshowIndex: (
      updater: number | ((currentIndex: number) => number),
    ) => void;
    closePreview: (noteId: number) => void;
    closeSlideshow: () => void;
    jumpPreview: (edge: "start" | "end") => boolean;
    jumpToPreview: (position: number) => void;
    movePreview: (offset: number) => void;
    navigateToTableRoute: (
      nextRoute: TableRouteInput,
      { replace }?: { readonly replace?: boolean },
    ) => void;
    openPreview: (noteId: number, previewKind: string) => void;
    openSlideshow: (startId?: number) => void;
    pendingSlideshowLandingRef: RefObject<PendingSlideshowLanding | undefined>;
    slideshowFilterConditions: readonly DomainTypes.FilterCondition[];
    slideshowIndex: number;
    slideshowNotes: readonly DomainTypes.Note[];
    slideshowOpen: boolean;
    slideshowRoute: (
      noteId: number | undefined,
      overrides?: Readonly<Partial<TableRoute>>,
    ) => TableRouteInput;
    slideshowRouteActive: boolean;
  } {
    // A delete from the Notes editor records the slide it should land on before
    // It removes the note. The route-sync effect is the single place that reacts
    // To a route whose note has left the list, so it consumes this intent and
    // Moves the slideshow on rather than bouncing to the Table.
    const pendingSlideshowLandingReference = useRef<
        PendingSlideshowLanding | undefined
      >(undefined),
      // The note list encoded in a slideshow URL (filter + sort snapshot taken
      // When the slideshow was opened). Recomputed live so a cold-opened tab
      // (new tab, refresh, bookmark) rebuilds the same 1/6-style list instead
      // Of falling back to the unfiltered collection order.
      slideshowContextNotes = buildSlideshowContextNotes(currentRoute, notes),
      {
        slideshowBaseNotes,
        slideshowFilterConditions,
        slideshowIndex,
        slideshowNotes,
        slideshowOpen,
        slideshowRouteActive,
      } = deriveSlideshowView({
        conditions,
        currentRoute,
        loading,
        orderedNotes,
        slideshowContextNotes,
      }),
      navigateToTableRoute = function navigateToTableRoute(
        nextRoute: TableRouteInput,
        { replace = false }: { readonly replace?: boolean } = {},
      ): void {
        const nextHash = buildTableHash(nextRoute),
          nextUrl = `${pathname}${nextHash}`;
        navigate(nextUrl, { replace });
      },
      slideshowRouteContext =
        function slideshowRouteContext(): TableSlideshowContext {
          if (
            currentRoute.kind === "slideshow" &&
            hasSlideshowContext(currentRoute)
          ) {
            return {
              slideshowCollectionId: currentRoute.slideshowCollectionId,
              slideshowConditions: currentRoute.slideshowConditions,
              slideshowSortDirection: currentRoute.slideshowSortDirection,
              slideshowSortKey: currentRoute.slideshowSortKey,
            };
          }

          const slideshowCollectionIdValue =
            resolveSlideshowCollectionId(collectionId);
          return {
            slideshowCollectionId: slideshowCollectionIdValue,
            slideshowConditions: conditions,
            slideshowSortDirection: sortDirection,
            slideshowSortKey: sortKey,
          };
        },
      slideshowRoute = function slideshowRoute(
        noteId: number | undefined,
        overrides: Readonly<Partial<TableRoute>> = {},
      ): TableRouteInput {
        return {
          kind: "slideshow",
          noteId,
          overlayCreate: false,
          overlayEdit: false,
          previewKind: undefined,
          ...slideshowRouteContext(),
          ...overrides,
        };
      },
      openSlideshow = function openSlideshow(startId?: number): void {
        setActiveNoteId(undefined);
        const noteId = startId ?? undefined;

        if (noteId === undefined || noteId === 0) {
          return;
        }

        navigateToTableRoute(slideshowRoute(noteId));
      },
      closeSlideshow = function closeSlideshow(): void {
        Reflect.set(focusRestoreNoteIdRef, "current", currentRoute.noteId);
        setActiveNoteId(currentRoute.noteId);
        resetColumnScroll();
        navigateToTableRoute(emptyTableRoute(), { replace: true });
      },
      changeSlideshowIndex = function changeSlideshowIndex(
        updater: number | ((currentIndex: number) => number),
      ): void {
        if (slideshowNotes.length === 0 || !slideshowRouteActive) {
          return;
        }

        const nextNote = resolveNextSlideshowNote(
          slideshowNotes,
          currentRoute,
          updater,
        );

        if (!nextNote) {
          return;
        }

        navigateToTableRoute(slideshowRoute(nextNote.id));
      },
      openPreview = function openPreview(
        noteId: number,
        previewKind: string,
      ): void {
        if (!validPreviewKinds.has(previewKind)) {
          return;
        }

        navigateToTableRoute(slideshowRoute(noteId, { previewKind }));
      },
      closePreview = function closePreview(noteId: number): void {
        navigateToTableRoute(slideshowRoute(noteId), { replace: true });
      },
      movePreview = function movePreview(offset: number): void {
        const target = resolveMovedPreview(
          currentRoute,
          slideshowNotes,
          offset,
        );

        if (!target) {
          return;
        }

        navigateToTableRoute(
          slideshowRoute(target.noteId, { previewKind: target.previewKind }),
        );
      },
      jumpToPreview = function jumpToPreview(position: number): void {
        const target = resolveJumpPreview({
          currentRoute,
          position,
          slideshowNotes,
        });

        if (!target) {
          return;
        }

        navigateToTableRoute(
          slideshowRoute(target.noteId, { previewKind: target.previewKind }),
        );
      },
      doesJumpPreview = function doesJumpPreview(
        edge: "start" | "end",
      ): boolean {
        const target = resolveJumpPreviewEdge({
          currentRoute,
          edge,
          slideshowNotes,
        });

        if (!target) {
          return false;
        }

        navigateToTableRoute(
          slideshowRoute(target.noteId, { previewKind: target.previewKind }),
        );

        return true;
      };

    // Keep the route and the slideshow list in step: a route naming a note the
    // List no longer holds goes back to the table. The list itself is derived
    // Above from the live rows and the route's own context.
    {
      const syncSlideshowNavigation = useEffectEvent(() => {
        syncSlideshowRoute({
          currentRoute,
          loading,
          navigateToTableRoute,
          notes,
          pendingSlideshowLandingRef: pendingSlideshowLandingReference,
          slideshowBaseNotes,
          slideshowRoute,
        });
      });

      useEffect(() => {
        syncSlideshowNavigation();
      }, [
        collectionId,
        currentRoute,
        loading,
        notes,
        orderedNotes,
        slideshowContextNotes,
      ]);
    }

    return {
      changeSlideshowIndex,
      closePreview,
      closeSlideshow,
      jumpPreview: doesJumpPreview,
      jumpToPreview,
      movePreview,
      navigateToTableRoute,
      openPreview,
      openSlideshow,
      pendingSlideshowLandingRef: pendingSlideshowLandingReference,
      slideshowFilterConditions,
      slideshowIndex,
      slideshowNotes,
      slideshowOpen,
      slideshowRoute,
      slideshowRouteActive,
    };
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { PendingSlideshowLanding } from "./table-slideshow-view";

export default useTableSlideshow;
