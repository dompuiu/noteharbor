import type {
  ShowcasePreviewControlsOptions,
  ShowcasePreviewControlsResult,
} from "./use-showcase-preview-types";
import showcaseScreenModule, {
  type PreviewKind,
  type ShowcasePreviewItem,
} from "./showcase-screen";
import { useEffect, useRef } from "react";
import type DomainTypes from "../types/domain";
import routesModule from "./routes";
import showcasePreviewDataModule from "./use-showcase-preview-data";
import showcasePreviewModule from "./showcase-preview";
import showcaseTreeModule from "./showcase-tree";

const { buildShowcasePreviewSearch, getShowcasePreviewContainingLevelId } =
    showcasePreviewModule,
  { findNodeIdPath } = showcaseTreeModule,
  { focusShowcaseControl, showcaseCardSelector } = showcaseScreenModule,
  { showcaseNodeSearch } = routesModule,
  { clearPreviewParameter, resolvePreviewLevelId, searchFromParameters } =
    showcasePreviewDataModule,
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
  }: ShowcasePreviewControlsOptions): ShowcasePreviewControlsResult {
    const restorePreviewFocusNodeIdReference = useRef<number | undefined>(
        undefined,
      ),
      wasPreviewOpenReference = useRef(false),
      navigateOpenPreview = function navigateOpenPreview(
        item: ShowcasePreviewItem,
        nodeId: number,
      ): void {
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
      ): void {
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
      ): void {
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
      moveShowcasePreview = function moveShowcasePreview(offset: number): void {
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
      selectShowcaseSide = function selectShowcaseSide(kind: string): void {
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
      shouldJumpShowcasePreview = function shouldJumpShowcasePreview(
        position: number,
      ): boolean {
        const target = previewItems.at(position - 1);

        if (target) {
          replaceShowcasePreview(target);
          return true;
        }

        return false;
      },
      shouldStartShowcasePreview =
        function shouldStartShowcasePreview(): boolean {
          const first = previewItems.at(0);

          if (first && previewIndex !== 0) {
            replaceShowcasePreview(first);
            return true;
          }

          return false;
        },
      shouldEndShowcasePreview = function shouldEndShowcasePreview(): boolean {
        const last = previewItems.at(-1);

        if (last && previewIndex !== previewItems.length - 1) {
          replaceShowcasePreview(last);
          return true;
        }

        return false;
      },
      closeShowcasePreview = function closeShowcasePreview(): void {
        const parameters = new URLSearchParams(location.search),
          nodeRaw = parameters.get("node"),
          isNodeResolves =
            nodeRaw === null ||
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

        if (nodeId !== undefined && siblingTrayNodeId !== undefined) {
          // The current Note's photo in the tray opened this preview, so the
          // Popover returns focus there, not to the card behind the tray.
          requestAnimationFrame(() => {
            sectionRef.current
              ?.querySelector<HTMLElement>(".showcase-tray-current-photo")
              ?.focus();
          });
        } else if (nodeId !== undefined) {
          focusShowcaseControl(sectionRef, showcaseCardSelector(nodeId));
        }
      }

      wasPreviewOpenReference.current = previewOpen;
    }, [previewOpen, sectionRef, siblingTrayNodeId]);

    // A `?preview=` that no longer resolves falls back to the same level without
    // The popover, so a stale link never leaves a blank overlay.
    useEffect(() => {
      if (loading || previewParamRaw === null || previewOpen) {
        return;
      }

      if (previewRequest === undefined || previewIndex < 0) {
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
      endShowcasePreview: shouldEndShowcasePreview,
      jumpShowcasePreview: shouldJumpShowcasePreview,
      moveShowcasePreview,
      openShowcasePreview,
      selectShowcaseSide,
      startShowcasePreview: shouldStartShowcasePreview,
    };
  };

export default useShowcasePreviewControls;
