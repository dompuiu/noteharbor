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
  syncCreateSlideshowRoute = function syncCreateSlideshowRoute(
    currentRoute: SlideshowRoute,
    notes: readonly DomainTypes.Note[],
    navigateToTableRoute: SlideshowSyncContext["navigateToTableRoute"],
  ): void {
    const createReferenceId = currentRoute.afterId ?? currentRoute.beforeId;

    if (
      createReferenceId !== undefined &&
      createReferenceId !== 0 &&
      notes.every((note) => note.id !== createReferenceId)
    ) {
      navigateToTableRoute({ kind: "create" }, { replace: true });
    }
  },
  syncEditSlideshowRoute = function syncEditSlideshowRoute(
    currentRoute: SlideshowRoute,
    notes: readonly DomainTypes.Note[],
    navigateToTableRoute: SlideshowSyncContext["navigateToTableRoute"],
  ): void {
    if (notes.every((note) => note.id !== currentRoute.noteId)) {
      navigateToTableRoute(emptyTableRoute(), { replace: true });
    }
  },
  pendingLandingRoute = function pendingLandingRoute(
    pendingLanding: PendingSlideshowLanding,
    slideshowRoute: SlideshowSyncContext["slideshowRoute"],
  ): TableRouteInput {
    if (pendingLanding.landingId === undefined) {
      return emptyTableRoute();
    }

    return slideshowRoute(pendingLanding.landingId);
  },
  // A delete that removed this route's note recorded where to land. The
  // Route itself is intentionally still on the removed note for the render
  // This effect runs for, so consume the intent instead of treating the
  // Hand-off as a vanished slide.
  resolveMissingSlideshowTarget = function resolveMissingSlideshowTarget(
    options: SlideshowActiveSyncContext,
  ): void {
    const pendingLanding = options.pendingSlideshowLandingRef.current;

    if (
      pendingLanding &&
      pendingLanding.removedId === options.currentRoute.noteId
    ) {
      Reflect.set(options.pendingSlideshowLandingRef, "current", undefined);
      options.navigateToTableRoute(
        pendingLandingRoute(pendingLanding, options.slideshowRoute),
        { replace: true },
      );
      return;
    }
    options.navigateToTableRoute(emptyTableRoute(), { replace: true });
  },
  slideshowRouteWithoutPreview = function slideshowRouteWithoutPreview(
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
  fixInvalidSlideshowPreview = function fixInvalidSlideshowPreview(
    currentRoute: SlideshowRoute,
    navigateToTableRoute: SlideshowSyncContext["navigateToTableRoute"],
  ): void {
    if (
      currentRoute.previewKind !== undefined &&
      currentRoute.previewKind.length > 0 &&
      !validPreviewKinds.has(currentRoute.previewKind)
    ) {
      navigateToTableRoute(slideshowRouteWithoutPreview(currentRoute), {
        replace: true,
      });
    }
  },
  syncActiveSlideshowRoute = function syncActiveSlideshowRoute(
    options: SlideshowActiveSyncContext,
  ): void {
    const { currentRoute, slideshowBaseNotes } = options,
      targetIndex = slideshowBaseNotes?.findIndex(
        (note) => note.id === currentRoute.noteId,
      );

    if (targetIndex === undefined || targetIndex < 0) {
      resolveMissingSlideshowTarget(options);
      return;
    }
    fixInvalidSlideshowPreview(currentRoute, options.navigateToTableRoute);
  },
  syncSlideshowRoute = function syncSlideshowRoute(
    options: SlideshowSyncContext,
  ): void {
    const { currentRoute, notes, navigateToTableRoute } = options;

    if (options.loading || currentRoute.kind === "table") {
      return;
    }
    if (currentRoute.kind === "create") {
      syncCreateSlideshowRoute(currentRoute, notes, navigateToTableRoute);
      return;
    }
    if (currentRoute.kind === "edit") {
      syncEditSlideshowRoute(currentRoute, notes, navigateToTableRoute);
      return;
    }
    syncActiveSlideshowRoute(options);
  },
  tableSlideshowSyncModule = {
    syncSlideshowRoute,
  };

export default tableSlideshowSyncModule;
