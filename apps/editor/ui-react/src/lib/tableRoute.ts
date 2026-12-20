import type {
  FilterCondition,
  FilterField,
  SortDirection,
} from "../types/domain";
import noteViewModule from "./noteView";
import routesModule from "./routes";
import tableColumnsModule from "./tableColumns";
import tableFiltersModule from "./tableFilters";
import textValue from "./text";

let { makeCondition, parseFilterInput } = tableFiltersModule,
  { noteEditorHash, parseNoteEditorHash } = routesModule,
  { parseConditionsParam, serializeConditions } = noteViewModule,
  { slideshowFilterKeys, validSortKeys } = tableColumnsModule;

// The Table screen's URL: what the hash names, and how a route becomes a hash
// Again. Parsing and building live together so a link the screen writes always
// Reads back to the route it came from.

const PREVIEW_KIND_SEGMENT_INDEX = 3,
  // The two sides a preview can show, in walk order.
  previewKinds = ["front", "back"] as const,
  validPreviewKinds = new Set<string>(previewKinds),
  slideshowFilterParamPrefix = "f_",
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
    return route.kind === "create" || Boolean(route.overlayCreate);
  },
  // A route that edits an existing Note, either directly or over the slideshow.
  isEditNoteRoute = function isEditNoteRoute(route: TableRoute): boolean {
    return (
      (route.kind === "edit" || Boolean(route.overlayEdit)) &&
      !route.overlayCreate
    );
  },
  // Whether a slideshow URL carries the filter and sort snapshot it was opened
  // With. A plain slideshow link walks the table's own order instead.
  hasSlideshowContext = function hasSlideshowContext(
    route: TableRoute | undefined,
  ): boolean {
    return Boolean(
      route &&
      route.kind === "slideshow" &&
      (route.slideshowCollectionId != undefined ||
        route.slideshowConditions != undefined ||
        route.slideshowFilters != undefined ||
        route.slideshowQuery != undefined ||
        route.slideshowSortKey != undefined ||
        route.slideshowSortDirection != undefined),
    );
  },
  // The table behind a cold-opened slideshow mirrors the URL's chip snapshot.
  // Older links carry `f_<column>` filters and `q`; both still parse.
  filterConditionsValue = function filterConditionsValue(
    field: FilterField,
    raw: string,
  ): FilterCondition[] {
    const { conditions, tooWide } = parseFilterInput(field, raw);

    // A hand-written link can only carry a range past the cap by accident;
    // There is no field to keep the draft in, so keep its text as written
    // Rather than opening to no filter at all.
    if (tooWide) {
      return parseFilterInput(field, raw, { expandRanges: false }).conditions;
    }
    return conditions;
  },
  conditionsFromRoute = function conditionsFromRoute(
    route: TableRoute,
  ): FilterCondition[] {
    if (route.kind !== "slideshow") {
      return [];
    }

    const parsed = [...(route.slideshowConditions ?? [])];

    for (const [key, raw] of Object.entries(route.slideshowFilters ?? {})) {
      parsed.push(...filterConditionsValue(key as FilterField, raw));
    }

    if (route.slideshowQuery) {
      parsed.push(makeCondition("all", route.slideshowQuery));
    }

    return parsed;
  },
  parsePositiveInteger = function parsePositiveInteger(
    value: unknown,
  ): number | undefined {
    const parsedValue = Number.parseInt(textValue(value ?? ""), 10);
    if (Number.isInteger(parsedValue) && parsedValue > 0) {
      return parsedValue;
    }
    return undefined;
  },
  slideshowFilterParamName = function slideshowFilterParamName(
    key: string,
  ): string {
    return `${slideshowFilterParamPrefix}${key}`;
  },
  slideshowFilterRawValue = function slideshowFilterRawValue(
    params: URLSearchParams,
    key: string,
  ): string {
    return String(params.get(slideshowFilterParamName(key)) ?? "");
  },
  parseSlideshowFilters = function parseSlideshowFilters(
    params: URLSearchParams,
  ): Record<string, string> | undefined {
    const hasFilterParam = slideshowFilterKeys.some((key) =>
        params.has(slideshowFilterParamName(key)),
      ),
      filters: Record<string, string> = {};

    if (!hasFilterParam) {
      return undefined;
    }

    for (const key of slideshowFilterKeys) {
      const value = slideshowFilterRawValue(params, key);

      if (value.trim()) {
        filters[key] = value;
      }
    }

    return filters;
  },
  parseSlideshowSortKey = function parseSlideshowSortKey(
    value: unknown,
  ): string | undefined {
    const normalized = textValue(value ?? "").trim();
    if (validSortKeys.has(normalized)) {
      return normalized;
    }
    return undefined;
  },
  parseSlideshowSortDirection = function parseSlideshowSortDirection(
    value: unknown,
  ): SortDirection | undefined {
    const normalized = textValue(value ?? "")
      .trim()
      .toLowerCase();
    if (normalized === "asc" || normalized === "desc") {
      return normalized;
    }
    return undefined;
  },
  parseSlideshowQuery = function parseSlideshowQuery(
    value: unknown,
  ): string | undefined {
    const normalized = textValue(value ?? "").trim();
    return normalized || undefined;
  },
  parseCreateHash = function parseCreateHash(
    params: URLSearchParams,
  ): TableRoute {
    return {
      ...emptyTableRoute(),
      afterId: parsePositiveInteger(params.get("after")),
      beforeId: parsePositiveInteger(params.get("before")),
      kind: "create",
    };
  },
  parsePreviewKind = function parsePreviewKind(
    segments: string[],
  ): string | undefined {
    if (segments[2] === "preview" && segments[PREVIEW_KIND_SEGMENT_INDEX]) {
      return String(segments[PREVIEW_KIND_SEGMENT_INDEX]).toLowerCase();
    }
    return undefined;
  },
  parseSlideshowConditions = function parseSlideshowConditions(
    params: URLSearchParams,
  ): FilterCondition[] | undefined {
    if (params.has("fc")) {
      return parseConditionsParam(params.get("fc"));
    }
    return undefined;
  },
  parseSlideshowHash = function parseSlideshowHash(
    segments: string[],
    params: URLSearchParams,
  ): TableRoute {
    const noteId = parsePositiveInteger(segments[1]);

    if (!noteId) {
      return emptyTableRoute();
    }

    return {
      ...emptyTableRoute(),
      kind: "slideshow",
      noteId,
      overlayCreate: params.get("overlay") === "create",
      overlayEdit: params.get("overlay") === "edit",
      previewKind: parsePreviewKind(segments),
      slideshowCollectionId: parsePositiveInteger(params.get("collection")),
      slideshowConditions: parseSlideshowConditions(params),
      slideshowFilters: parseSlideshowFilters(params),
      slideshowQuery: parseSlideshowQuery(params.get("q")),
      slideshowSortDirection: parseSlideshowSortDirection(params.get("dir")),
      slideshowSortKey: parseSlideshowSortKey(params.get("sort")),
    };
  },
  parseEditedHash = function parseEditedHash(
    normalizedHash: string,
  ): TableRoute | undefined {
    const editedNoteId = parseNoteEditorHash(normalizedHash);

    if (editedNoteId != undefined) {
      return {
        ...emptyTableRoute(),
        kind: "edit",
        noteId: editedNoteId,
      };
    }
    return undefined;
  },
  parseHashSegments = function parseHashSegments(
    normalizedHash: string,
  ): TableRoute {
    const [rawPath, rawQuery = ""] = normalizedHash.split("?"),
      segments = rawPath.split("/").filter(Boolean),
      params = new URLSearchParams(rawQuery);

    if (segments[0] === "new") {
      return parseCreateHash(params);
    }

    if (segments[0] === "slideshow") {
      return parseSlideshowHash(segments, params);
    }

    return emptyTableRoute();
  },
  parseTableHash = function parseTableHash(hash: string): TableRoute {
    const normalizedHash = String(hash).replace(/^#/, "");

    if (!normalizedHash) {
      return emptyTableRoute();
    }

    return parseEditedHash(normalizedHash) ?? parseHashSegments(normalizedHash);
  },
  hashQuerySuffix = function hashQuerySuffix(params: URLSearchParams): string {
    const query = params.toString();
    if (query) {
      return `?${query}`;
    }
    return "";
  },
  buildCreateHash = function buildCreateHash(route: TableRouteInput): string {
    const params = new URLSearchParams();

    if (route.afterId) {
      params.set("after", String(route.afterId));
    } else if (route.beforeId) {
      params.set("before", String(route.beforeId));
    }

    return `#new${hashQuerySuffix(params)}`;
  },
  setSlideshowOverlayParam = function setSlideshowOverlayParam(
    params: URLSearchParams,
    route: TableRouteInput,
  ): void {
    if (route.overlayEdit) {
      params.set("overlay", "edit");
      return;
    }
    if (route.overlayCreate) {
      params.set("overlay", "create");
    }
  },
  setSlideshowCollectionParam = function setSlideshowCollectionParam(
    params: URLSearchParams,
    route: TableRouteInput,
  ): void {
    if (Number.isInteger(route.slideshowCollectionId)) {
      params.set("collection", String(route.slideshowCollectionId));
    }
  },
  setSlideshowConditionsParam = function setSlideshowConditionsParam(
    params: URLSearchParams,
    route: TableRouteInput,
  ): void {
    if (route.slideshowConditions) {
      params.set("fc", serializeConditions(route.slideshowConditions));
    }
  },
  setSlideshowSortParams = function setSlideshowSortParams(
    params: URLSearchParams,
    route: TableRouteInput,
  ): void {
    if (route.slideshowSortKey) {
      params.set("sort", String(route.slideshowSortKey));
    }

    if (route.slideshowSortDirection) {
      params.set("dir", String(route.slideshowSortDirection));
    }
  },
  buildSlideshowParams = function buildSlideshowParams(
    route: TableRouteInput,
  ): URLSearchParams {
    const params = new URLSearchParams();

    setSlideshowOverlayParam(params, route);
    setSlideshowCollectionParam(params, route);
    setSlideshowConditionsParam(params, route);
    setSlideshowSortParams(params, route);

    return params;
  },
  buildSlideshowPath = function buildSlideshowPath(
    route: TableRouteInput,
  ): string {
    let path = `#slideshow/${route.noteId}`;

    if (route.previewKind) {
      path += `/preview/${route.previewKind}`;
    }

    return path;
  },
  buildSlideshowHash = function buildSlideshowHash(
    route: TableRouteInput,
  ): string {
    const path = buildSlideshowPath(route),
      params = buildSlideshowParams(route);
    return `${path}${hashQuerySuffix(params)}`;
  },
  buildTableHash = function buildTableHash(
    route: TableRouteInput | undefined,
  ): string {
    if (!route || route.kind === "table") {
      return "";
    }

    if (route.kind === "create") {
      return buildCreateHash(route);
    }

    if (route.kind === "edit" && route.noteId) {
      return noteEditorHash(route.noteId);
    }

    if (route.kind === "slideshow" && route.noteId) {
      return buildSlideshowHash(route);
    }

    return "";
  },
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

type TableRouteKind = "table" | "create" | "edit" | "slideshow";

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export interface TableRoute {
  afterId: number | undefined;
  beforeId: number | undefined;
  kind: TableRouteKind;
  noteId: number | undefined;
  overlayCreate: boolean;
  overlayEdit: boolean;
  previewKind: string | undefined;
  slideshowCollectionId: number | undefined;
  slideshowConditions: FilterCondition[] | undefined;
  slideshowFilters: Record<string, string> | undefined;
  slideshowQuery: string | undefined;
  slideshowSortDirection: SortDirection | undefined;
  slideshowSortKey: string | undefined;
}

/** A route input: any subset of the full route plus the one required kind. */
// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type TableRouteInput = Partial<TableRoute> & Pick<TableRoute, "kind">;

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type TableSlideshowContext = Pick<
  TableRoute,
  | "slideshowCollectionId"
  | "slideshowConditions"
  | "slideshowSortDirection"
  | "slideshowSortKey"
>;

export default tableRouteModule;
