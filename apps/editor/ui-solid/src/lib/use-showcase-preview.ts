/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, eslint/sort-keys, typescript/explicit-function-return-type, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types -- The use-showcase-preview module keeps the ported React structure and co-located handlers. */
import { createMemo } from "solid-js";
import { useLocation, useNavigate } from "@solidjs/router";
import type DomainTypes from "../types/domain";
import type { ShowcasePreviewItem } from "./showcase-screen";
import type {
  ShowcasePresentationResult,
  ShowcasePreviewControlsOptions,
  ShowcasePreviewControlsResult,
  ShowcasePreviewLocation,
  UseShowcasePreviewDataResult,
  UseShowcasePreviewResult,
} from "./use-showcase-preview-types";
import showcasePreviewDataModule from "./use-showcase-preview-data";
import useShowcasePreviewControlsSolid from "./use-showcase-preview-controls";

type OptionValue<Value> = Value | (() => Value);

interface UseShowcasePreviewOptionsSolid {
  readonly loading: OptionValue<boolean>;
  readonly nodes: OptionValue<readonly DomainTypes.ShowcaseNode[]>;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly siblingTrayNodeId: OptionValue<number | undefined>;
}

const {
    resolvePreviewRequest: resolvePreviewRequestSolid,
    useShowcasePresentation: useShowcasePresentationSolid,
    useShowcasePreviewData: useShowcasePreviewDataSolid,
  } = showcasePreviewDataModule,
  readOptionSolid = function readOptionSolid<Value>(
    valueSolid: OptionValue<Value>,
  ): Value {
    if (typeof valueSolid === "function") {
      return (valueSolid as () => Value)();
    }
    return valueSolid;
  },
  usePreviewRequestSolid = function usePreviewRequestSolid(): {
    readonly location: {
      readonly hash: string;
      readonly pathname: string;
      readonly search: string;
    };
    readonly navigate: ReturnType<typeof useNavigate>;
    readonly previewParameterRaw: () => string | null;
    readonly previewRequest: () => ReturnType<
      typeof resolvePreviewRequestSolid
    >;
  } {
    const locationSolid = useLocation(),
      navigateSolid = useNavigate(),
      previewParametersSolid = createMemo(
        () => new URLSearchParams(locationSolid.search),
      ),
      previewParameterRawSolid = createMemo(() =>
        previewParametersSolid().get("preview"),
      ),
      previewRequestSolid = createMemo(() =>
        resolvePreviewRequestSolid(previewParameterRawSolid()),
      );
    return {
      location: locationSolid,
      navigate: navigateSolid,
      previewParameterRaw: previewParameterRawSolid,
      previewRequest: previewRequestSolid,
    };
  },
  useShowcasePreviewSolid = function useShowcasePreviewSolid(
    optionsSolid: UseShowcasePreviewOptionsSolid,
  ): UseShowcasePreviewResult {
    const requestSolid = usePreviewRequestSolid(),
      nodesSourceSolid = (): readonly DomainTypes.ShowcaseNode[] =>
        readOptionSolid(optionsSolid.nodes),
      previewRequestSourceSolid = () => requestSolid.previewRequest(),
      dataSolid: UseShowcasePreviewDataResult = useShowcasePreviewDataSolid(
        nodesSourceSolid,
        previewRequestSourceSolid,
      ),
      presentationSolid: ShowcasePresentationResult =
        useShowcasePresentationSolid(nodesSourceSolid, optionsSolid.sectionRef),
      locationSnapshotSolid =
        function locationSnapshotSolid(): ShowcasePreviewLocation {
          const locationValueSolid = requestSolid.location;
          return {
            hash: locationValueSolid.hash,
            pathname: locationValueSolid.pathname,
            search: locationValueSolid.search,
          };
        },
      controlsOptionsSolid: ShowcasePreviewControlsOptions = {
        get activePreviewItem() {
          return dataSolid.activePreviewItem;
        },
        get loading(): boolean {
          return readOptionSolid(optionsSolid.loading);
        },
        get location(): ShowcasePreviewLocation {
          return locationSnapshotSolid();
        },
        navigate: requestSolid.navigate,
        get nodes(): readonly DomainTypes.ShowcaseNode[] {
          return readOptionSolid(optionsSolid.nodes);
        },
        get previewIndex(): number {
          return dataSolid.previewIndex;
        },
        get previewItems() {
          return dataSolid.previewItems;
        },
        get previewOpen(): boolean {
          return dataSolid.previewOpen;
        },
        get previewParamRaw(): string | null {
          return requestSolid.previewParameterRaw();
        },
        get previewRequest() {
          return requestSolid.previewRequest();
        },
        sectionRef: optionsSolid.sectionRef,
        get siblingTrayNodeId(): number | undefined {
          return readOptionSolid(optionsSolid.siblingTrayNodeId);
        },
      },
      controlsSolid: ShowcasePreviewControlsResult =
        useShowcasePreviewControlsSolid(controlsOptionsSolid),
      resultSolid: UseShowcasePreviewResult = {
        changePresentIndex: presentationSolid.changePresentIndex,
        closePresentation: presentationSolid.closePresentation,
        openPresentation: presentationSolid.openPresentation,
        get presentIndex(): number | undefined {
          return presentationSolid.presentIndex;
        },
        get presentationNotes() {
          return presentationSolid.presentationNotes;
        },
        closeShowcasePreview: controlsSolid.closeShowcasePreview,
        endShowcasePreview: controlsSolid.endShowcasePreview,
        jumpShowcasePreview: controlsSolid.jumpShowcasePreview,
        moveShowcasePreview: controlsSolid.moveShowcasePreview,
        openShowcasePreview: controlsSolid.openShowcasePreview,
        selectShowcaseSide: controlsSolid.selectShowcaseSide,
        startShowcasePreview: controlsSolid.startShowcasePreview,
        get activePreviewItem(): ShowcasePreviewItem | undefined {
          return dataSolid.activePreviewItem;
        },
        get previewIndex(): number {
          return dataSolid.previewIndex;
        },
        get previewItems(): readonly ShowcasePreviewItem[] {
          return dataSolid.previewItems;
        },
        get previewOpen(): boolean {
          return dataSolid.previewOpen;
        },
      };
    return resultSolid;
  };

export default useShowcasePreviewSolid;
