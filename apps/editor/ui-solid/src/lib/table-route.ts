/* oxlint-disable eslint/max-lines, import/no-named-export -- Table route parsing and hash building keep the route shape and URL helpers together. */
import type DomainTypes from "../types/domain";
import noteViewModule from "./note-view";
import routesModule from "./routes";
import tableColumnsModule from "./table-columns";
import tableFiltersModule from "./table-filters";
import textValue from "./text";

type RouteKind = "table" | "create" | "edit" | "slideshow";

interface TableRoute {
  readonly afterId: number | undefined;
  readonly beforeId: number | undefined;
  readonly kind: RouteKind;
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

type TableRouteInput = Partial<TableRoute> & Pick<TableRoute, "kind">;
type TableSlideshowContext = Readonly<
  Pick<
    TableRoute,
    | "slideshowCollectionId"
    | "slideshowConditions"
    | "slideshowSortDirection"
    | "slideshowSortKey"
  >
>;
type RouteInput = TableRouteInput;

type SlideshowRouteFields = Pick<
  TableRoute,
  | "overlayCreate"
  | "overlayEdit"
  | "previewKind"
  | "slideshowCollectionId"
  | "slideshowConditions"
  | "slideshowFilters"
  | "slideshowQuery"
  | "slideshowSortDirection"
  | "slideshowSortKey"
>;

const previewKindSegmentIndex = 3,
  previewKinds = ["front", "back"] as const,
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
  slideshowContextFields: readonly (keyof TableRoute)[] = [
    "slideshowCollectionId",
    "slideshowConditions",
    "slideshowFilters",
    "slideshowQuery",
    "slideshowSortKey",
    "slideshowSortDirection",
  ],
  isCreateRoute = function isCreateRoute(route: TableRoute): boolean {
    return route.kind === "create" || route.overlayCreate;
  },
  isEditNoteRoute = function isEditNoteRoute(route: TableRoute): boolean {
    return (route.kind === "edit" || route.overlayEdit) && !route.overlayCreate;
  },
  hasSlideshowContext = function hasSlideshowContext(
    route?: TableRoute,
  ): boolean {
    if (route?.kind !== "slideshow") {
      return false;
    }
    return slideshowContextFields.some((field) => route[field] !== undefined);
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
  positive = function positive(value: unknown): number | undefined {
    const parsed = Number(textValue(value ?? ""));
    if (Number.isInteger(parsed) && parsed > 0) {
      return parsed;
    }
    return undefined;
  },
  previewFromPath = function previewFromPath(
    parts: readonly string[],
  ): string | undefined {
    if (
      parts[2] !== "preview" ||
      parts.length <= previewKindSegmentIndex ||
      parts[previewKindSegmentIndex] === ""
    ) {
      return undefined;
    }
    return parts[previewKindSegmentIndex].toLowerCase();
  },
  isFilterField = function isFilterField(
    value: string,
  ): value is DomainTypes.FilterField {
    return filterFieldNames.has(value);
  },
  slideshowFilterParameterName = function slideshowFilterParameterName(
    key: string,
  ): string {
    return `f_${key}`;
  },
  hasFilterParameter = function hasFilterParameter(
    parameters: Readonly<URLSearchParams>,
  ): boolean {
    return tableColumnsModule.slideshowFilterKeys.some((key) =>
      parameters.has(slideshowFilterParameterName(key)),
    );
  },
  slideshowFiltersFrom = function slideshowFiltersFrom(
    parameters: Readonly<URLSearchParams>,
  ): Record<string, string> | undefined {
    if (!hasFilterParameter(parameters)) {
      return undefined;
    }
    const filters: Record<string, string> = {};
    for (const key of tableColumnsModule.slideshowFilterKeys) {
      const value = parameters.get(slideshowFilterParameterName(key)) ?? "";
      if (value.trim() !== "") {
        filters[key] = value;
      }
    }
    return filters;
  },
  parseSlideshowSortKey = function parseSlideshowSortKey(
    value: unknown,
  ): string | undefined {
    const normalized = textValue(value ?? "").trim();
    if (tableColumnsModule.validSortKeys.has(normalized)) {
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
    switch (normalized) {
      case "asc":
      case "desc": {
        return normalized;
      }
      default: {
        return undefined;
      }
    }
  },
  parseSlideshowQuery = function parseSlideshowQuery(
    value: unknown,
  ): string | undefined {
    const normalized = textValue(value ?? "").trim();
    if (normalized.length > 0) {
      return normalized;
    }
    return undefined;
  },
  parseSlideshowConditions = function parseSlideshowConditions(
    parameters: Readonly<URLSearchParams>,
  ): readonly DomainTypes.FilterCondition[] | undefined {
    if (parameters.has("fc")) {
      return noteViewModule.parseConditionsParam(parameters.get("fc"));
    }
    return undefined;
  },
  slideshowRouteFields = function slideshowRouteFields(
    parts: readonly string[],
    parameters: Readonly<URLSearchParams>,
  ): SlideshowRouteFields {
    return {
      overlayCreate: parameters.get("overlay") === "create",
      overlayEdit: parameters.get("overlay") === "edit",
      previewKind: previewFromPath(parts),
      slideshowCollectionId: positive(parameters.get("collection")),
      slideshowConditions: parseSlideshowConditions(parameters),
      slideshowFilters: slideshowFiltersFrom(parameters),
      slideshowQuery: parseSlideshowQuery(parameters.get("q")),
      slideshowSortDirection: parseSlideshowSortDirection(
        parameters.get("dir"),
      ),
      slideshowSortKey: parseSlideshowSortKey(parameters.get("sort")),
    };
  },
  slideshowRoute = function slideshowRoute(
    parts: readonly string[],
    parameters: Readonly<URLSearchParams>,
  ): TableRoute {
    const noteId = positive(parts[1]);
    if (noteId === undefined) {
      return emptyTableRoute();
    }
    return {
      ...emptyTableRoute(),
      ...slideshowRouteFields(parts, parameters),
      kind: "slideshow",
      noteId,
    };
  },
  parseEditedHash = function parseEditedHash(
    normalized: string,
  ): TableRoute | undefined {
    const edited = routesModule.parseNoteEditorHash(`#${normalized}`);
    if (edited !== undefined) {
      return { ...emptyTableRoute(), kind: "edit", noteId: edited };
    }
    return undefined;
  },
  parseCreateHash = function parseCreateHash(
    parameters: Readonly<URLSearchParams>,
  ): TableRoute {
    return {
      ...emptyTableRoute(),
      afterId: positive(parameters.get("after")),
      beforeId: positive(parameters.get("before")),
      kind: "create",
    };
  },
  parseHashSegments = function parseHashSegments(
    normalized: string,
  ): TableRoute {
    const [rawPath, rawQuery = ""] = normalized.split("?", 2),
      parts = rawPath.split("/").filter(Boolean),
      parameters = new URLSearchParams(rawQuery);
    if (parts[0] === "new") {
      return parseCreateHash(parameters);
    }
    if (parts[0] === "slideshow") {
      return slideshowRoute(parts, parameters);
    }
    return emptyTableRoute();
  },
  parseTableHash = function parseTableHash(hash: string): TableRoute {
    const normalized = hash.replace(/^#/u, "");
    if (normalized === "") {
      return emptyTableRoute();
    }
    return parseEditedHash(normalized) ?? parseHashSegments(normalized);
  },
  filterConditionsValue = function filterConditionsValue(
    field: DomainTypes.FilterField,
    raw: string,
  ): readonly DomainTypes.FilterCondition[] {
    const parsed = tableFiltersModule.parseFilterInput(field, raw);
    if (parsed.tooWide) {
      return tableFiltersModule.parseFilterInput(field, raw, {
        expandRanges: false,
      }).conditions;
    }
    return parsed.conditions;
  },
  routeFilterConditions = function routeFilterConditions(
    filters: Readonly<Record<string, string>> | undefined,
  ): readonly DomainTypes.FilterCondition[] {
    if (filters === undefined) {
      return [];
    }
    return Object.entries(filters).flatMap(
      (entry: readonly [string, string]) => {
        const [key, raw] = entry;
        if (!isFilterField(key)) {
          return [];
        }
        return filterConditionsValue(key, raw);
      },
    );
  },
  conditionsFromRoute = function conditionsFromRoute(
    route: TableRoute,
  ): readonly DomainTypes.FilterCondition[] {
    if (route.kind !== "slideshow") {
      return [];
    }
    const parsed = [
      ...(route.slideshowConditions ?? []),
      ...routeFilterConditions(route.slideshowFilters),
    ];
    if (route.slideshowQuery !== undefined && route.slideshowQuery !== "") {
      parsed.push(
        tableFiltersModule.makeCondition("all", route.slideshowQuery),
      );
    }
    return parsed;
  },
  queryText = function queryText(
    parameters: Readonly<URLSearchParams>,
  ): string {
    const value = parameters.toString();
    if (value === "") {
      return "";
    }
    return `?${value}`;
  },
  setSlideshowOverlayParameter = function setSlideshowOverlayParameter(
    parameters: Readonly<URLSearchParams>,
    route: Readonly<RouteInput>,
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
    route: Readonly<RouteInput>,
  ): void {
    if (Number.isInteger(route.slideshowCollectionId)) {
      parameters.set("collection", String(route.slideshowCollectionId));
    }
  },
  setSlideshowConditionsParameter = function setSlideshowConditionsParameter(
    parameters: Readonly<URLSearchParams>,
    route: Readonly<RouteInput>,
  ): void {
    if (route.slideshowConditions !== undefined) {
      parameters.set(
        "fc",
        noteViewModule.serializeConditions(route.slideshowConditions),
      );
    }
  },
  setSlideshowSortParameters = function setSlideshowSortParameters(
    parameters: Readonly<URLSearchParams>,
    route: Readonly<RouteInput>,
  ): void {
    if (route.slideshowSortKey !== undefined && route.slideshowSortKey !== "") {
      parameters.set("sort", route.slideshowSortKey);
    }
    if (route.slideshowSortDirection !== undefined) {
      parameters.set("dir", route.slideshowSortDirection);
    }
  },
  buildSlideshowParameters = function buildSlideshowParameters(
    route: Readonly<RouteInput>,
  ): URLSearchParams {
    const parameters = new URLSearchParams();
    setSlideshowOverlayParameter(parameters, route);
    setSlideshowCollectionParameter(parameters, route);
    setSlideshowConditionsParameter(parameters, route);
    setSlideshowSortParameters(parameters, route);
    return parameters;
  },
  buildSlideshowPath = function buildSlideshowPath(
    route: Readonly<RouteInput>,
  ): string {
    let path = `#slideshow/${String(route.noteId)}`;
    if (route.previewKind !== undefined && route.previewKind !== "") {
      path += `/preview/${route.previewKind}`;
    }
    return path;
  },
  buildSlideshowHash = function buildSlideshowHash(
    route: Readonly<RouteInput>,
  ): string {
    const path = buildSlideshowPath(route),
      parameters = buildSlideshowParameters(route);
    return `${path}${queryText(parameters)}`;
  },
  hasUsableId = function hasUsableId(
    value: number | undefined,
  ): value is number {
    return value !== undefined && value !== 0 && !Number.isNaN(value);
  },
  buildCreateHash = function buildCreateHash(
    route: Readonly<RouteInput>,
  ): string {
    const parameters = new URLSearchParams();
    if (hasUsableId(route.afterId)) {
      parameters.set("after", String(route.afterId));
    } else if (hasUsableId(route.beforeId)) {
      parameters.set("before", String(route.beforeId));
    }
    return `#new${queryText(parameters)}`;
  },
  validRouteNoteId = function validRouteNoteId(
    route: Readonly<RouteInput>,
  ): number | undefined {
    if (hasUsableId(route.noteId)) {
      return route.noteId;
    }
    return undefined;
  },
  buildTableHash = function buildTableHash(
    route?: Readonly<RouteInput>,
  ): string {
    if (route === undefined || route.kind === "table") {
      return "";
    }
    if (route.kind === "create") {
      return buildCreateHash(route);
    }
    const noteId = validRouteNoteId(route);
    if (route.kind === "edit" && noteId !== undefined) {
      return routesModule.noteEditorHash(noteId);
    }
    if (route.kind === "slideshow" && noteId !== undefined) {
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

export type { TableRoute, TableRouteInput, TableSlideshowContext };
export default tableRouteModule;
