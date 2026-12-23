import type TableRouteShape from "./table-route-types";
import tableRouteBuildModule from "./table-route-build";
import tableRouteModelModule from "./table-route-model";
import tableRouteParseModule from "./table-route-parse";

type TableRoute = TableRouteShape;

// The Table screen's URL: what the hash names, and how a route becomes a hash
// Again. Parsing and building live together so a link the screen writes always
// Reads back to the route it came from.
const { buildTableHash } = tableRouteBuildModule,
  {
    emptyTableRoute,
    hasSlideshowContext,
    isCreateRoute,
    isEditNoteRoute,
    previewKinds,
    validPreviewKinds,
  } = tableRouteModelModule,
  { conditionsFromRoute, parseTableHash } = tableRouteParseModule,
  tableRouteModule = {
    buildTableHash,
    conditionsFromRoute,
    emptyTableRoute,
    hasSlideshowContext,
    isCreateRoute,
    isEditNoteRoute,
    parseTableHash,
    previewKinds,
    validPreviewKinds,
  };

type TableRouteInput = Readonly<Partial<TableRoute>> &
  Readonly<Pick<TableRoute, "kind">>;

type TableSlideshowContext = Readonly<
  Pick<
    TableRoute,
    | "slideshowCollectionId"
    | "slideshowConditions"
    | "slideshowSortDirection"
    | "slideshowSortKey"
  >
>;

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type { TableRoute, TableRouteInput, TableSlideshowContext };

export default tableRouteModule;
