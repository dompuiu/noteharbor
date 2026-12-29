/* oxlint-disable eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/no-adjacent-block-comments -- The use-showcase-preview-handlers module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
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

const {
    buildShowcasePreviewSearch: buildShowcasePreviewSearchSolid,
    /* jscpd:ignore-end */
    getShowcasePreviewContainingLevelId:
      getShowcasePreviewContainingLevelIdSolid,
  } = showcasePreviewModule,
  { findNodeIdPath: findNodeIdPathSolid } = showcaseTreeModule,
  {
    focusShowcaseControl: focusShowcaseControlSolid,
    showcaseCardSelector: showcaseCardSelectorSolid,
  } = showcaseScreenModule,
  { showcaseNodeSearch: showcaseNodeSearchSolid } = routesModule,
  {
    clearPreviewParameter: clearPreviewParameterSolid,
    resolvePreviewLevelId: resolvePreviewLevelIdSolid,
    searchFromParameters: searchFromParametersSolid,
  } = showcasePreviewDataModule,
  navigatePreviewLocationSolid = function navigatePreviewLocationSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
    searchSolid: string,
    optionsSolid: { readonly replace?: boolean } = {},
  ): void {
    contextSolid.navigate(
      `${contextSolid.location.pathname}${searchSolid}${contextSolid.location.hash}`,
      optionsSolid,
    );
  },
  navigateOpenPreviewSolid = function navigateOpenPreviewSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
    itemSolid: ShowcasePreviewItem,
    nodeIdSolid: number,
  ): void {
    const searchParametersSolid = new URLSearchParams(
        contextSolid.location.search,
      ),
      nodeRawSolid = searchParametersSolid.get("node");
    Reflect.set(contextSolid.restoreFocusReference, "current", nodeIdSolid);
    navigatePreviewLocationSolid(
      contextSolid,
      buildShowcasePreviewSearchSolid({
        node: nodeRawSolid,
        previewKind: itemSolid.kind,
        previewNodeId: itemSolid.nodeId,
      }),
    );
  },
  replaceShowcasePreviewSolid = function replaceShowcasePreviewSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
    itemSolid: ShowcasePreviewItem,
  ): void {
    const levelIdSolid = getShowcasePreviewContainingLevelIdSolid(
      contextSolid.nodes,
      itemSolid.nodeId,
    );
    Reflect.set(
      contextSolid.restoreFocusReference,
      "current",
      itemSolid.nodeId,
    );
    navigatePreviewLocationSolid(
      contextSolid,
      buildShowcasePreviewSearchSolid({
        node: levelIdSolid,
        previewKind: itemSolid.kind,
        previewNodeId: itemSolid.nodeId,
      }),
      { replace: true },
    );
  },
  openShowcasePreviewSolid = function openShowcasePreviewSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
    nodeSolid: DomainTypes.ShowcaseNode | undefined,
    kindSolid: PreviewKind,
  ): void {
    if (nodeSolid?.node_type !== "note") {
      return;
    }
    const nodeItemsSolid = contextSolid.previewItems.filter(
      (itemSolid) => itemSolid.nodeId === nodeSolid.id,
    );
    if (nodeItemsSolid.length === 0) {
      return;
    }
    {
      const itemSolid =
        nodeItemsSolid.find((entrySolid) => entrySolid.kind === kindSolid) ??
        nodeItemsSolid[0];
      navigateOpenPreviewSolid(contextSolid, itemSolid, nodeSolid.id);
    }
  },
  moveShowcasePreviewSolid = function moveShowcasePreviewSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
    offsetSolid: number,
  ): void {
    if (!contextSolid.previewOpen || contextSolid.previewItems.length === 0) {
      return;
    }
    const nextSolid = contextSolid.previewItems.at(
      (contextSolid.previewIndex +
        offsetSolid +
        contextSolid.previewItems.length) %
        contextSolid.previewItems.length,
    );
    if (nextSolid) {
      replaceShowcasePreviewSolid(contextSolid, nextSolid);
    }
  },
  selectShowcaseSideSolid = function selectShowcaseSideSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
    kindSolid: string,
  ): void {
    if (!contextSolid.activePreviewItem) {
      return;
    }
    const targetSolid = contextSolid.previewItems.find(
      (itemSolid) =>
        itemSolid.nodeId === contextSolid.activePreviewItem?.nodeId &&
        itemSolid.kind === kindSolid,
    );
    if (targetSolid) {
      replaceShowcasePreviewSolid(contextSolid, targetSolid);
    }
  },
  shouldJumpShowcasePreviewSolid = function shouldJumpShowcasePreviewSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
    positionSolid: number,
  ): boolean {
    const targetSolid = contextSolid.previewItems.at(positionSolid - 1);
    if (targetSolid) {
      replaceShowcasePreviewSolid(contextSolid, targetSolid);
      return true;
    }
    return false;
  },
  shouldStartShowcasePreviewSolid = function shouldStartShowcasePreviewSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
  ): boolean {
    const firstSolid = contextSolid.previewItems.at(0);
    if (firstSolid && contextSolid.previewIndex !== 0) {
      replaceShowcasePreviewSolid(contextSolid, firstSolid);
      return true;
    }
    return false;
  },
  shouldEndShowcasePreviewSolid = function shouldEndShowcasePreviewSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
  ): boolean {
    const lastSolid = contextSolid.previewItems.at(-1);
    if (
      lastSolid &&
      contextSolid.previewIndex !== contextSolid.previewItems.length - 1
    ) {
      replaceShowcasePreviewSolid(contextSolid, lastSolid);
      return true;
    }
    return false;
  },
  isPreviewNodeResolvedSolid = function isPreviewNodeResolvedSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
  ): boolean {
    const parametersSolid = new URLSearchParams(contextSolid.location.search),
      nodeRawSolid = parametersSolid.get("node");
    return (
      nodeRawSolid === null ||
      findNodeIdPathSolid(contextSolid.nodes, Number(nodeRawSolid)).length > 0
    );
  },
  navigateWithClearedPreviewSolid = function navigateWithClearedPreviewSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
  ): void {
    const parametersSolid = new URLSearchParams(contextSolid.location.search);
    parametersSolid.delete("preview");
    navigatePreviewLocationSolid(
      contextSolid,
      searchFromParametersSolid(parametersSolid),
      { replace: true },
    );
  },
  navigateToPreviewLevelSolid = function navigateToPreviewLevelSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
  ): void {
    const levelIdSolid = resolvePreviewLevelIdSolid(
      contextSolid.nodes,
      contextSolid.activePreviewItem,
    );
    navigatePreviewLocationSolid(
      contextSolid,
      showcaseNodeSearchSolid(levelIdSolid),
      { replace: true },
    );
  },
  closeShowcasePreviewSolid = function closeShowcasePreviewSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
  ): void {
    if (isPreviewNodeResolvedSolid(contextSolid)) {
      navigateWithClearedPreviewSolid(contextSolid);
      return;
    }
    navigateToPreviewLevelSolid(contextSolid);
  },
  // The current Note's photo in the tray opened this preview, so the popover
  // Returns focus there, not to the card behind the tray.
  restorePreviewFocusSolid = function restorePreviewFocusSolid(
    restoreFocusReferenceSolid: LockedReferenceObject<number | undefined>,
    sectionReferenceSolid: LockedReferenceObject<LockedHTMLElement | null>,
    siblingTrayNodeIdSolid: number | undefined,
  ): void {
    const nodeIdSolid = restoreFocusReferenceSolid.current;
    Reflect.set(restoreFocusReferenceSolid, "current", undefined);
    if (nodeIdSolid === undefined) {
      return;
    }
    if (siblingTrayNodeIdSolid !== undefined) {
      requestAnimationFrame(() => {
        sectionReferenceSolid.current
          ?.querySelector<HTMLElement>(".showcase-tray-current-photo")
          ?.focus();
      });
      return;
    }
    focusShowcaseControlSolid(
      sectionReferenceSolid,
      showcaseCardSelectorSolid(nodeIdSolid),
    );
  },
  clearPreviewRequestSolid = function clearPreviewRequestSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
  ): void {
    clearPreviewParameterSolid(contextSolid.navigate, {
      hash: contextSolid.location.hash,
      pathname: contextSolid.location.pathname,
      search: contextSolid.location.search,
    });
  },
  shouldClearPreviewSolid = function shouldClearPreviewSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
  ): boolean {
    if (
      contextSolid.loading ||
      contextSolid.previewParamRaw === null ||
      contextSolid.previewOpen
    ) {
      return false;
    }
    return (
      contextSolid.previewRequest === undefined || contextSolid.previewIndex < 0
    );
  },
  markPreviewOpenSeenSolid = function markPreviewOpenSeenSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
    isOpenSolid: boolean,
  ): void {
    Reflect.set(contextSolid.wasPreviewOpenReference, "current", isOpenSolid);
  },
  createNavigationControlsSolid = function createNavigationControlsSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
  ): PreviewNavigationControls {
    return {
      closeShowcasePreview: (): void => {
        closeShowcasePreviewSolid(contextSolid);
      },
      endShowcasePreview: (): boolean =>
        shouldEndShowcasePreviewSolid(contextSolid),
      jumpShowcasePreview: (positionSolid): boolean =>
        shouldJumpShowcasePreviewSolid(contextSolid, positionSolid),
      moveShowcasePreview: (offsetSolid): void => {
        moveShowcasePreviewSolid(contextSolid, offsetSolid);
      },
    };
  },
  createSelectionControlsSolid = function createSelectionControlsSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
  ): PreviewSelectionControls {
    return {
      openShowcasePreview: (nodeSolid, kindSolid): void => {
        openShowcasePreviewSolid(contextSolid, nodeSolid, kindSolid);
      },
      selectShowcaseSide: (kindSolid): void => {
        selectShowcaseSideSolid(contextSolid, kindSolid);
      },
      startShowcasePreview: (): boolean =>
        shouldStartShowcasePreviewSolid(contextSolid),
    };
  },
  usePreviewControlsSolid = function usePreviewControlsSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
  ): ShowcasePreviewControlsResult {
    return {
      ...createNavigationControlsSolid(contextSolid),
      ...createSelectionControlsSolid(contextSolid),
    };
  },
  previewHandlerModuleSolid = {
    clearPreviewRequest: clearPreviewRequestSolid,
    markPreviewOpenSeen: markPreviewOpenSeenSolid,
    restorePreviewFocus: restorePreviewFocusSolid,
    shouldClearPreview: shouldClearPreviewSolid,
    usePreviewControls: usePreviewControlsSolid,
  };

export default previewHandlerModuleSolid;
