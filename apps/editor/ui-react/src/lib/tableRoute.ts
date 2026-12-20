import { parseConditionsParam, serializeConditions } from "./noteView";
import { noteEditorHash, parseNoteEditorHash } from "./routes";
import { makeCondition, parseFilterInput } from "./tableFilters";
import { slideshowFilterKeys, validSortKeys } from "./tableColumns";
import type {
  FilterCondition,
  FilterField,
  SortDirection,
} from "../types/domain";
import { textValue } from "./text";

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
  conditionsFromRoute = function conditionsFromRoute(
    route: TableRoute,
  ): FilterCondition[] {
    if (route.kind !== "slideshow") {
      return [];
    }

    const parsed = [...(route.slideshowConditions ?? [])];

    for (const [key, raw] of Object.entries(route.slideshowFilters ?? {})) {
      const field = key as FilterField,
        { conditions, tooWide } = parseFilterInput(field, raw);

      // A hand-written link can only carry a range past the cap by accident;
      // There is no field to keep the draft in, so keep its text as written
      // Rather than opening to no filter at all.
      let value;
      if (tooWide) {
        value = parseFilterInput(field, raw, {
          expandRanges: false,
        }).conditions;
      } else {
        value = conditions;
      }
      parsed.push(...value);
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
  parseSlideshowFilters = function parseSlideshowFilters(
    params: URLSearchParams,
  ): Record<string, string> | undefined {
    let hasFilterParam = false;
    const filters: Record<string, string> = {};

    for (const key of slideshowFilterKeys) {
      if (!params.has(`${slideshowFilterParamPrefix}${key}`)) {
        continue;
      }

      hasFilterParam = true;
      const value = String(
        params.get(`${slideshowFilterParamPrefix}${key}`) ?? "",
      );

      if (value.trim()) {
        filters[key] = value;
      }
    }

    if (hasFilterParam) {
      return filters;
    }
    return undefined;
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
  parseTableHash = function parseTableHash(hash: string): TableRoute {
    const normalizedHash = String(hash).replace(/^#/, "");

    if (!normalizedHash) {
      return emptyTableRoute();
    }

    {
      const editedNoteId = parseNoteEditorHash(normalizedHash);

      if (editedNoteId != undefined) {
        return {
          ...emptyTableRoute(),
          kind: "edit",
          noteId: editedNoteId,
        };
      }
    }

    {
      const [rawPath, rawQuery = ""] = normalizedHash.split("?"),
        segments = rawPath.split("/").filter(Boolean),
        params = new URLSearchParams(rawQuery);

      if (segments[0] === "new") {
        return {
          ...emptyTableRoute(),
          afterId: parsePositiveInteger(params.get("after")),
          beforeId: parsePositiveInteger(params.get("before")),
          kind: "create",
        };
      }

      if (segments[0] === "slideshow") {
        const noteId = parsePositiveInteger(segments[1]);

        if (!noteId) {
          return emptyTableRoute();
        }

        {
          let previewKind, slideshowConditionsValue;
          if (
            segments[2] === "preview" &&
            segments[PREVIEW_KIND_SEGMENT_INDEX]
          ) {
            previewKind = String(
              segments[PREVIEW_KIND_SEGMENT_INDEX],
            ).toLowerCase();
          } else {
            previewKind = undefined;
          }

          if (params.has("fc")) {
            slideshowConditionsValue = parseConditionsParam(params.get("fc"));
          } else {
            slideshowConditionsValue = undefined;
          }
          return {
            ...emptyTableRoute(),
            kind: "slideshow",
            noteId,
            overlayCreate: params.get("overlay") === "create",
            overlayEdit: params.get("overlay") === "edit",
            previewKind,
            slideshowCollectionId: parsePositiveInteger(
              params.get("collection"),
            ),
            slideshowConditions: slideshowConditionsValue,
            slideshowFilters: parseSlideshowFilters(params),
            slideshowQuery: parseSlideshowQuery(params.get("q")),
            slideshowSortDirection: parseSlideshowSortDirection(
              params.get("dir"),
            ),
            slideshowSortKey: parseSlideshowSortKey(params.get("sort")),
          };
        }
      }
    }

    return emptyTableRoute();
  },
  buildTableHash = function buildTableHash(
    route: TableRouteInput | undefined,
  ): string {
    if (!route || route.kind === "table") {
      return "";
    }

    if (route.kind === "create") {
      const params = new URLSearchParams();

      if (route.afterId) {
        params.set("after", String(route.afterId));
      } else if (route.beforeId) {
        params.set("before", String(route.beforeId));
      }

      {
        const query = params.toString();
        let text;
        if (query) {
          text = `?${query}`;
        } else {
          text = "";
        }
        return `#new${text}`;
      }
    }

    if (route.kind === "edit" && route.noteId) {
      return noteEditorHash(route.noteId);
    }

    if (route.kind === "slideshow" && route.noteId) {
      const params = new URLSearchParams();
      let path = `#slideshow/${route.noteId}`;

      if (route.previewKind) {
        path += `/preview/${route.previewKind}`;
      }

      if (route.overlayEdit) {
        params.set("overlay", "edit");
      } else if (route.overlayCreate) {
        params.set("overlay", "create");
      }

      if (Number.isInteger(route.slideshowCollectionId)) {
        params.set("collection", String(route.slideshowCollectionId));
      }

      if (route.slideshowConditions) {
        params.set("fc", serializeConditions(route.slideshowConditions));
      }

      if (route.slideshowSortKey) {
        params.set("sort", String(route.slideshowSortKey));
      }

      if (route.slideshowSortDirection) {
        params.set("dir", String(route.slideshowSortDirection));
      }

      {
        const query = params.toString();
        let text2;
        if (query) {
          text2 = `?${query}`;
        } else {
          text2 = "";
        }
        return `${path}${text2}`;
      }
    }

    return "";
  };
export { previewKinds, validPreviewKinds };

type TableRouteKind = "table" | "create" | "edit" | "slideshow";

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
export type TableRouteInput = Partial<TableRoute> & Pick<TableRoute, "kind">;

export type TableSlideshowContext = Pick<
  TableRoute,
  | "slideshowCollectionId"
  | "slideshowConditions"
  | "slideshowSortDirection"
  | "slideshowSortKey"
>;

export {
  buildTableHash,
  conditionsFromRoute,
  emptyTableRoute,
  hasSlideshowContext,
  isCreateRoute,
  isEditNoteRoute,
  parseTableHash,
};
