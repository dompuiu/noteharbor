import tableRouteModule, {
  type TableRoute,
  type TableRouteInput,
  type TableSlideshowContext,
} from "./table-route";
import tableSlideshowViewModule, {
  type UseTableSlideshowOptions,
} from "./table-slideshow-view";

type SlideshowView = ReturnType<
  typeof tableSlideshowViewModule.deriveSlideshowView
>;

type SlideshowRouteBuilder = (
  noteId: number | undefined,
  overrides?: Readonly<Partial<TableRoute>>,
) => TableRouteInput;

type NavigateToTableRoute = (
  nextRoute: TableRouteInput,
  options?: { readonly replace?: boolean },
) => void;

const { buildTableHash, emptyTableRoute, hasSlideshowContext } =
    tableRouteModule,
  { deriveSlideshowView, resolveSlideshowCollectionId } =
    tableSlideshowViewModule,
  slideshowContextFromRoute = function slideshowContextFromRoute(
    route: TableRoute,
  ): TableSlideshowContext | undefined {
    if (route.kind === "slideshow" && hasSlideshowContext(route)) {
      return {
        slideshowCollectionId: route.slideshowCollectionId,
        slideshowConditions: route.slideshowConditions,
        slideshowSortDirection: route.slideshowSortDirection,
        slideshowSortKey: route.slideshowSortKey,
      };
    }

    return undefined;
  },
  defaultSlideshowContext = function defaultSlideshowContext(
    options: UseTableSlideshowOptions,
  ): TableSlideshowContext {
    return {
      slideshowCollectionId: resolveSlideshowCollectionId(options.collectionId),
      slideshowConditions: options.conditions,
      slideshowSortDirection: options.sortDirection,
      slideshowSortKey: options.sortKey,
    };
  },
  slideshowRouteFor = function slideshowRouteFor(
    noteId: number | undefined,
    overrides: Readonly<Partial<TableRoute>>,
    context: TableSlideshowContext,
  ): TableRouteInput {
    return {
      kind: "slideshow",
      noteId,
      overlayCreate: false,
      overlayEdit: false,
      previewKind: undefined,
      ...context,
      ...overrides,
    };
  },
  createSlideshowRoute = function createSlideshowRoute(
    currentRoute: TableRoute,
    options: UseTableSlideshowOptions,
  ): SlideshowRouteBuilder {
    const context =
      slideshowContextFromRoute(currentRoute) ??
      defaultSlideshowContext(options);

    return function slideshowRoute(
      noteId: number | undefined,
      overrides: Readonly<Partial<TableRoute>> = {},
    ): TableRouteInput {
      return slideshowRouteFor(noteId, overrides, context);
    };
  },
  createNavigateToTableRoute = function createNavigateToTableRoute(
    options: UseTableSlideshowOptions,
  ): NavigateToTableRoute {
    return function navigateToTableRoute(
      nextRoute: TableRouteInput,
      { replace = false }: { readonly replace?: boolean } = {},
    ): void {
      const nextHash = buildTableHash(nextRoute),
        nextUrl = `${options.pathname}${nextHash}`;
      options.navigate(nextUrl, { replace });
    };
  },
  createNavigation = function createNavigation(
    options: UseTableSlideshowOptions,
  ): {
    readonly navigateToTableRoute: NavigateToTableRoute;
    readonly slideshowRoute: SlideshowRouteBuilder;
  } {
    return {
      navigateToTableRoute: createNavigateToTableRoute(options),
      slideshowRoute: createSlideshowRoute(options.currentRoute, options),
    };
  },
  createSlideshowView = function createSlideshowView(
    options: UseTableSlideshowOptions,
    slideshowContextNotes: ReturnType<
      typeof tableSlideshowViewModule.buildSlideshowContextNotes
    >,
  ): SlideshowView {
    return deriveSlideshowView({
      conditions: options.conditions,
      currentRoute: options.currentRoute,
      loading: options.loading,
      orderedNotes: options.orderedNotes,
      slideshowContextNotes,
    });
  },
  useTableSlideshowRouteHelpers = {
    createNavigation,
    createSlideshowView,
    emptyTableRoute,
  };

export default useTableSlideshowRouteHelpers;
