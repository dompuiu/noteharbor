import type {
  ShowcasePreviewControlsOptions,
  ShowcasePreviewControlsResult,
} from "./use-showcase-preview-types";
import showcaseScreenModule, {
  type PreviewKind,
  type ShowcasePreviewItem,
} from "./showcase-screen";
import type DomainTypes from "../types/domain";
import routesModule from "./routes";
import showcasePreviewDataModule from "./use-showcase-preview-data";
import showcasePreviewModule from "./showcase-preview";
import showcaseTreeModule from "./showcase-tree";

interface ShowcasePreviewContext extends ShowcasePreviewControlsOptions {
  readonly restoreFocusReference: LockedReferenceObject<number | undefined>;
  readonly wasPreviewOpenReference: LockedReferenceObject<boolean>;
}

interface PreviewNavigationControls {
  readonly closeShowcasePreview: ShowcasePreviewControlsResult["closeShowcasePreview"];
  readonly endShowcasePreview: ShowcasePreviewControlsResult["endShowcasePreview"];
  readonly jumpShowcasePreview: ShowcasePreviewControlsResult["jumpShowcasePreview"];
  readonly moveShowcasePreview: ShowcasePreviewControlsResult["moveShowcasePreview"];
}

interface PreviewSelectionControls {
  readonly openShowcasePreview: ShowcasePreviewControlsResult["openShowcasePreview"];
  readonly selectShowcaseSide: ShowcasePreviewControlsResult["selectShowcaseSide"];
  readonly startShowcasePreview: ShowcasePreviewControlsResult["startShowcasePreview"];
}

const { buildShowcasePreviewSearch, getShowcasePreviewContainingLevelId } =
    showcasePreviewModule,
  { findNodeIdPath } = showcaseTreeModule,
  { focusShowcaseControl, showcaseCardSelector } = showcaseScreenModule,
  { showcaseNodeSearch } = routesModule,
  { clearPreviewParameter, resolvePreviewLevelId, searchFromParameters } =
    showcasePreviewDataModule,
  navigateOpenPreview = function navigateOpenPreview(
    context: Readonly<ShowcasePreviewContext>,
    item: ShowcasePreviewItem,
    nodeId: number,
  ): void {
    const searchParameters = new URLSearchParams(context.location.search),
      nodeRaw = searchParameters.get("node");
    Reflect.set(context.restoreFocusReference, "current", nodeId);
    void context.navigate({
      search: buildShowcasePreviewSearch({
        node: nodeRaw,
        previewKind: item.kind,
        previewNodeId: item.nodeId,
      }),
    });
  },
  replaceShowcasePreview = function replaceShowcasePreview(
    context: Readonly<ShowcasePreviewContext>,
    item: ShowcasePreviewItem,
  ): void {
    const levelId = getShowcasePreviewContainingLevelId(
      context.nodes,
      item.nodeId,
    );
    Reflect.set(context.restoreFocusReference, "current", item.nodeId);
    void context.navigate(
      {
        search: buildShowcasePreviewSearch({
          node: levelId,
          previewKind: item.kind,
          previewNodeId: item.nodeId,
        }),
      },
      { replace: true },
    );
  },
  openShowcasePreview = function openShowcasePreview(
    context: Readonly<ShowcasePreviewContext>,
    node: DomainTypes.ShowcaseNode | undefined,
    kind: PreviewKind,
  ): void {
    if (node?.node_type !== "note") {
      return;
    }
    const nodeItems = context.previewItems.filter(
      (item) => item.nodeId === node.id,
    );
    if (nodeItems.length === 0) {
      return;
    }
    {
      const item =
        nodeItems.find((entry) => entry.kind === kind) ?? nodeItems[0];
      navigateOpenPreview(context, item, node.id);
    }
  },
  moveShowcasePreview = function moveShowcasePreview(
    context: Readonly<ShowcasePreviewContext>,
    offset: number,
  ): void {
    if (!context.previewOpen || context.previewItems.length === 0) {
      return;
    }
    const next = context.previewItems.at(
      (context.previewIndex + offset + context.previewItems.length) %
        context.previewItems.length,
    );
    if (next) {
      replaceShowcasePreview(context, next);
    }
  },
  selectShowcaseSide = function selectShowcaseSide(
    context: Readonly<ShowcasePreviewContext>,
    kind: string,
  ): void {
    if (!context.activePreviewItem) {
      return;
    }
    const target = context.previewItems.find(
      (item) =>
        item.nodeId === context.activePreviewItem?.nodeId && item.kind === kind,
    );
    if (target) {
      replaceShowcasePreview(context, target);
    }
  },
  shouldJumpShowcasePreview = function shouldJumpShowcasePreview(
    context: Readonly<ShowcasePreviewContext>,
    position: number,
  ): boolean {
    const target = context.previewItems.at(position - 1);
    if (target) {
      replaceShowcasePreview(context, target);
      return true;
    }
    return false;
  },
  shouldStartShowcasePreview = function shouldStartShowcasePreview(
    context: Readonly<ShowcasePreviewContext>,
  ): boolean {
    const first = context.previewItems.at(0);
    if (first && context.previewIndex !== 0) {
      replaceShowcasePreview(context, first);
      return true;
    }
    return false;
  },
  shouldEndShowcasePreview = function shouldEndShowcasePreview(
    context: Readonly<ShowcasePreviewContext>,
  ): boolean {
    const last = context.previewItems.at(-1);
    if (last && context.previewIndex !== context.previewItems.length - 1) {
      replaceShowcasePreview(context, last);
      return true;
    }
    return false;
  },
  isPreviewNodeResolved = function isPreviewNodeResolved(
    context: Readonly<ShowcasePreviewContext>,
  ): boolean {
    const parameters = new URLSearchParams(context.location.search),
      nodeRaw = parameters.get("node");
    return (
      nodeRaw === null ||
      findNodeIdPath(context.nodes, Number(nodeRaw)).length > 0
    );
  },
  navigateWithClearedPreview = function navigateWithClearedPreview(
    context: Readonly<ShowcasePreviewContext>,
  ): void {
    const parameters = new URLSearchParams(context.location.search);
    parameters.delete("preview");
    void context.navigate(
      { search: searchFromParameters(parameters) },
      { replace: true },
    );
  },
  navigateToPreviewLevel = function navigateToPreviewLevel(
    context: Readonly<ShowcasePreviewContext>,
  ): void {
    const levelId = resolvePreviewLevelId(
      context.nodes,
      context.activePreviewItem,
    );
    void context.navigate(
      { search: showcaseNodeSearch(levelId) },
      { replace: true },
    );
  },
  closeShowcasePreview = function closeShowcasePreview(
    context: Readonly<ShowcasePreviewContext>,
  ): void {
    if (isPreviewNodeResolved(context)) {
      navigateWithClearedPreview(context);
      return;
    }
    navigateToPreviewLevel(context);
  },
  // The current Note's photo in the tray opened this preview, so the popover
  // Returns focus there, not to the card behind the tray.
  restorePreviewFocus = function restorePreviewFocus(
    context: Readonly<ShowcasePreviewContext>,
  ): void {
    const nodeId = context.restoreFocusReference.current;
    Reflect.set(context.restoreFocusReference, "current", undefined);
    if (nodeId === undefined) {
      return;
    }
    if (context.siblingTrayNodeId !== undefined) {
      requestAnimationFrame(() => {
        context.sectionRef.current
          ?.querySelector<HTMLElement>(".showcase-tray-current-photo")
          ?.focus();
      });
      return;
    }
    focusShowcaseControl(context.sectionRef, showcaseCardSelector(nodeId));
  },
  clearPreviewRequest = function clearPreviewRequest(
    context: Readonly<ShowcasePreviewContext>,
  ): void {
    clearPreviewParameter(context.navigate, {
      hash: context.location.hash,
      pathname: context.location.pathname,
      search: context.location.search,
    });
  },
  shouldClearPreview = function shouldClearPreview(
    context: Readonly<ShowcasePreviewContext>,
  ): boolean {
    if (
      context.loading ||
      context.previewParamRaw === null ||
      context.previewOpen
    ) {
      return false;
    }
    return context.previewRequest === undefined || context.previewIndex < 0;
  },
  markPreviewOpenSeen = function markPreviewOpenSeen(
    context: Readonly<ShowcasePreviewContext>,
    isOpen: boolean,
  ): void {
    Reflect.set(context.wasPreviewOpenReference, "current", isOpen);
  },
  createNavigationControls = function createNavigationControls(
    context: Readonly<ShowcasePreviewContext>,
  ): PreviewNavigationControls {
    return {
      closeShowcasePreview: (): void => {
        closeShowcasePreview(context);
      },
      endShowcasePreview: (): boolean => shouldEndShowcasePreview(context),
      jumpShowcasePreview: (position): boolean =>
        shouldJumpShowcasePreview(context, position),
      moveShowcasePreview: (offset): void => {
        moveShowcasePreview(context, offset);
      },
    };
  },
  createSelectionControls = function createSelectionControls(
    context: Readonly<ShowcasePreviewContext>,
  ): PreviewSelectionControls {
    return {
      openShowcasePreview: (node, kind): void => {
        openShowcasePreview(context, node, kind);
      },
      selectShowcaseSide: (kind): void => {
        selectShowcaseSide(context, kind);
      },
      startShowcasePreview: (): boolean => shouldStartShowcasePreview(context),
    };
  },
  usePreviewControls = function usePreviewControls(
    context: Readonly<ShowcasePreviewContext>,
  ): ShowcasePreviewControlsResult {
    return {
      ...createNavigationControls(context),
      ...createSelectionControls(context),
    };
  },
  previewHandlerModule = {
    clearPreviewRequest,
    markPreviewOpenSeen,
    restorePreviewFocus,
    shouldClearPreview,
    usePreviewControls,
  };

export default previewHandlerModule;
