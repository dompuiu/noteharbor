/* oxlint-disable eslint/capitalized-comments, unicorn-js/no-adjacent-block-comments -- The use-showcase-preview-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type {
  PresentationNote,
  PreviewKind,
  ShowcasePreviewItem,
} from "./showcase-screen";
import type DomainTypes from "../types/domain";
import type { useNavigate } from "@solidjs/router";

/* jscpd:ignore-start */
interface ShowcasePreviewLocation {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
}

interface ShowcasePreviewControlsOptions {
  readonly activePreviewItem: ShowcasePreviewItem | undefined;
  readonly loading: boolean;
  readonly location: ShowcasePreviewLocation;
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly previewIndex: number;
  readonly previewItems: readonly ShowcasePreviewItem[];
  readonly previewOpen: boolean;
  readonly previewParamRaw: string | null;
  readonly previewRequest: PreviewRequest;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly siblingTrayNodeId: number | undefined;
}

interface PreviewRequestValue {
  readonly kind: "front" | "back";
  readonly nodeId: number;
}

type PreviewRequest = PreviewRequestValue | undefined;

interface UseShowcasePreviewDataResult {
  readonly activePreviewItem: ShowcasePreviewItem | undefined;
  readonly previewIndex: number;
  readonly previewItems: readonly ShowcasePreviewItem[];
  readonly previewOpen: boolean;
}

interface ShowcasePresentationResult {
  readonly changePresentIndex: (
    updater: number | ((current: number) => number),
  ) => void;
  readonly closePresentation: () => void;
  readonly openPresentation: (nodeId?: number) => void;
  readonly presentIndex: number | undefined;
  readonly presentationNotes: readonly PresentationNote[];
}

interface ShowcasePreviewControlsResult {
  readonly closeShowcasePreview: () => void;
  readonly endShowcasePreview: () => boolean;
  readonly jumpShowcasePreview: (position: number) => boolean;
  readonly moveShowcasePreview: (offset: number) => void;
  readonly openShowcasePreview: (
    node: DomainTypes.ShowcaseNode | undefined,
    kind: PreviewKind,
  ) => void;
  readonly selectShowcaseSide: (kind: string) => void;
  readonly startShowcasePreview: () => boolean;
}

interface UseShowcasePreviewResult extends ShowcasePresentationResult {
  readonly activePreviewItem: ShowcasePreviewItem | undefined;
  readonly closeShowcasePreview: () => void;
  readonly endShowcasePreview: () => boolean;
  readonly jumpShowcasePreview: (position: number) => boolean;
  readonly moveShowcasePreview: (offset: number) => void;
  readonly openShowcasePreview: (
    node: DomainTypes.ShowcaseNode | undefined,
    kind: PreviewKind,
  ) => void;
  readonly previewIndex: number;
  readonly previewItems: readonly ShowcasePreviewItem[];
  readonly previewOpen: boolean;
  readonly selectShowcaseSide: (kind: string) => void;
  readonly startShowcasePreview: () => boolean;
}

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type {
  PreviewRequest,
  ShowcasePresentationResult,
  ShowcasePreviewControlsOptions,
  ShowcasePreviewControlsResult,
  ShowcasePreviewLocation,
  UseShowcasePreviewDataResult,
  /* jscpd:ignore-end */
  UseShowcasePreviewResult,
};
