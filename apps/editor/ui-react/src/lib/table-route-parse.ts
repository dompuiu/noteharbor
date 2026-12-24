import type DomainTypes from "../types/domain";
import noteViewModule from "./note-view";
import routesModule from "./routes";
import tableColumnsModule from "./table-columns";
import tableFiltersModule from "./table-filters";
import tableRouteModelModule from "./table-route-model";
import textValue from "./text";

type TableRoute = ReturnType<typeof tableRouteModelModule.emptyTableRoute>;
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

const { makeCondition, parseFilterInput } = tableFiltersModule,
  { parseNoteEditorHash } = routesModule,
  { parseConditionsParam } = noteViewModule,
  { slideshowFilterKeys, validSortKeys } = tableColumnsModule,
  { emptyTableRoute, isFilterField } = tableRouteModelModule,
  PREVIEW_KIND_SEGMENT_INDEX = 3,
  slideshowFilterParameterPrefix = "f_",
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
  routeFilterConditions = function routeFilterConditions(
    filters: Readonly<Record<string, string>> | undefined,
  ): readonly DomainTypes.FilterCondition[] {
    const parsed: DomainTypes.FilterCondition[] = [];

    if (!filters) {
      return parsed;
    }
    for (const [key, raw] of Object.entries(filters)) {
      if (isFilterField(key)) {
        parsed.push(...filterConditionsValue(key, raw));
      }
    }
    return parsed;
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
  slideshowFiltersFromParameters = function slideshowFiltersFromParameters(
    parameters: Readonly<URLSearchParams>,
  ): Record<string, string> {
    const filters: Record<string, string> = {};

    for (const key of slideshowFilterKeys) {
      const value = slideshowFilterRawValue(parameters, key);

      if (value.trim()) {
        filters[key] = value;
      }
    }
    return filters;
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
    return slideshowFiltersFromParameters(parameters);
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
  slideshowRouteFields = function slideshowRouteFields(
    segments: readonly string[],
    parameters: Readonly<URLSearchParams>,
  ): SlideshowRouteFields {
    return {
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
      ...slideshowRouteFields(segments, parameters),
      kind: "slideshow",
      noteId,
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
  tableRouteParseModule = {
    conditionsFromRoute,
    parseTableHash,
  };

export default tableRouteParseModule;
