import tableSlideshowViewModule, {
  type PendingSlideshowLanding,
  type UseTableSlideshowOptions,
} from "./table-slideshow-view";
import { useEffect, useEffectEvent } from "react";
import tableSlideshowActionsModule from "./use-table-slideshow-actions";
import tableSlideshowRouteModule from "./use-table-slideshow-route";
import tableSlideshowSyncModule from "./table-slideshow-sync";

type SlideshowView = ReturnType<
  typeof tableSlideshowViewModule.deriveSlideshowView
>;

type SlideshowContextNotes = ReturnType<
  typeof tableSlideshowViewModule.buildSlideshowContextNotes
>;

type SlideshowNavigation = ReturnType<
  typeof tableSlideshowRouteModule.createNavigation
>;

type SlideshowActions = ReturnType<
  typeof tableSlideshowActionsModule.createActions
>;

interface SlideshowModel {
  readonly actions: SlideshowActions;
  readonly navigation: SlideshowNavigation;
  readonly sync: {
    readonly slideshowBaseNotes: SlideshowView["slideshowBaseNotes"];
    readonly slideshowContextNotes: SlideshowContextNotes;
  };
  readonly view: SlideshowView;
}

interface SlideshowHandleFields extends SlideshowActions, SlideshowNavigation {
  readonly slideshowFilterConditions: SlideshowView["slideshowFilterConditions"];
  readonly slideshowIndex: SlideshowView["slideshowIndex"];
  readonly slideshowNotes: SlideshowView["slideshowNotes"];
  readonly slideshowOpen: SlideshowView["slideshowOpen"];
  readonly slideshowRouteActive: SlideshowView["slideshowRouteActive"];
}

type PendingSlideshowLandingReference = LockedReferenceObject<
  PendingSlideshowLanding | undefined
>;

const { buildSlideshowContextNotes } = tableSlideshowViewModule,
  { syncSlideshowRoute } = tableSlideshowSyncModule,
  { createActions } = tableSlideshowActionsModule,
  { createNavigation, createSlideshowView } = tableSlideshowRouteModule,
  createSlideshowModel = function createSlideshowModel(
    options: UseTableSlideshowOptions,
  ): SlideshowModel {
    const slideshowContextNotes = buildSlideshowContextNotes(
        options.currentRoute,
        options.notes,
      ),
      view = createSlideshowView(options, slideshowContextNotes),
      navigation = createNavigation(options);

    return {
      actions: createActions({ navigation, options, view }),
      navigation,
      sync: {
        slideshowBaseNotes: view.slideshowBaseNotes,
        slideshowContextNotes,
      },
      view,
    };
  },
  slideshowSyncOptions = function slideshowSyncOptions(
    options: UseTableSlideshowOptions,
    model: SlideshowModel,
    pendingSlideshowLandingReference: PendingSlideshowLandingReference,
  ): Parameters<typeof syncSlideshowRoute>[0] {
    return {
      currentRoute: options.currentRoute,
      loading: options.loading,
      navigateToTableRoute: model.navigation.navigateToTableRoute,
      notes: options.notes,
      pendingSlideshowLandingRef: pendingSlideshowLandingReference,
      slideshowBaseNotes: model.sync.slideshowBaseNotes,
      slideshowRoute: model.navigation.slideshowRoute,
    };
  },
  syncRouteFor = function syncRouteFor(
    options: UseTableSlideshowOptions,
    model: SlideshowModel,
    pendingSlideshowLandingReference: PendingSlideshowLandingReference,
  ): void {
    syncSlideshowRoute(
      slideshowSyncOptions(options, model, pendingSlideshowLandingReference),
    );
  },
  useSlideshowEffect = function useSlideshowEffect(
    options: UseTableSlideshowOptions,
    slideshowContextNotes: SlideshowContextNotes,
    sync: () => void,
  ): void {
    const { collectionId, currentRoute, loading, notes, orderedNotes } =
        options,
      runSync = useEffectEvent(sync);

    useEffect(() => {
      runSync();
    }, [
      collectionId,
      currentRoute,
      loading,
      notes,
      orderedNotes,
      slideshowContextNotes,
    ]);
  },
  useSlideshowRouteSync = function useSlideshowRouteSync(
    options: UseTableSlideshowOptions,
    model: SlideshowModel,
    pendingSlideshowLandingReference: PendingSlideshowLandingReference,
  ): void {
    useSlideshowEffect(options, model.sync.slideshowContextNotes, () => {
      syncRouteFor(options, model, pendingSlideshowLandingReference);
    });
  },
  assembleHandle = function assembleHandle(
    model: SlideshowModel,
  ): SlideshowHandleFields {
    return {
      ...model.actions,
      ...model.navigation,
      slideshowFilterConditions: model.view.slideshowFilterConditions,
      slideshowIndex: model.view.slideshowIndex,
      slideshowNotes: model.view.slideshowNotes,
      slideshowOpen: model.view.slideshowOpen,
      slideshowRouteActive: model.view.slideshowRouteActive,
    };
  },
  useTableSlideshowHelpersModule = {
    assembleHandle,
    createSlideshowModel,
    useSlideshowRouteSync,
  };

export default useTableSlideshowHelpersModule;
