/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import tableRouteModule, {
  type TableRoute,
  type TableRouteInput,
} from "./table-route";
import type DomainTypes from "../types/domain";
import type { PendingSlideshowLanding } from "./table-slideshow-view";

type SlideshowRoute = TableRoute;

interface SlideshowSyncContext {
  readonly currentRoute: SlideshowRoute;
  readonly loading: boolean;
  readonly navigateToTableRoute: (
    nextRoute: TableRouteInput,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly notes: readonly DomainTypes.Note[];
  readonly pendingSlideshowLandingRef: LockedReferenceObject<
    PendingSlideshowLanding | undefined
  >;
  readonly slideshowBaseNotes: readonly DomainTypes.Note[] | undefined;
  readonly slideshowRoute: (
    noteId: number | undefined,
    overrides?: Readonly<Partial<TableRoute>>,
  ) => TableRouteInput;
}

interface SlideshowActiveSyncContext {
  readonly currentRoute: SlideshowRoute;
  readonly navigateToTableRoute: (
    nextRoute: TableRouteInput,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly pendingSlideshowLandingRef: LockedReferenceObject<
    PendingSlideshowLanding | undefined
  >;
  readonly slideshowBaseNotes: readonly DomainTypes.Note[] | undefined;
  readonly slideshowRoute: (
    noteId: number | undefined,
    overrides?: Readonly<Partial<TableRoute>>,
  ) => TableRouteInput;
}

const { emptyTableRoute, validPreviewKinds } = tableRouteModule,
  syncCreateSlideshowRouteSolid = function syncCreateSlideshowRouteSolid(
    currentRoute: SlideshowRoute,
    notes: readonly DomainTypes.Note[],
    navigateToTableRoute: SlideshowSyncContext["navigateToTableRoute"],
  ): void {
    const createReferenceIdSolid =
      currentRoute.afterId ?? currentRoute.beforeId;

    if (
      createReferenceIdSolid !== undefined &&
      createReferenceIdSolid !== 0 &&
      notes.every((noteSolid) => noteSolid.id !== createReferenceIdSolid)
    ) {
      navigateToTableRoute({ kind: "create" }, { replace: true });
    }
  },
  syncEditSlideshowRouteSolid = function syncEditSlideshowRouteSolid(
    currentRoute: SlideshowRoute,
    notes: readonly DomainTypes.Note[],
    navigateToTableRoute: SlideshowSyncContext["navigateToTableRoute"],
  ): void {
    if (notes.every((noteSolid) => noteSolid.id !== currentRoute.noteId)) {
      navigateToTableRoute(emptyTableRoute(), { replace: true });
    }
  },
  pendingLandingRouteSolid = function pendingLandingRouteSolid(
    pendingLandingSolid: PendingSlideshowLanding,
    slideshowRouteSolid: SlideshowSyncContext["slideshowRoute"],
  ): TableRouteInput {
    if (pendingLandingSolid.landingId === undefined) {
      return emptyTableRoute();
    }

    return slideshowRouteSolid(pendingLandingSolid.landingId);
  },
  // A delete that removed this route's note recorded where to land. The
  // Route itself is intentionally still on the removed note for the render
  // This effect runs for, so consume the intent instead of treating the
  // Hand-off as a vanished slide.
  resolveMissingSlideshowTargetSolid =
    function resolveMissingSlideshowTargetSolid(
      optionsSolid: SlideshowActiveSyncContext,
    ): void {
      const pendingLandingSolid =
        optionsSolid.pendingSlideshowLandingRef.current;

      if (
        pendingLandingSolid &&
        pendingLandingSolid.removedId === optionsSolid.currentRoute.noteId
      ) {
        Reflect.set(
          optionsSolid.pendingSlideshowLandingRef,
          "current",
          undefined,
        );
        optionsSolid.navigateToTableRoute(
          pendingLandingRouteSolid(
            pendingLandingSolid,
            optionsSolid.slideshowRoute,
          ),
          { replace: true },
        );
        return;
      }
      optionsSolid.navigateToTableRoute(emptyTableRoute(), { replace: true });
    },
  slideshowRouteWithoutPreviewSolid =
    function slideshowRouteWithoutPreviewSolid(
      currentRoute: SlideshowRoute,
    ): TableRouteInput {
      return {
        kind: "slideshow",
        noteId: currentRoute.noteId,
        overlayCreate: currentRoute.overlayCreate,
        overlayEdit: currentRoute.overlayEdit,
        previewKind: undefined,
        slideshowCollectionId: currentRoute.slideshowCollectionId,
        slideshowConditions: currentRoute.slideshowConditions,
        slideshowSortDirection: currentRoute.slideshowSortDirection,
        slideshowSortKey: currentRoute.slideshowSortKey,
      };
    },
  fixInvalidSlideshowPreviewSolid = function fixInvalidSlideshowPreviewSolid(
    currentRoute: SlideshowRoute,
    navigateToTableRoute: SlideshowSyncContext["navigateToTableRoute"],
  ): void {
    if (
      currentRoute.previewKind !== undefined &&
      currentRoute.previewKind.length > 0 &&
      !validPreviewKinds.has(currentRoute.previewKind)
    ) {
      navigateToTableRoute(slideshowRouteWithoutPreviewSolid(currentRoute), {
        replace: true,
      });
    }
  },
  syncActiveSlideshowRouteSolid = function syncActiveSlideshowRouteSolid(
    optionsSolid: SlideshowActiveSyncContext,
  ): void {
    const { currentRoute, slideshowBaseNotes } = optionsSolid,
      targetIndexSolid = slideshowBaseNotes?.findIndex(
        (noteSolid) => noteSolid.id === currentRoute.noteId,
      );

    if (targetIndexSolid === undefined || targetIndexSolid < 0) {
      resolveMissingSlideshowTargetSolid(optionsSolid);
      return;
    }
    fixInvalidSlideshowPreviewSolid(
      currentRoute,
      optionsSolid.navigateToTableRoute,
    );
  },
  syncSlideshowRouteSolid = function syncSlideshowRouteSolid(
    optionsSolid: SlideshowSyncContext,
  ): void {
    const { currentRoute, notes, navigateToTableRoute } = optionsSolid;

    if (optionsSolid.loading || currentRoute.kind === "table") {
      return;
    }
    if (currentRoute.kind === "create") {
      syncCreateSlideshowRouteSolid(currentRoute, notes, navigateToTableRoute);
      return;
    }
    if (currentRoute.kind === "edit") {
      syncEditSlideshowRouteSolid(currentRoute, notes, navigateToTableRoute);
      return;
    }
    syncActiveSlideshowRouteSolid(optionsSolid);
  },
  tableSlideshowSyncModuleSolid = {
    syncSlideshowRoute: syncSlideshowRouteSolid,
  };

export default tableSlideshowSyncModuleSolid;
