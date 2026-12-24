import noteViewModule from "./note-view";
import routesModule from "./routes";
import type tableRouteModelModule from "./table-route-model";

type TableRoute = ReturnType<typeof tableRouteModelModule.emptyTableRoute>;
type TableRouteInput = Readonly<Partial<TableRoute>> &
  Readonly<Pick<TableRoute, "kind">>;

const { noteEditorHash } = routesModule,
  { serializeConditions } = noteViewModule,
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
  validRouteNoteId = function validRouteNoteId(
    route: TableRouteInput,
  ): number | undefined {
    if (route.noteId !== undefined && route.noteId !== 0) {
      return route.noteId;
    }
    return undefined;
  },
  buildTableHash = function buildTableHash(route?: TableRouteInput): string {
    if (!route || route.kind === "table") {
      return "";
    }
    if (route.kind === "create") {
      return buildCreateHash(route);
    }
    const noteId = validRouteNoteId(route);

    if (route.kind === "edit" && noteId !== undefined) {
      return noteEditorHash(noteId);
    }
    if (route.kind === "slideshow" && noteId !== undefined) {
      return buildSlideshowHash(route);
    }
    return "";
  },
  tableRouteBuildModule = {
    buildTableHash,
  };

export default tableRouteBuildModule;
