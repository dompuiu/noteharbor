import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import showcaseScreenModule, {
  type PresentationNote,
  type PreviewKind,
  type ShowcasePreviewItem,
} from "./showcase-screen";
import { useLocation, useNavigate } from "react-router-dom";
import type DomainTypes from "../types/domain";
import imagePreloadModule from "./image-preload";
import routesModule from "./routes";
import showcasePreviewModule from "./showcase-preview";
import showcaseTreeModule from "./showcase-tree";

interface UseShowcasePreviewOptions {
  loading: boolean;
  nodes: DomainTypes.ShowcaseNode[];
  sectionRef: RefObject<HTMLElement | null>;
  siblingTrayNodeId: number | undefined;
}

interface ShowcasePreviewLocation {
  hash: string;
  pathname: string;
  search: string;
}

interface ShowcasePreviewControlsOptions {
  activePreviewItem: ShowcasePreviewItem | undefined;
  loading: boolean;
  location: ShowcasePreviewLocation;
  navigate: ReturnType<typeof useNavigate>;
  nodes: DomainTypes.ShowcaseNode[];
  previewIndex: number;
  previewItems: ShowcasePreviewItem[];
  previewOpen: boolean;
  previewParamRaw: string | null;
  previewRequest: ReturnType<typeof parseShowcasePreviewParam>;
  sectionRef: RefObject<HTMLElement | null>;
  siblingTrayNodeId: number | undefined;
}

type PreviewRequest = ReturnType<typeof parseShowcasePreviewParam>;

// The Image popover over the note leaves, and the presentation room over the
// Owned cards. Both ride the URL or a local index; this hook keeps their
// Request parsing, neighbour preload and focus return in one place.
const {
    buildShowcasePreviewSearch,
    findShowcasePreviewIndex,
    getShowcasePreviewContainingLevelId,
    getShowcasePreviewItems,
    parseShowcasePreviewParam,
  } = showcasePreviewModule,
  { catalogPresentationNotes, findNodeIdPath } = showcaseTreeModule,
  { focusShowcaseControl, showcaseCardSelector } = showcaseScreenModule,
  { neighbouringImageSources, useImagePreload } = imagePreloadModule,
  { showcaseNodeSearch } = routesModule,
  resolvePreviewRequest = function resolvePreviewRequest(
    previewParameterRaw: string | null,
  ): PreviewRequest {
    if (previewParameterRaw) {
      return parseShowcasePreviewParam(previewParameterRaw);
    }
    return;
  },
  resolvePreviewIndex = function resolvePreviewIndex(
    previewItems: ShowcasePreviewItem[],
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
    previewItems: ShowcasePreviewItem[],
    previewIndex: number,
    isPreviewOpen: boolean,
  ): ShowcasePreviewItem | undefined {
    if (isPreviewOpen) {
      return previewItems[previewIndex] ?? undefined;
    }
    return;
  },
  resolvePreviewLevelId = function resolvePreviewLevelId(
    nodes: DomainTypes.ShowcaseNode[],
    activePreviewItem: ShowcasePreviewItem | undefined,
  ): number | undefined {
    if (activePreviewItem != undefined) {
      return getShowcasePreviewContainingLevelId(
        nodes,
        activePreviewItem.nodeId,
      );
    }
    return;
  },
  resolveNeighbouringPreviewImages = function resolveNeighbouringPreviewImages(
    isPreviewOpen: boolean,
    previewItems: ShowcasePreviewItem[],
    previewIndex: number,
  ): string[] {
    if (isPreviewOpen) {
      return neighbouringImageSources(previewItems, previewIndex);
    }
    return [];
  },
  searchFromParameters = function searchFromParameters(
    parameters: URLSearchParams,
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
  ) {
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
    nodes: DomainTypes.ShowcaseNode[],
    previewRequest: PreviewRequest,
  ) {
    const previewItems = useMemo<ShowcasePreviewItem[]>(
        () => getShowcasePreviewItems(nodes),
        [nodes],
      ),
      previewIndex = resolvePreviewIndex(previewItems, previewRequest),
      isPreviewOpen = previewRequest != undefined && previewIndex >= 0,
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
    notes: PresentationNote[],
    nodeId: number | undefined,
  ): number {
    if (nodeId == undefined) {
      return 0;
    }
    return notes.findIndex((item) => item.nodeId === nodeId);
  },
  useShowcasePresentation = function useShowcasePresentation(
    nodes: DomainTypes.ShowcaseNode[],
    sectionReference: RefObject<HTMLElement | null>,
  ) {
    const presentationNotes: PresentationNote[] =
        catalogPresentationNotes(nodes),
      [presentIndex, setPresentIndex] = useState<number | undefined>(),
      presentReturnNodeIdReference = useRef<number | undefined>(undefined),
      openPresentation = function openPresentation(nodeId?: number) {
        if (presentationNotes.length === 0) {
          return;
        }

        const index = resolvePresentationIndex(presentationNotes, nodeId),
          resolved = Math.max(index, 0);

        presentReturnNodeIdReference.current =
          presentationNotes[resolved]?.nodeId ?? undefined;
        setPresentIndex(resolved);
      },
      closePresentation = function closePresentation() {
        setPresentIndex(undefined);
      },
      changePresentIndex = function changePresentIndex(
        updater: number | ((current: number) => number),
      ) {
        setPresentIndex((current) => {
          if (typeof updater === "function") {
            return updater(current ?? 0);
          }
          return updater;
        });
      };

    useEffect(() => {
      if (presentIndex != undefined) {
        return;
      }

      const nodeId = presentReturnNodeIdReference.current;

      if (nodeId == undefined) {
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
  useShowcasePreviewControls = function useShowcasePreviewControls({
    activePreviewItem,
    loading,
    location,
    navigate,
    nodes,
    previewIndex,
    previewItems,
    previewOpen,
    previewParamRaw,
    previewRequest,
    sectionRef,
    siblingTrayNodeId,
  }: ShowcasePreviewControlsOptions) {
    const restorePreviewFocusNodeIdReference = useRef<number | undefined>(
        undefined,
      ),
      wasPreviewOpenReference = useRef(false),
      navigateOpenPreview = function navigateOpenPreview(
        item: ShowcasePreviewItem,
        nodeId: number,
      ) {
        const searchParameters = new URLSearchParams(location.search),
          nodeRaw = searchParameters.get("node");
        restorePreviewFocusNodeIdReference.current = nodeId;
        void navigate({
          search: buildShowcasePreviewSearch({
            node: nodeRaw,
            previewKind: item.kind,
            previewNodeId: item.nodeId,
          }),
        });
      },
      openShowcasePreview = function openShowcasePreview(
        node: DomainTypes.ShowcaseNode | undefined,
        kind: PreviewKind,
      ) {
        if (node?.node_type !== "note") {
          return;
        }

        const nodeItems = previewItems.filter(
          (item) => item.nodeId === node.id,
        );

        if (nodeItems.length === 0) {
          return;
        }

        {
          const item =
            nodeItems.find((entry) => entry.kind === kind) ?? nodeItems[0];
          navigateOpenPreview(item, node.id);
        }
      },
      replaceShowcasePreview = function replaceShowcasePreview(
        item: ShowcasePreviewItem,
      ) {
        const levelId = getShowcasePreviewContainingLevelId(nodes, item.nodeId);
        restorePreviewFocusNodeIdReference.current = item.nodeId;
        void navigate(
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
      moveShowcasePreview = function moveShowcasePreview(offset: number) {
        if (!previewOpen || previewItems.length === 0) {
          return;
        }

        const next = previewItems.at(
          (previewIndex + offset + previewItems.length) % previewItems.length,
        );

        if (next) {
          replaceShowcasePreview(next);
        }
      },
      selectShowcaseSide = function selectShowcaseSide(kind: string) {
        if (!activePreviewItem) {
          return;
        }

        const target = previewItems.find(
          (item) =>
            item.nodeId === activePreviewItem.nodeId && item.kind === kind,
        );

        if (target) {
          replaceShowcasePreview(target);
        }
      },
      jumpShowcasePreview = function jumpShowcasePreview(position: number) {
        const target = previewItems.at(position - 1);

        if (target) {
          replaceShowcasePreview(target);
          return true;
        }

        return false;
      },
      startShowcasePreview = function startShowcasePreview() {
        const first = previewItems.at(0);

        if (first && previewIndex !== 0) {
          replaceShowcasePreview(first);
          return true;
        }

        return false;
      },
      endShowcasePreview = function endShowcasePreview() {
        const last = previewItems.at(-1);

        if (last && previewIndex !== previewItems.length - 1) {
          replaceShowcasePreview(last);
          return true;
        }

        return false;
      },
      closeShowcasePreview = function closeShowcasePreview() {
        const parameters = new URLSearchParams(location.search),
          nodeRaw = parameters.get("node"),
          isNodeResolves =
            nodeRaw == undefined ||
            findNodeIdPath(nodes, Number(nodeRaw)).length > 0;

        if (isNodeResolves) {
          parameters.delete("preview");
          void navigate(
            { search: searchFromParameters(parameters) },
            { replace: true },
          );
          return;
        }

        {
          const levelId = resolvePreviewLevelId(nodes, activePreviewItem);
          void navigate(
            { search: showcaseNodeSearch(levelId) },
            { replace: true },
          );
        }
      };

    useEffect(() => {
      if (wasPreviewOpenReference.current && !previewOpen) {
        const nodeId = restorePreviewFocusNodeIdReference.current;
        restorePreviewFocusNodeIdReference.current = undefined;

        if (nodeId != undefined && siblingTrayNodeId != undefined) {
          // The current Note's photo in the tray opened this preview, so the
          // Popover returns focus there, not to the card behind the tray.
          requestAnimationFrame(() => {
            sectionRef.current
              ?.querySelector<HTMLElement>(".showcase-tray-current-photo")
              ?.focus();
          });
        } else if (nodeId != undefined) {
          focusShowcaseControl(sectionRef, showcaseCardSelector(nodeId));
        }
      }

      wasPreviewOpenReference.current = previewOpen;
    }, [previewOpen, sectionRef, siblingTrayNodeId]);

    // A `?preview=` that no longer resolves falls back to the same level without
    // The popover, so a stale link never leaves a blank overlay.
    useEffect(() => {
      if (loading || previewParamRaw == undefined || previewOpen) {
        return;
      }

      if (previewRequest == undefined || previewIndex < 0) {
        clearPreviewParameter(navigate, {
          hash: location.hash,
          pathname: location.pathname,
          search: location.search,
        });
      }
    }, [
      loading,
      location.hash,
      location.pathname,
      location.search,
      navigate,
      previewIndex,
      previewOpen,
      previewParamRaw,
      previewRequest,
    ]);

    return {
      closeShowcasePreview,
      endShowcasePreview,
      jumpShowcasePreview,
      moveShowcasePreview,
      openShowcasePreview,
      selectShowcaseSide,
      startShowcasePreview,
    };
  },
  useShowcasePreview = function useShowcasePreview({
    loading,
    nodes,
    sectionRef,
    siblingTrayNodeId,
  }: UseShowcasePreviewOptions) {
    const location = useLocation(),
      navigate = useNavigate(),
      previewParameters = new URLSearchParams(location.search),
      previewParameterRaw = previewParameters.get("preview"),
      previewRequest = resolvePreviewRequest(previewParameterRaw),
      { activePreviewItem, previewIndex, previewItems, previewOpen } =
        useShowcasePreviewData(nodes, previewRequest),
      {
        changePresentIndex,
        closePresentation,
        openPresentation,
        presentIndex,
        presentationNotes,
      } = useShowcasePresentation(nodes, sectionRef),
      {
        closeShowcasePreview,
        endShowcasePreview,
        jumpShowcasePreview,
        moveShowcasePreview,
        openShowcasePreview,
        selectShowcaseSide,
        startShowcasePreview,
      } = useShowcasePreviewControls({
        activePreviewItem,
        loading,
        location,
        navigate,
        nodes,
        previewIndex,
        previewItems,
        previewOpen,
        previewParamRaw: previewParameterRaw,
        previewRequest,
        sectionRef,
        siblingTrayNodeId,
      });
    return {
      activePreviewItem,
      changePresentIndex,
      closePresentation,
      closeShowcasePreview,
      endShowcasePreview,
      jumpShowcasePreview,
      moveShowcasePreview,
      openPresentation,
      openShowcasePreview,
      presentIndex,
      presentationNotes,
      previewIndex,
      previewItems,
      previewOpen,
      selectShowcaseSide,
      startShowcasePreview,
    };
  };

export default useShowcasePreview;
