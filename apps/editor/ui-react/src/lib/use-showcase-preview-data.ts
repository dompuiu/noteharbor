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
  useShowcasePreviewData = function useShowcasePreviewData(
    nodes: readonly DomainTypes.ShowcaseNode[],
    previewRequest: PreviewRequest,
  ): UseShowcasePreviewDataResult {
    const previewItems = useMemo<readonly ShowcasePreviewItem[]>(
        () => getShowcasePreviewItems(nodes),
        [nodes],
      ),
      previewIndex = resolvePreviewIndex(previewItems, previewRequest),
      isPreviewOpen = previewRequest !== undefined && previewIndex >= 0,
      activePreviewItem = resolveActivePreviewItem(
        previewItems,
        previewIndex,
        isPreviewOpen,
      ),
      neighbouringPreviewImages = resolveNeighbouringPreviewImages(
        isPreviewOpen,
        previewItems,
        previewIndex,
      );
    useImagePreload(neighbouringPreviewImages, { delay: 120 });
    return {
      activePreviewItem,
      previewIndex,
      previewItems,
      previewOpen: isPreviewOpen,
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
  useShowcasePresentation = function useShowcasePresentation(
    nodes: readonly DomainTypes.ShowcaseNode[],
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
  ): ShowcasePresentationResult {
    const presentationNotes: readonly PresentationNote[] =
        catalogPresentationNotes(nodes),
      [presentIndex, setPresentIndex] = useState<number | undefined>(),
      presentReturnNodeIdReference = useRef<number | undefined>(undefined),
      openPresentation = function openPresentation(nodeId?: number): void {
        if (presentationNotes.length === 0) {
          return;
        }

        const index = resolvePresentationIndex(presentationNotes, nodeId),
          resolved = Math.max(index, 0);

        presentReturnNodeIdReference.current =
          presentationNotes[resolved]?.nodeId ?? undefined;
        setPresentIndex(resolved);
      },
      closePresentation = function closePresentation(): void {
        setPresentIndex(undefined);
      },
      changePresentIndex = function changePresentIndex(
        updater: number | ((current: number) => number),
      ): void {
        setPresentIndex((current) => {
          if (typeof updater === "function") {
            return updater(current ?? 0);
          }
          return updater;
        });
      };

    useEffect(() => {
      if (presentIndex !== undefined) {
        return;
      }

      const nodeId = presentReturnNodeIdReference.current;

      if (nodeId === undefined) {
        return;
      }

      presentReturnNodeIdReference.current = undefined;
      focusShowcaseControl(sectionReference, showcaseCardSelector(nodeId));
    }, [presentIndex, sectionReference]);

    return {
      changePresentIndex,
      closePresentation,
      openPresentation,
      presentIndex,
      presentationNotes,
    };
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
