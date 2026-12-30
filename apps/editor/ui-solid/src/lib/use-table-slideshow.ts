/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/one-var, eslint/sort-imports, import/no-named-export, typescript/consistent-return, typescript/consistent-type-imports, typescript/prefer-readonly-parameter-types -- Table slideshow exposes reactive model fields and route-sync effects through one handle. */
import { createEffect, createMemo, untrack } from "solid-js";
import type DomainTypes from "../types/domain";
import type { TableRoute } from "./table-route";
import tableSlideshowSyncModule from "./table-slideshow-sync";
import tableSlideshowViewModule, {
  type PendingSlideshowLanding,
  type UseTableSlideshowOptions,
} from "./table-slideshow-view";
import tableSlideshowHelpersModule from "./use-table-slideshow-helpers";

type SlideshowView = ReturnType<
  typeof tableSlideshowViewModule.deriveSlideshowView
>;

type SlideshowNavigation = ReturnType<
  typeof import("./use-table-slideshow-route").default.createNavigation
>;

type SlideshowActions = ReturnType<
  typeof import("./use-table-slideshow-actions").default.createActions
>;

interface TableSlideshowHandle extends SlideshowActions, SlideshowNavigation {
  readonly pendingSlideshowLandingRef: LockedReferenceObject<
    PendingSlideshowLanding | undefined
  >;
  readonly slideshowFilterConditions: SlideshowView["slideshowFilterConditions"];
  readonly slideshowIndex: SlideshowView["slideshowIndex"];
  readonly slideshowNotes: SlideshowView["slideshowNotes"];
  readonly slideshowOpen: SlideshowView["slideshowOpen"];
  readonly slideshowRouteActive: SlideshowView["slideshowRouteActive"];
}

const { buildSlideshowContextNotes, resolveSlideshowContextParameters } =
    tableSlideshowViewModule,
  { createSlideshowModel } = tableSlideshowHelpersModule,
  { syncSlideshowRoute } = tableSlideshowSyncModule,
  conditionContextKey = function conditionContextKey(
    condition: DomainTypes.FilterCondition,
  ): readonly [DomainTypes.FilterField, boolean, string] {
    return [condition.field, condition.negated, condition.value];
  },
  slideshowContextKey = function slideshowContextKey(
    route: TableRoute,
  ): string {
    const context = resolveSlideshowContextParameters(route);
    if (!context) {
      return "";
    }
    return JSON.stringify({
      conditions: context.conditions.map(conditionContextKey),
      sortDirection: context.sortDirection,
      sortKey: context.sortKey,
    });
  },
  useTableSlideshow = function useTableSlideshow(
    options: UseTableSlideshowOptions,
  ): TableSlideshowHandle {
    const pendingSlideshowLandingReference: LockedReferenceObject<
        PendingSlideshowLanding | undefined
      > = { current: undefined },
      slideshowContextKeyMemo = createMemo(() =>
        slideshowContextKey(options.currentRoute),
      ),
      slideshowContextNotes = createMemo(() => {
        slideshowContextKeyMemo();
        return buildSlideshowContextNotes(
          untrack(() => options.currentRoute),
          options.notes,
        );
      }),
      model = createMemo(() =>
        createSlideshowModel(options, slideshowContextNotes()),
      );
    createEffect(
      () => {
        const currentModel = model();
        return {
          currentRoute: options.currentRoute,
          loading: options.loading,
          navigateToTableRoute: currentModel.navigation.navigateToTableRoute,
          notes: options.notes,
          pendingSlideshowLandingRef: pendingSlideshowLandingReference,
          slideshowBaseNotes: currentModel.sync.slideshowBaseNotes,
          slideshowRoute: currentModel.navigation.slideshowRoute,
        };
      },
      (syncContext) => {
        syncSlideshowRoute(syncContext);
      },
    );
    const currentModel = (): ReturnType<typeof createSlideshowModel> => model();
    return {
      changeSlideshowIndex: (updater): void => {
        currentModel().actions.changeSlideshowIndex(updater);
      },
      closePreview: (noteId): void => {
        currentModel().actions.closePreview(noteId);
      },
      closeSlideshow: (): void => {
        currentModel().actions.closeSlideshow();
      },
      jumpPreview: (edge): boolean => currentModel().actions.jumpPreview(edge),
      jumpToPreview: (position): void => {
        currentModel().actions.jumpToPreview(position);
      },
      movePreview: (offset): void => {
        currentModel().actions.movePreview(offset);
      },
      navigateToTableRoute: (nextRoute, routeOptions): void => {
        currentModel().navigation.navigateToTableRoute(nextRoute, routeOptions);
      },
      openPreview: (noteId, kind): void => {
        currentModel().actions.openPreview(noteId, kind);
      },
      openSlideshow: (startId): void => {
        currentModel().actions.openSlideshow(startId);
      },
      get pendingSlideshowLandingRef(): LockedReferenceObject<
        PendingSlideshowLanding | undefined
      > {
        return pendingSlideshowLandingReference;
      },
      get slideshowFilterConditions(): SlideshowView["slideshowFilterConditions"] {
        return currentModel().view.slideshowFilterConditions;
      },
      get slideshowIndex(): SlideshowView["slideshowIndex"] {
        return currentModel().view.slideshowIndex;
      },
      get slideshowNotes(): SlideshowView["slideshowNotes"] {
        return currentModel().view.slideshowNotes;
      },
      get slideshowOpen(): SlideshowView["slideshowOpen"] {
        return currentModel().view.slideshowOpen;
      },
      slideshowRoute: (noteId, overrides) =>
        currentModel().navigation.slideshowRoute(noteId, overrides),
      get slideshowRouteActive(): SlideshowView["slideshowRouteActive"] {
        return currentModel().view.slideshowRouteActive;
      },
    };
  };

export default useTableSlideshow;
