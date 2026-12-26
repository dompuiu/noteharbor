"use no memo";

import type {
  PreviewRequest,
  ShowcasePresentationResult,
  ShowcasePreviewControlsOptions,
  ShowcasePreviewControlsResult,
  ShowcasePreviewLocation,
  UseShowcasePreviewDataResult,
  UseShowcasePreviewOptions,
  UseShowcasePreviewResult,
} from "./use-showcase-preview-types";
import { useLocation, useNavigate } from "react-router-dom";
import showcasePreviewDataModule from "./use-showcase-preview-data";
import useShowcasePreviewControls from "./use-showcase-preview-controls";

interface PreviewRequestContext {
  readonly location: ShowcasePreviewLocation;
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly previewParameterRaw: string | null;
  readonly previewRequest: PreviewRequest;
}

const {
    resolvePreviewRequest,
    useShowcasePreviewData,
    useShowcasePresentation,
  } = showcasePreviewDataModule,
  usePreviewRequest = function usePreviewRequest(): PreviewRequestContext {
    const location = useLocation(),
      navigate = useNavigate(),
      previewParameters = new URLSearchParams(location.search),
      previewParameterRaw = previewParameters.get("preview"),
      previewRequest = resolvePreviewRequest(previewParameterRaw);
    return { location, navigate, previewParameterRaw, previewRequest };
  },
  createPreviewControlsOptions = function createPreviewControlsOptions(
    options: UseShowcasePreviewOptions,
    request: PreviewRequestContext,
    data: UseShowcasePreviewDataResult,
  ): ShowcasePreviewControlsOptions {
    return {
      activePreviewItem: data.activePreviewItem,
      loading: options.loading,
      location: request.location,
      navigate: request.navigate,
      nodes: options.nodes,
      previewIndex: data.previewIndex,
      previewItems: data.previewItems,
      previewOpen: data.previewOpen,
      previewParamRaw: request.previewParameterRaw,
      previewRequest: request.previewRequest,
      sectionRef: options.sectionRef,
      siblingTrayNodeId: options.siblingTrayNodeId,
    };
  },
  buildPresentationResult = function buildPresentationResult(
    presentation: ShowcasePresentationResult,
  ): ShowcasePresentationResult {
    return {
      changePresentIndex: presentation.changePresentIndex,
      closePresentation: presentation.closePresentation,
      openPresentation: presentation.openPresentation,
      presentIndex: presentation.presentIndex,
      presentationNotes: presentation.presentationNotes,
    };
  },
  buildPreviewDataResult = function buildPreviewDataResult(
    data: UseShowcasePreviewDataResult,
  ): UseShowcasePreviewDataResult {
    return {
      activePreviewItem: data.activePreviewItem,
      previewIndex: data.previewIndex,
      previewItems: data.previewItems,
      previewOpen: data.previewOpen,
    };
  },
  buildPreviewControlsResult = function buildPreviewControlsResult(
    controls: ShowcasePreviewControlsResult,
  ): ShowcasePreviewControlsResult {
    return {
      closeShowcasePreview: controls.closeShowcasePreview,
      endShowcasePreview: controls.endShowcasePreview,
      jumpShowcasePreview: controls.jumpShowcasePreview,
      moveShowcasePreview: controls.moveShowcasePreview,
      openShowcasePreview: controls.openShowcasePreview,
      selectShowcaseSide: controls.selectShowcaseSide,
      startShowcasePreview: controls.startShowcasePreview,
    };
  },
  buildShowcasePreviewResult = function buildShowcasePreviewResult(
    controls: ShowcasePreviewControlsResult,
    data: UseShowcasePreviewDataResult,
    presentation: ShowcasePresentationResult,
  ): UseShowcasePreviewResult {
    return {
      ...buildPresentationResult(presentation),
      ...buildPreviewControlsResult(controls),
      ...buildPreviewDataResult(data),
    };
  },
  // The Image popover over the note leaves, and the presentation room over the
  // Owned cards. Both ride the URL or a local index; this hook keeps their
  // Request parsing, neighbour preload and focus return in one place.
  useShowcasePreview = function useShowcasePreview(
    options: UseShowcasePreviewOptions,
  ): UseShowcasePreviewResult {
    const request = usePreviewRequest(),
      data = useShowcasePreviewData(options.nodes, request.previewRequest),
      presentation = useShowcasePresentation(options.nodes, options.sectionRef),
      controls = useShowcasePreviewControls(
        createPreviewControlsOptions(options, request, data),
      );
    return buildShowcasePreviewResult(controls, data, presentation);
  };

export default useShowcasePreview;
