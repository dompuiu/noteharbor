/* oxlint-disable typescript/prefer-readonly-parameter-types -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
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
  slideshowContextFromRouteSolid = function slideshowContextFromRouteSolid(
    routeSolid: TableRoute,
  ): TableSlideshowContext | undefined {
    if (routeSolid.kind === "slideshow" && hasSlideshowContext(routeSolid)) {
      return {
        slideshowCollectionId: routeSolid.slideshowCollectionId,
        slideshowConditions: routeSolid.slideshowConditions,
        slideshowSortDirection: routeSolid.slideshowSortDirection,
        slideshowSortKey: routeSolid.slideshowSortKey,
      };
    }

    return undefined;
  },
  defaultSlideshowContextSolid = function defaultSlideshowContextSolid(
    optionsSolid: UseTableSlideshowOptions,
  ): TableSlideshowContext {
    return {
      slideshowCollectionId: resolveSlideshowCollectionId(
        optionsSolid.collectionId,
      ),
      slideshowConditions: optionsSolid.conditions,
      slideshowSortDirection: optionsSolid.sortDirection,
      slideshowSortKey: optionsSolid.sortKey,
    };
  },
  slideshowRouteForSolid = function slideshowRouteForSolid(
    noteIdSolid: number | undefined,
    overridesSolid: Readonly<Partial<TableRoute>>,
    contextSolid: TableSlideshowContext,
  ): TableRouteInput {
    return {
      kind: "slideshow",
      noteId: noteIdSolid,
      overlayCreate: false,
      overlayEdit: false,
      previewKind: undefined,
      ...contextSolid,
      ...overridesSolid,
    };
  },
  createSlideshowRouteSolid = function createSlideshowRouteSolid(
    currentRouteSolid: TableRoute,
    optionsSolid: UseTableSlideshowOptions,
  ): SlideshowRouteBuilder {
    const contextSolid =
      slideshowContextFromRouteSolid(currentRouteSolid) ??
      defaultSlideshowContextSolid(optionsSolid);

    return function slideshowRouteSolid(
      noteIdSolid: number | undefined,
      overridesSolid: Readonly<Partial<TableRoute>> = {},
    ): TableRouteInput {
      return slideshowRouteForSolid(noteIdSolid, overridesSolid, contextSolid);
    };
  },
  createNavigateToTableRouteSolid = function createNavigateToTableRouteSolid(
    optionsSolid: UseTableSlideshowOptions,
    pathname: string,
  ): NavigateToTableRoute {
    return function navigateToTableRouteSolid(
      nextRouteSolid: TableRouteInput,
      { replace = false }: { readonly replace?: boolean } = {},
    ): void {
      const nextHashSolid = buildTableHash(nextRouteSolid),
        nextUrlSolid = `${pathname}${nextHashSolid}`;
      optionsSolid.navigate(nextUrlSolid, { replace });
    };
  },
  createNavigationSolid = function createNavigationSolid(
    optionsSolid: UseTableSlideshowOptions,
  ): {
    readonly navigateToTableRoute: NavigateToTableRoute;
    readonly slideshowRoute: SlideshowRouteBuilder;
  } {
    const { pathname } = optionsSolid;
    return {
      navigateToTableRoute: createNavigateToTableRouteSolid(
        optionsSolid,
        pathname,
      ),
      slideshowRoute: createSlideshowRouteSolid(
        optionsSolid.currentRoute,
        optionsSolid,
      ),
    };
  },
  createSlideshowViewSolid = function createSlideshowViewSolid(
    optionsSolid: UseTableSlideshowOptions,
    slideshowContextNotesSolid: ReturnType<
      typeof tableSlideshowViewModule.buildSlideshowContextNotes
    >,
  ): SlideshowView {
    return deriveSlideshowView({
      conditions: optionsSolid.conditions,
      currentRoute: optionsSolid.currentRoute,
      loading: optionsSolid.loading,
      orderedNotes: optionsSolid.orderedNotes,
      slideshowContextNotes: slideshowContextNotesSolid,
    });
  },
  useTableSlideshowRouteHelpersSolid = {
    createNavigation: createNavigationSolid,
    createSlideshowView: createSlideshowViewSolid,
    emptyTableRoute,
  };

export default useTableSlideshowRouteHelpersSolid;
