import type DomainTypes from "../types/domain";
import noteViewModule from "./note-view";
import routesModule from "./routes";
import tableColumnsModule from "./table-columns";
import tableFiltersModule from "./table-filters";
import textValue from "./text";

// The Table screen's URL: what the hash names, and how a route becomes a hash
// Again. Parsing and building live together so a link the screen writes always
// Reads back to the route it came from.

const { makeCondition, parseFilterInput } = tableFiltersModule,
  { noteEditorHash, parseNoteEditorHash } = routesModule,
  { parseConditionsParam, serializeConditions } = noteViewModule,
  { slideshowFilterKeys, validSortKeys } = tableColumnsModule,
  PREVIEW_KIND_SEGMENT_INDEX = 3,
  // The two sides a preview can show, in walk order.
  previewKinds = ["front", "back"] as const,
  validPreviewKinds = new Set<string>(previewKinds),
  slideshowFilterParameterPrefix = "f_",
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
  // The table behind a cold-opened slideshow mirrors the URL's chip snapshot.
  // Older links carry `f_<column>` filters and `q`; both still parse.
  filterConditionsValue = function filterConditionsValue(
    field: DomainTypes.FilterField,
    raw: string,
  ): readonly DomainTypes.FilterCondition[] {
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
  ): readonly DomainTypes.FilterCondition[] {
    if (route.kind !== "slideshow") {
      return [];
    }

    const parsed = [...(route.slideshowConditions ?? [])],
      rawFilters = Object.entries(route.slideshowFilters ?? {});

    for (const [key, raw] of rawFilters) {
      if (isFilterField(key)) {
        parsed.push(...filterConditionsValue(key, raw));
      }
    }

    if (route.slideshowQuery !== undefined && route.slideshowQuery !== "") {
      parsed.push(makeCondition("all", route.slideshowQuery));
    }

    return parsed;
  },
  parsePositiveInteger = function parsePositiveInteger(
    value: unknown,
  ): number | undefined {
    const parsedValue = Number(textValue(value ?? ""));
    if (Number.isInteger(parsedValue) && parsedValue > 0) {
      return parsedValue;
    }
    return undefined;
  },
  slideshowFilterParameterName = function slideshowFilterParameterName(
    key: string,
  ): string {
    return `${slideshowFilterParameterPrefix}${key}`;
  },
  slideshowFilterRawValue = function slideshowFilterRawValue(
    parameters: Readonly<URLSearchParams>,
    key: string,
  ): string {
    return parameters.get(slideshowFilterParameterName(key)) ?? "";
  },
  parseSlideshowFilters = function parseSlideshowFilters(
    parameters: Readonly<URLSearchParams>,
  ): Record<string, string> | undefined {
    const hasFilterParameter = slideshowFilterKeys.some((key) =>
      parameters.has(slideshowFilterParameterName(key)),
    );

    if (!hasFilterParameter) {
      return undefined;
    }

    {
      const filters: Record<string, string> = {};

      for (const key of slideshowFilterKeys) {
        const value = slideshowFilterRawValue(parameters, key);

        if (value.trim()) {
          filters[key] = value;
        }
      }

      return filters;
    }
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
  ): DomainTypes.SortDirection | undefined {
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
    parameters: Readonly<URLSearchParams>,
  ): TableRoute {
    return {
      ...emptyTableRoute(),
      afterId: parsePositiveInteger(parameters.get("after")),
      beforeId: parsePositiveInteger(parameters.get("before")),
      kind: "create",
    };
  },
  parsePreviewKind = function parsePreviewKind(
    segments: readonly string[],
  ): string | undefined {
    const previewKind = segments[PREVIEW_KIND_SEGMENT_INDEX];
    if (segments[2] === "preview" && previewKind) {
      return previewKind.toLowerCase();
    }
    return undefined;
  },
  parseSlideshowConditions = function parseSlideshowConditions(
    parameters: Readonly<URLSearchParams>,
  ): readonly DomainTypes.FilterCondition[] | undefined {
    if (parameters.has("fc")) {
      return parseConditionsParam(parameters.get("fc"));
    }
    return undefined;
  },
  parseSlideshowHash = function parseSlideshowHash(
    segments: readonly string[],
    parameters: Readonly<URLSearchParams>,
  ): TableRoute {
    const noteId = parsePositiveInteger(segments[1]);

    if (noteId === undefined) {
      return emptyTableRoute();
    }

    return {
      ...emptyTableRoute(),
      kind: "slideshow",
      noteId,
      overlayCreate: parameters.get("overlay") === "create",
      overlayEdit: parameters.get("overlay") === "edit",
      previewKind: parsePreviewKind(segments),
      slideshowCollectionId: parsePositiveInteger(parameters.get("collection")),
      slideshowConditions: parseSlideshowConditions(parameters),
      slideshowFilters: parseSlideshowFilters(parameters),
      slideshowQuery: parseSlideshowQuery(parameters.get("q")),
      slideshowSortDirection: parseSlideshowSortDirection(
        parameters.get("dir"),
      ),
      slideshowSortKey: parseSlideshowSortKey(parameters.get("sort")),
    };
  },
  parseEditedHash = function parseEditedHash(
    normalizedHash: string,
  ): TableRoute | undefined {
    const editedNoteId = parseNoteEditorHash(normalizedHash);

    if (editedNoteId !== undefined) {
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
    const [rawPath, rawQuery = ""] = normalizedHash.split("?", 2),
      segments = rawPath.split("/").filter(Boolean),
      parameters = new URLSearchParams(rawQuery);

    if (segments[0] === "new") {
      return parseCreateHash(parameters);
    }

    if (segments[0] === "slideshow") {
      return parseSlideshowHash(segments, parameters);
    }

    return emptyTableRoute();
  },
  parseTableHash = function parseTableHash(hash: string): TableRoute {
    const normalizedHash = hash.replace(/^#/, "");

    if (!normalizedHash) {
      return emptyTableRoute();
    }

    return parseEditedHash(normalizedHash) ?? parseHashSegments(normalizedHash);
  },
  hashQuerySuffix = function hashQuerySuffix(
    parameters: Readonly<URLSearchParams>,
  ): string {
    const query = parameters.toString();
    if (query) {
      return `?${query}`;
    }
    return "";
  },
  buildCreateHash = function buildCreateHash(route: TableRouteInput): string {
    const parameters = new URLSearchParams();

    if (route.afterId !== undefined && route.afterId !== 0) {
      parameters.set("after", String(route.afterId));
    } else if (route.beforeId !== undefined && route.beforeId !== 0) {
      parameters.set("before", String(route.beforeId));
    }

    return `#new${hashQuerySuffix(parameters)}`;
  },
  setSlideshowOverlayParameter = function setSlideshowOverlayParameter(
    parameters: Readonly<URLSearchParams>,
    route: TableRouteInput,
  ): void {
    if (route.overlayEdit === true) {
      parameters.set("overlay", "edit");
      return;
    }
    if (route.overlayCreate === true) {
      parameters.set("overlay", "create");
    }
  },
  setSlideshowCollectionParameter = function setSlideshowCollectionParameter(
    parameters: Readonly<URLSearchParams>,
    route: TableRouteInput,
  ): void {
    if (Number.isInteger(route.slideshowCollectionId)) {
      parameters.set("collection", String(route.slideshowCollectionId));
    }
  },
  setSlideshowConditionsParameter = function setSlideshowConditionsParameter(
    parameters: Readonly<URLSearchParams>,
    route: TableRouteInput,
  ): void {
    if (route.slideshowConditions) {
      parameters.set("fc", serializeConditions(route.slideshowConditions));
    }
  },
  setSlideshowSortParameters = function setSlideshowSortParameters(
    parameters: Readonly<URLSearchParams>,
    route: TableRouteInput,
  ): void {
    if (route.slideshowSortKey !== undefined && route.slideshowSortKey !== "") {
      parameters.set("sort", route.slideshowSortKey);
    }

    if (route.slideshowSortDirection !== undefined) {
      parameters.set("dir", route.slideshowSortDirection);
    }
  },
  buildSlideshowParameters = function buildSlideshowParameters(
    route: TableRouteInput,
  ): URLSearchParams {
    const parameters = new URLSearchParams();

    setSlideshowOverlayParameter(parameters, route);
    setSlideshowCollectionParameter(parameters, route);
    setSlideshowConditionsParameter(parameters, route);
    setSlideshowSortParameters(parameters, route);

    return parameters;
  },
  buildSlideshowPath = function buildSlideshowPath(
    route: TableRouteInput,
  ): string {
    let path = `#slideshow/${route.noteId}`;

    if (route.previewKind !== undefined && route.previewKind !== "") {
      path += `/preview/${route.previewKind}`;
    }

    return path;
  },
  buildSlideshowHash = function buildSlideshowHash(
    route: TableRouteInput,
  ): string {
    const path = buildSlideshowPath(route),
      parameters = buildSlideshowParameters(route);
    return `${path}${hashQuerySuffix(parameters)}`;
  },
  buildTableHash = function buildTableHash(route?: TableRouteInput): string {
    if (!route || route.kind === "table") {
      return "";
    }

    if (route.kind === "create") {
      return buildCreateHash(route);
    }

    if (
      route.kind === "edit" &&
      route.noteId !== undefined &&
      route.noteId !== 0
    ) {
      return noteEditorHash(route.noteId);
    }

    if (
      route.kind === "slideshow" &&
      route.noteId !== undefined &&
      route.noteId !== 0
    ) {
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

interface TableRoute {
  readonly afterId: number | undefined;
  readonly beforeId: number | undefined;
  readonly kind: TableRouteKind;
  readonly noteId: number | undefined;
  readonly overlayCreate: boolean;
  readonly overlayEdit: boolean;
  readonly previewKind: string | undefined;
  readonly slideshowCollectionId: number | undefined;
  readonly slideshowConditions:
    | readonly DomainTypes.FilterCondition[]
    | undefined;
  readonly slideshowFilters: Readonly<Record<string, string>> | undefined;
  readonly slideshowQuery: string | undefined;
  readonly slideshowSortDirection: DomainTypes.SortDirection | undefined;
  readonly slideshowSortKey: string | undefined;
}

/** A route input: any subset of the full route plus the one required kind. */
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
