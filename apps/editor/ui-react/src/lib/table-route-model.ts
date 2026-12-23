import type DomainTypes from "../types/domain";
import type TableRouteShape from "./table-route-types";

type TableRoute = TableRouteShape;

// The two sides a preview can show, in walk order.
const previewKinds = ["front", "back"] as const,
  validPreviewKinds = new Set<string>(previewKinds),
  filterFieldNames = new Set<string>([
    "all",
    "collection_name",
    "catalog_number",
    "denomination",
    "issue_date",
    "grading_company",
    "grade",
    "serial",
    "tags",
  ]),
  isFilterField = function isFilterField(
    value: string,
  ): value is DomainTypes.FilterField {
    return filterFieldNames.has(value);
  },
  emptyTableRoute = function emptyTableRoute(): TableRoute {
    return {
      afterId: undefined,
      beforeId: undefined,
      kind: "table",
      noteId: undefined,
      overlayCreate: false,
      overlayEdit: false,
      previewKind: undefined,
      slideshowCollectionId: undefined,
      slideshowConditions: undefined,
      slideshowFilters: undefined,
      slideshowQuery: undefined,
      slideshowSortDirection: undefined,
      slideshowSortKey: undefined,
    };
  },
  // A route whose overlay is creating a new Note, or a top-level create route.
  isCreateRoute = function isCreateRoute(route: TableRoute): boolean {
    return route.kind === "create" || route.overlayCreate;
  },
  // A route that edits an existing Note, either directly or over the slideshow.
  isEditNoteRoute = function isEditNoteRoute(route: TableRoute): boolean {
    return (route.kind === "edit" || route.overlayEdit) && !route.overlayCreate;
  },
  // Whether a slideshow URL carries the filter and sort snapshot it was opened
  // With. A plain slideshow link walks the table's own order instead.
  hasSlideshowContext = function hasSlideshowContext(
    route?: TableRoute,
  ): boolean {
    return (
      route?.kind === "slideshow" &&
      (route.slideshowCollectionId !== undefined ||
        route.slideshowConditions !== undefined ||
        route.slideshowFilters !== undefined ||
        route.slideshowQuery !== undefined ||
        route.slideshowSortKey !== undefined ||
        route.slideshowSortDirection !== undefined)
    );
  },
  tableRouteModelModule = {
    emptyTableRoute,
    hasSlideshowContext,
    isCreateRoute,
    isEditNoteRoute,
    isFilterField,
    previewKinds,
    validPreviewKinds,
  };

export default tableRouteModelModule;
