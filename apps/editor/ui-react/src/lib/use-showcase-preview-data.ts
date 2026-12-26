"use no memo";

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
import { useEffect, useMemo, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import imagePreloadModule from "./image-preload";
import showcasePreviewModule from "./showcase-preview";
import showcaseTreeModule from "./showcase-tree";
import type { useNavigate } from "react-router-dom";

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
  readonly setPresentIndex: SetPresentIndexUpdater;
}

type PresentIndexUpdater = number | ((current: number) => number);
type SetPresentIndexUpdater = ReturnType<
  typeof useState<number | undefined>
>[1];

interface PresentationContext {
  readonly presentationNotes: readonly PresentationNote[];
  readonly presentReturnNodeIdReference: LockedReferenceObject<
    number | undefined
  >;
  readonly setPresentIndex: SetPresentIndexUpdater;
}

interface PresentationActions {
  readonly changePresentIndex: (updater: PresentIndexUpdater) => void;
  readonly closePresentation: () => void;
  readonly openPresentation: (nodeId?: number) => void;
}
const {
    findShowcasePreviewIndex,
    getShowcasePreviewContainingLevelId,
    getShowcasePreviewItems,
    parseShowcasePreviewParam,
  } = showcasePreviewModule,
  { catalogPresentationNotes } = showcaseTreeModule,
  { focusShowcaseControl, showcaseCardSelector } = showcaseScreenModule,
  { neighbouringImageSources, useImagePreload } = imagePreloadModule,
  resolvePreviewRequest = function resolvePreviewRequest(
    previewParameterRaw: string | null,
  ): PreviewRequest {
    if (previewParameterRaw !== null && previewParameterRaw !== "") {
      return parseShowcasePreviewParam(previewParameterRaw);
    }
    return undefined;
  },
  resolvePreviewIndex = function resolvePreviewIndex(
    previewItems: readonly ShowcasePreviewItem[],
    previewRequest: PreviewRequest,
  ): number {
    if (previewRequest) {
      return findShowcasePreviewIndex(
        previewItems,
        previewRequest.nodeId,
        previewRequest.kind,
      );
    }
    return -1;
  },
  resolveActivePreviewItem = function resolveActivePreviewItem(
    previewItems: readonly ShowcasePreviewItem[],
    previewIndex: number,
    isPreviewOpen: boolean,
  ): ShowcasePreviewItem | undefined {
    if (isPreviewOpen) {
      return previewItems[previewIndex] ?? undefined;
    }
    return undefined;
  },
  resolvePreviewLevelId = function resolvePreviewLevelId(
    nodes: readonly DomainTypes.ShowcaseNode[],
    activePreviewItem: ShowcasePreviewItem | undefined,
  ): number | undefined {
    if (activePreviewItem !== undefined) {
      return getShowcasePreviewContainingLevelId(
        nodes,
        activePreviewItem.nodeId,
      );
    }
    return undefined;
  },
  resolveNeighbouringPreviewImages = function resolveNeighbouringPreviewImages(
    isPreviewOpen: boolean,
    previewItems: readonly ShowcasePreviewItem[],
    previewIndex: number,
  ): readonly string[] {
    if (isPreviewOpen) {
      return neighbouringImageSources(previewItems, previewIndex);
    }
    return [];
  },
  searchFromParameters = function searchFromParameters(
    parameters: Readonly<URLSearchParams>,
  ): string {
    const text = parameters.toString();
    if (text) {
      return `?${text}`;
    }
    return "";
  },
  clearPreviewParameter = function clearPreviewParameter(
    navigate: ReturnType<typeof useNavigate>,
    location: ShowcasePreviewLocation,
  ): void {
    const parameters = new URLSearchParams(location.search);
    parameters.delete("preview");
    void navigate(
      {
        hash: location.hash,
        pathname: location.pathname,
        search: searchFromParameters(parameters),
      },
      { replace: true },
    );
  },
  resolvePreviewWindow = function resolvePreviewWindow(
    previewItems: readonly ShowcasePreviewItem[],
    previewRequest: PreviewRequest,
  ): { readonly previewIndex: number; readonly previewOpen: boolean } {
    const previewIndex = resolvePreviewIndex(previewItems, previewRequest);
    return {
      previewIndex,
      previewOpen: previewRequest !== undefined && previewIndex >= 0,
    };
  },
  derivePreviewData = function derivePreviewData(
    previewItems: readonly ShowcasePreviewItem[],
    previewRequest: PreviewRequest,
  ): PreviewDataDerived {
    const { previewIndex, previewOpen } = resolvePreviewWindow(
        previewItems,
        previewRequest,
      ),
      activePreviewItem = resolveActivePreviewItem(
        previewItems,
        previewIndex,
        previewOpen,
      ),
      neighbouringImages = resolveNeighbouringPreviewImages(
        previewOpen,
        previewItems,
        previewIndex,
      );
    return { activePreviewItem, neighbouringImages, previewIndex, previewOpen };
  },
  useShowcasePreviewData = function useShowcasePreviewData(
    nodes: readonly DomainTypes.ShowcaseNode[],
    previewRequest: PreviewRequest,
  ): UseShowcasePreviewDataResult {
    const previewItems = useMemo<readonly ShowcasePreviewItem[]>(
        () => getShowcasePreviewItems(nodes),
        [nodes],
      ),
      derived = derivePreviewData(previewItems, previewRequest);
    useImagePreload(derived.neighbouringImages, { delay: 120 });
    return {
      activePreviewItem: derived.activePreviewItem,
      previewIndex: derived.previewIndex,
      previewItems,
      previewOpen: derived.previewOpen,
    };
  },
  resolvePresentationIndex = function resolvePresentationIndex(
    notes: readonly PresentationNote[],
    nodeId: number | undefined,
  ): number {
    if (nodeId === undefined) {
      return 0;
    }
    return notes.findIndex((item) => item.nodeId === nodeId);
  },
  usePresentationState = function usePresentationState(): PresentationState {
    const [presentIndex, setPresentIndex] = useState<number | undefined>(),
      presentReturnNodeIdReference = useRef<number | undefined>(undefined);
    return { presentIndex, presentReturnNodeIdReference, setPresentIndex };
  },
  openPresentationFor = function openPresentationFor(
    context: PresentationContext,
    nodeId?: number,
  ): void {
    if (context.presentationNotes.length === 0) {
      return;
    }
    const index = resolvePresentationIndex(context.presentationNotes, nodeId),
      resolved = Math.max(index, 0);
    Reflect.set(
      context.presentReturnNodeIdReference,
      "current",
      context.presentationNotes[resolved]?.nodeId,
    );
    context.setPresentIndex(resolved);
  },
  closePresentationFor = function closePresentationFor(
    context: PresentationContext,
  ): void {
    context.setPresentIndex(undefined);
  },
  changePresentIndexFor = function changePresentIndexFor(
    context: PresentationContext,
    updater: PresentIndexUpdater,
  ): void {
    context.setPresentIndex((current) => {
      if (typeof updater === "function") {
        return updater(current ?? 0);
      }
      return updater;
    });
  },
  createPresentationActions = function createPresentationActions(
    context: PresentationContext,
  ): PresentationActions {
    return {
      changePresentIndex: changePresentIndexFor.bind(undefined, context),
      closePresentation: closePresentationFor.bind(undefined, context),
      openPresentation: openPresentationFor.bind(undefined, context),
    };
  },
  usePresentationFocusReturn = function usePresentationFocusReturn(
    presentationState: PresentationState,
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
  ): void {
    const { presentIndex, presentReturnNodeIdReference } = presentationState;
    useEffect(() => {
      if (presentIndex !== undefined) {
        return;
      }
      const nodeId = presentReturnNodeIdReference.current;
      if (nodeId === undefined) {
        return;
      }
      Reflect.set(presentReturnNodeIdReference, "current", undefined);
      focusShowcaseControl(sectionReference, showcaseCardSelector(nodeId));
    }, [presentIndex, presentReturnNodeIdReference, sectionReference]);
  },
  buildPresentationResult = function buildPresentationResult(
    presentationNotes: readonly PresentationNote[],
    presentationState: PresentationState,
    actions: PresentationActions,
  ): ShowcasePresentationResult {
    return {
      changePresentIndex: actions.changePresentIndex,
      closePresentation: actions.closePresentation,
      openPresentation: actions.openPresentation,
      presentIndex: presentationState.presentIndex,
      presentationNotes,
    };
  },
  useShowcasePresentation = function useShowcasePresentation(
    nodes: readonly DomainTypes.ShowcaseNode[],
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
  ): ShowcasePresentationResult {
    const presentationNotes = catalogPresentationNotes(nodes),
      presentationState = usePresentationState(),
      context: PresentationContext = {
        presentReturnNodeIdReference:
          presentationState.presentReturnNodeIdReference,
        presentationNotes,
        setPresentIndex: presentationState.setPresentIndex,
      },
      actions = createPresentationActions(context);
    usePresentationFocusReturn(presentationState, sectionReference);
    return buildPresentationResult(
      presentationNotes,
      presentationState,
      actions,
    );
  },
  showcasePreviewDataModule = {
    clearPreviewParameter,
    resolvePreviewLevelId,
    resolvePreviewRequest,
    searchFromParameters,
    useShowcasePresentation,
    useShowcasePreviewData,
  };

export default showcasePreviewDataModule;
