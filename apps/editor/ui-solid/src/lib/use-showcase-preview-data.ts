/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/one-var, eslint/sort-imports, eslint/sort-keys, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/name-replacements -- The use-showcase-preview-data module keeps the ported React structure and co-located handlers. */
import { createEffect, createMemo, createSignal, type Setter } from "solid-js";
import type {
  PreviewRequest,
  ShowcasePresentationResult,
  ShowcasePreviewLocation,
  UseShowcasePreviewDataResult,
} from "./use-showcase-preview-types";
import showcaseScreenModule, {
  type PresentationNote,
  type ShowcasePreviewItem,
} from "./showcase-screen";
import type DomainTypes from "../types/domain";
import imagePreloadModule from "./image-preload";
import showcasePreviewModule from "./showcase-preview";
import showcaseTreeModule from "./showcase-tree";
import type { useNavigate } from "@solidjs/router";

type OptionValue<Value> = Value | (() => Value);
type PresentIndexUpdater = number | ((current: number) => number);

interface PreviewDataDerived {
  readonly activePreviewItem: ShowcasePreviewItem | undefined;
  readonly neighbouringImages: readonly string[];
  readonly previewIndex: number;
  readonly previewOpen: boolean;
}

interface PresentationState {
  readonly presentIndex: number | undefined;
  readonly presentReturnNodeIdReference: LockedReferenceObject<
    number | undefined
  >;
  readonly setPresentIndex: Setter<number | undefined>;
}

interface PresentationContext {
  readonly presentationNotes: readonly PresentationNote[];
  readonly presentReturnNodeIdReference: LockedReferenceObject<
    number | undefined
  >;
  readonly setPresentIndex: Setter<number | undefined>;
}

interface PresentationActions {
  readonly changePresentIndex: (updater: PresentIndexUpdater) => void;
  readonly closePresentation: () => void;
  readonly openPresentation: (nodeId?: number) => void;
}

const {
    findShowcasePreviewIndex: findShowcasePreviewIndexSolid,
    getShowcasePreviewContainingLevelId:
      getShowcasePreviewContainingLevelIdSolid,
    getShowcasePreviewItems: getShowcasePreviewItemsSolid,
    parseShowcasePreviewParam: parseShowcasePreviewParamSolid,
  } = showcasePreviewModule,
  { catalogPresentationNotes: catalogPresentationNotesSolid } =
    showcaseTreeModule,
  {
    focusShowcaseControl: focusShowcaseControlSolid,
    showcaseCardSelector: showcaseCardSelectorSolid,
  } = showcaseScreenModule,
  {
    neighbouringImageSources: neighbouringImageSourcesSolid,
    useImagePreload: useImagePreloadSolid,
  } = imagePreloadModule,
  readOptionSolid = function readOptionSolid<Value>(
    valueSolid: OptionValue<Value>,
  ): Value {
    if (typeof valueSolid === "function") {
      return (valueSolid as () => Value)();
    }
    return valueSolid;
  },
  resolvePreviewRequestSolid = function resolvePreviewRequestSolid(
    previewParameterRawSolid: string | null,
  ): PreviewRequest {
    if (previewParameterRawSolid !== null && previewParameterRawSolid !== "") {
      return parseShowcasePreviewParamSolid(previewParameterRawSolid);
    }
    return undefined;
  },
  resolvePreviewIndexSolid = function resolvePreviewIndexSolid(
    previewItemsSolid: readonly ShowcasePreviewItem[],
    previewRequestSolid: PreviewRequest,
  ): number {
    if (previewRequestSolid) {
      return findShowcasePreviewIndexSolid(
        previewItemsSolid,
        previewRequestSolid.nodeId,
        previewRequestSolid.kind,
      );
    }
    return -1;
  },
  resolveActivePreviewItemSolid = function resolveActivePreviewItemSolid(
    previewItemsSolid: readonly ShowcasePreviewItem[],
    previewIndexSolid: number,
    isPreviewOpenSolid: boolean,
  ): ShowcasePreviewItem | undefined {
    if (isPreviewOpenSolid) {
      return previewItemsSolid[previewIndexSolid] ?? undefined;
    }
    return undefined;
  },
  resolvePreviewLevelIdSolid = function resolvePreviewLevelIdSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    activePreviewItemSolid: ShowcasePreviewItem | undefined,
  ): number | undefined {
    if (activePreviewItemSolid !== undefined) {
      return getShowcasePreviewContainingLevelIdSolid(
        nodesSolid,
        activePreviewItemSolid.nodeId,
      );
    }
    return undefined;
  },
  resolveNeighbouringPreviewImagesSolid =
    function resolveNeighbouringPreviewImagesSolid(
      isPreviewOpenSolid: boolean,
      previewItemsSolid: readonly ShowcasePreviewItem[],
      previewIndexSolid: number,
    ): readonly string[] {
      if (isPreviewOpenSolid) {
        return neighbouringImageSourcesSolid(
          previewItemsSolid,
          previewIndexSolid,
        );
      }
      return [];
    },
  searchFromParametersSolid = function searchFromParametersSolid(
    parametersSolid: Readonly<URLSearchParams>,
  ): string {
    const textSolid = parametersSolid.toString();
    if (textSolid) {
      return `?${textSolid}`;
    }
    return "";
  },
  clearPreviewParameterSolid = function clearPreviewParameterSolid(
    navigateSolid: ReturnType<typeof useNavigate>,
    locationSolid: ShowcasePreviewLocation,
  ): void {
    const parametersSolid = new URLSearchParams(locationSolid.search);
    parametersSolid.delete("preview");
    const searchSolid = searchFromParametersSolid(parametersSolid);
    navigateSolid(
      `${locationSolid.pathname}${searchSolid}${locationSolid.hash}`,
      { replace: true },
    );
  },
  resolvePreviewWindowSolid = function resolvePreviewWindowSolid(
    previewItemsSolid: readonly ShowcasePreviewItem[],
    previewRequestSolid: PreviewRequest,
  ): { readonly previewIndex: number; readonly previewOpen: boolean } {
    const previewIndexSolid = resolvePreviewIndexSolid(
      previewItemsSolid,
      previewRequestSolid,
    );
    return {
      previewIndex: previewIndexSolid,
      previewOpen: previewRequestSolid !== undefined && previewIndexSolid >= 0,
    };
  },
  derivePreviewDataSolid = function derivePreviewDataSolid(
    previewItemsSolid: readonly ShowcasePreviewItem[],
    previewRequestSolid: PreviewRequest,
  ): PreviewDataDerived {
    const { previewIndex: previewIndexSolid, previewOpen: previewOpenSolid } =
        resolvePreviewWindowSolid(previewItemsSolid, previewRequestSolid),
      activePreviewItemSolid = resolveActivePreviewItemSolid(
        previewItemsSolid,
        previewIndexSolid,
        previewOpenSolid,
      ),
      neighbouringImagesSolid = resolveNeighbouringPreviewImagesSolid(
        previewOpenSolid,
        previewItemsSolid,
        previewIndexSolid,
      );
    return {
      activePreviewItem: activePreviewItemSolid,
      neighbouringImages: neighbouringImagesSolid,
      previewIndex: previewIndexSolid,
      previewOpen: previewOpenSolid,
    };
  },
  useShowcasePreviewDataSolid = function useShowcasePreviewDataSolid(
    nodesSolid: OptionValue<readonly DomainTypes.ShowcaseNode[]>,
    previewRequestSolid: OptionValue<PreviewRequest>,
  ): UseShowcasePreviewDataResult {
    const previewItemsSolid = createMemo<readonly ShowcasePreviewItem[]>(() =>
        getShowcasePreviewItemsSolid(readOptionSolid(nodesSolid)),
      ),
      derivedSolid = createMemo<PreviewDataDerived>(() =>
        derivePreviewDataSolid(
          previewItemsSolid(),
          readOptionSolid(previewRequestSolid),
        ),
      );

    useImagePreloadSolid(() => derivedSolid().neighbouringImages, {
      delay: 120,
    });

    return {
      get activePreviewItem(): ShowcasePreviewItem | undefined {
        return derivedSolid().activePreviewItem;
      },
      get previewIndex(): number {
        return derivedSolid().previewIndex;
      },
      get previewItems(): readonly ShowcasePreviewItem[] {
        return previewItemsSolid();
      },
      get previewOpen(): boolean {
        return derivedSolid().previewOpen;
      },
    };
  },
  resolvePresentationIndexSolid = function resolvePresentationIndexSolid(
    notesSolid: readonly PresentationNote[],
    nodeIdSolid: number | undefined,
  ): number {
    if (nodeIdSolid === undefined) {
      return 0;
    }
    return notesSolid.findIndex(
      (itemSolid) => itemSolid.nodeId === nodeIdSolid,
    );
  },
  openPresentationForSolid = function openPresentationForSolid(
    contextSolid: PresentationContext,
    nodeIdSolid?: number,
  ): void {
    const notesSolid = contextSolid.presentationNotes;
    if (notesSolid.length === 0) {
      return;
    }
    const indexSolid = resolvePresentationIndexSolid(notesSolid, nodeIdSolid),
      resolvedSolid = Math.max(indexSolid, 0);
    Reflect.set(
      contextSolid.presentReturnNodeIdReference,
      "current",
      notesSolid[resolvedSolid]?.nodeId,
    );
    contextSolid.setPresentIndex(resolvedSolid);
  },
  closePresentationForSolid = function closePresentationForSolid(
    contextSolid: PresentationContext,
  ): void {
    contextSolid.setPresentIndex(undefined);
  },
  changePresentIndexForSolid = function changePresentIndexForSolid(
    contextSolid: PresentationContext,
    updaterSolid: PresentIndexUpdater,
  ): void {
    contextSolid.setPresentIndex((currentSolid) => {
      if (typeof updaterSolid === "function") {
        return updaterSolid(currentSolid ?? 0);
      }
      return updaterSolid;
    });
  },
  createPresentationActionsSolid = function createPresentationActionsSolid(
    contextSolid: PresentationContext,
  ): PresentationActions {
    return {
      changePresentIndex: (updaterSolid): void => {
        changePresentIndexForSolid(contextSolid, updaterSolid);
      },
      closePresentation: (): void => {
        closePresentationForSolid(contextSolid);
      },
      openPresentation: (nodeIdSolid): void => {
        openPresentationForSolid(contextSolid, nodeIdSolid);
      },
    };
  },
  usePresentationFocusReturnSolid = function usePresentationFocusReturnSolid(
    stateSolid: PresentationState,
    sectionReferenceSolid: LockedReferenceObject<LockedHTMLElement | null>,
  ): void {
    const presentReturnNodeIdReferenceSolid =
      stateSolid.presentReturnNodeIdReference;
    createEffect(
      () => stateSolid.presentIndex,
      (presentIndexSolid): void => {
        if (presentIndexSolid !== undefined) {
          return;
        }
        const nodeIdSolid = presentReturnNodeIdReferenceSolid.current;
        if (nodeIdSolid === undefined) {
          return;
        }
        Reflect.set(presentReturnNodeIdReferenceSolid, "current", undefined);
        focusShowcaseControlSolid(
          sectionReferenceSolid,
          showcaseCardSelectorSolid(nodeIdSolid),
        );
      },
    );
  },
  useShowcasePresentationSolid = function useShowcasePresentationSolid(
    nodesSolid: OptionValue<readonly DomainTypes.ShowcaseNode[]>,
    sectionReferenceSolid: LockedReferenceObject<LockedHTMLElement | null>,
  ): ShowcasePresentationResult {
    const notesSolid = createMemo<readonly PresentationNote[]>(() =>
        catalogPresentationNotesSolid(readOptionSolid(nodesSolid)),
      ),
      [presentIndexSignalSolid, setPresentIndexSolid] = createSignal<
        number | undefined
      >(),
      presentReturnNodeIdReferenceSolid: LockedReferenceObject<
        number | undefined
      > = { current: undefined },
      stateSolid: PresentationState = {
        get presentIndex(): number | undefined {
          return presentIndexSignalSolid();
        },
        presentReturnNodeIdReference: presentReturnNodeIdReferenceSolid,
        setPresentIndex: setPresentIndexSolid,
      },
      contextSolid: PresentationContext = {
        get presentationNotes(): readonly PresentationNote[] {
          return notesSolid();
        },
        presentReturnNodeIdReference: presentReturnNodeIdReferenceSolid,
        setPresentIndex: setPresentIndexSolid,
      },
      actionsSolid = createPresentationActionsSolid(contextSolid);

    usePresentationFocusReturnSolid(stateSolid, sectionReferenceSolid);

    return {
      changePresentIndex: actionsSolid.changePresentIndex,
      closePresentation: actionsSolid.closePresentation,
      openPresentation: actionsSolid.openPresentation,
      get presentIndex(): number | undefined {
        return stateSolid.presentIndex;
      },
      get presentationNotes(): readonly PresentationNote[] {
        return notesSolid();
      },
    };
  },
  showcasePreviewDataModuleSolid = {
    clearPreviewParameter: clearPreviewParameterSolid,
    resolvePreviewLevelId: resolvePreviewLevelIdSolid,
    resolvePreviewRequest: resolvePreviewRequestSolid,
    searchFromParameters: searchFromParametersSolid,
    useShowcasePresentation: useShowcasePresentationSolid,
    useShowcasePreviewData: useShowcasePreviewDataSolid,
  };

export default showcasePreviewDataModuleSolid;
