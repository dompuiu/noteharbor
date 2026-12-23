import type {
  UseShowcasePreviewOptions,
  UseShowcasePreviewResult,
} from "./use-showcase-preview-types";
import { useLocation, useNavigate } from "react-router-dom";
import showcasePreviewDataModule from "./use-showcase-preview-data";
import useShowcasePreviewControls from "./use-showcase-preview-controls";

const {
    resolvePreviewRequest,
    useShowcasePreviewData,
    useShowcasePresentation,
  } = showcasePreviewDataModule,
  // The Image popover over the note leaves, and the presentation room over the
  // Owned cards. Both ride the URL or a local index; this hook keeps their
  // Request parsing, neighbour preload and focus return in one place.
  useShowcasePreview = function useShowcasePreview({
    loading,
    nodes,
    sectionRef,
    siblingTrayNodeId,
  }: UseShowcasePreviewOptions): UseShowcasePreviewResult {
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
