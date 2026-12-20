import { useEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { neighbouringImageSources, useImagePreload } from "./imagePreload";
import {
  buildShowcasePreviewSearch,
  findShowcasePreviewIndex,
  getShowcasePreviewContainingLevelId,
  getShowcasePreviewItems,
  parseShowcasePreviewParam,
} from "./showcasePreview";
import type {
  PresentationNote,
  PreviewKind,
  ShowcasePreviewItem,
} from "./showcaseScreen";
import { focusShowcaseControl, showcaseCardSelector } from "./showcaseScreen";
import { catalogPresentationNotes, findNodeIdPath } from "./showcaseTree";
import { showcaseNodeSearch } from "./routes";
import type { ShowcaseNode } from "../types/domain";

interface UseShowcasePreviewOptions {
  loading: boolean;
  nodes: ShowcaseNode[];
  sectionRef: RefObject<HTMLElement | null>;
  siblingTrayNodeId: number | undefined;
}

// The Image popover over the note leaves, and the presentation room over the
// Owned cards. Both ride the URL or a local index; this hook keeps their
// Request parsing, neighbour preload and focus return in one place.
export const useShowcasePreview = function useShowcasePreview({
  loading,
  nodes,
  sectionRef,
  siblingTrayNodeId,
}: UseShowcasePreviewOptions) {
  const location = useLocation(),
    navigate = useNavigate(),
    previewParamRaw = new URLSearchParams(location.search).get("preview");
  let previewRequest;
  if (previewParamRaw) {
    previewRequest = parseShowcasePreviewParam(previewParamRaw);
  } else {
    previewRequest = undefined;
  }

  {
    const previewItems = useMemo<ShowcasePreviewItem[]>(
      () => getShowcasePreviewItems(nodes),
      [nodes],
    );
    let previewIndex: number,
      previewOpen,
      activePreviewItem: ShowcasePreviewItem | undefined;
    if (previewRequest) {
      previewIndex = findShowcasePreviewIndex(
        previewItems,
        previewRequest.nodeId,
        previewRequest.kind,
      );
    } else {
      previewIndex = -1;
    }

    previewOpen = previewRequest != undefined && previewIndex >= 0;
    if (previewOpen) {
      activePreviewItem = previewItems[previewIndex] ?? undefined;
    } else {
      activePreviewItem = undefined;
    }

    {
      const neighbouringPreviewImages: string[] = useMemo(() => {
        if (previewOpen) {
          return neighbouringImageSources(previewItems, previewIndex);
        }
        return [];
      }, [previewIndex, previewItems, previewOpen]);
      useImagePreload(neighbouringPreviewImages, { delay: 120 });
    }
    {
      const restorePreviewFocusNodeIdRef = useRef<number | undefined>(
          undefined,
        ),
        wasPreviewOpenRef = useRef(false),
        // One slide per owned card: a catalog entry uses its primary, a note leaf
        // Its own Note. Seen and unseen cards are skipped. A presentation-only
        // Showcase reads note leaves through the same owned flag.
        presentationNotes = useMemo<PresentationNote[]>(
          () => catalogPresentationNotes(nodes),
          [nodes],
        ),
        [presentIndex, setPresentIndex] = useState<number | undefined>(
          undefined,
        ),
        presentReturnNodeIdRef = useRef<number | undefined>(undefined);

      let openShowcasePreview = function openShowcasePreview(
          node: ShowcaseNode | undefined,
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
            restorePreviewFocusNodeIdRef.current = node.id;
            {
              const nodeRaw = new URLSearchParams(location.search).get("node");
              void navigate({
                search: buildShowcasePreviewSearch({
                  node: nodeRaw,
                  previewKind: item.kind,
                  previewNodeId: item.nodeId,
                }),
              });
            }
          }
        },
        replaceShowcasePreview = function replaceShowcasePreview(
          item: ShowcasePreviewItem,
        ) {
          const levelId = getShowcasePreviewContainingLevelId(
            nodes,
            item.nodeId,
          );
          restorePreviewFocusNodeIdRef.current = item.nodeId;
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
          const params = new URLSearchParams(location.search),
            nodeRaw = params.get("node"),
            nodeResolves =
              nodeRaw == undefined ||
              findNodeIdPath(nodes, Number(nodeRaw)).length > 0;

          if (nodeResolves) {
            params.delete("preview");
            const text = params.toString();
            let searchValue;
            if (text) {
              searchValue = `?${text}`;
            } else {
              searchValue = "";
            }
            void navigate({ search: searchValue }, { replace: true });
            return;
          }

          {
            let levelId;
            if (activePreviewItem != undefined) {
              levelId = getShowcasePreviewContainingLevelId(
                nodes,
                activePreviewItem.nodeId,
              );
            } else {
              levelId = undefined;
            }

            void navigate(
              { search: showcaseNodeSearch(levelId) },
              { replace: true },
            );
          }
        },
        openPresentation = function openPresentation(nodeId?: number) {
          if (presentationNotes.length === 0) {
            return;
          }

          let index, resolved;
          if (nodeId == undefined) {
            index = 0;
          } else {
            index = presentationNotes.findIndex(
              (item) => item.nodeId === nodeId,
            );
          }

          resolved = Math.max(index, 0);

          presentReturnNodeIdRef.current =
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

        const nodeId = presentReturnNodeIdRef.current;

        if (nodeId == undefined) {
          return;
        }

        presentReturnNodeIdRef.current = undefined;
        focusShowcaseControl(sectionRef, showcaseCardSelector(nodeId));
      }, [presentIndex, sectionRef]);

      useEffect(() => {
        if (wasPreviewOpenRef.current && !previewOpen) {
          const nodeId = restorePreviewFocusNodeIdRef.current;
          restorePreviewFocusNodeIdRef.current = undefined;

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

        wasPreviewOpenRef.current = previewOpen;
      }, [previewOpen, sectionRef, siblingTrayNodeId]);

      // A `?preview=` that no longer resolves falls back to the same level without
      // The popover, so a stale link never leaves a blank overlay.
      useEffect(() => {
        if (loading || previewParamRaw == undefined || previewOpen) {
          return;
        }

        if (previewRequest == undefined || previewIndex < 0) {
          const params = new URLSearchParams(location.search);
          params.delete("preview");
          {
            const text = params.toString();
            let searchValue;
            if (text) {
              searchValue = `?${text}`;
            } else {
              searchValue = "";
            }
            void navigate(
              {
                hash: location.hash,
                pathname: location.pathname,
                search: searchValue,
              },
              { replace: true },
            );
          }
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
    }
  }
};
