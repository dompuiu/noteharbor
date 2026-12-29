/* oxlint-disable eslint/capitalized-comments, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- The showcase-sibling-tray-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type { Setter } from "solid-js";
import type DomainTypes from "../types/domain";
import type showcasePreviewModule from "../lib/showcase-preview";

type SiblingPreviewItem = ReturnType<
  typeof showcasePreviewModule.getSiblingPreviewItems
>[number];

interface SiblingResource {
  readonly data: readonly DomainTypes.Note[];
  readonly error: string;
  readonly loading: boolean;
  readonly reload: () => void;
  readonly reloadToken: number;
}

interface ShowcaseSiblingTrayProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly inShowcaseNoteIds?: readonly number[];
  readonly node: DomainTypes.ShowcaseNode;
  readonly onBrowseAll?: (nodeSolid: DomainTypes.ShowcaseNode) => void;
  readonly onClose: () => void;
  readonly onOpenCurrentImage?: (nodeSolid: DomainTypes.ShowcaseNode) => void;
  readonly onReplace?: (noteSolid: DomainTypes.Note) => Promise<void> | void;
  readonly previewOpen?: boolean;
}

interface SiblingInteraction {
  readonly panelReference: LockedReferenceObject<LockedHTMLElement | null>;
  readonly replaceButtonReference: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly replacing: boolean;
  readonly selectedId: number | undefined;
  readonly selectSibling: (
    siblingSolid: DomainTypes.Note,
    eventSolid: LockedDOMButtonEvent,
  ) => void;
  readonly setReplacing: Setter<boolean>;
  readonly setSelectedId: Setter<number | undefined>;
  readonly titleId: string;
}

interface SiblingResources {
  readonly previewItems: readonly SiblingPreviewItem[];
  readonly siblings: SiblingResource;
}

interface SiblingPreviewControls {
  readonly closePreview: () => void;
  readonly jumpPreview: (positionSolid: number) => void;
  readonly openPreview: (
    siblingSolid: DomainTypes.Note,
    kindSolid: "front" | "back",
    triggerSolid: LockedHTMLElement | undefined,
  ) => void;
  readonly previewIndex: number | undefined;
  readonly previewItem: SiblingPreviewItem | undefined;
  readonly selectPreviewSide: (kindSolid: string) => void;
  /* jscpd:ignore-start */
  readonly stepPreview: (offsetSolid: number) => void;
}

interface SiblingTrayModel {
  readonly interaction: SiblingInteraction;
  readonly note: DomainTypes.Note | undefined;
  readonly preview: SiblingPreviewControls;
  readonly properties: ShowcaseSiblingTrayProperties;
  readonly resources: SiblingResources;
}

interface SiblingTrayView {
  readonly inShowcase: Readonly<Set<number>>;
  readonly selected: DomainTypes.Note | undefined;
  readonly subtitle: string;
}

export default interface ShowcaseSiblingTrayTypes {
  readonly ShowcaseSiblingTrayProperties: ShowcaseSiblingTrayProperties;
  readonly SiblingPreviewItem: SiblingPreviewItem;
  readonly SiblingResource: SiblingResource;
  readonly SiblingInteraction: SiblingInteraction;
  readonly SiblingResources: SiblingResources;
  readonly SiblingPreviewControls: SiblingPreviewControls;
  readonly SiblingTrayModel: SiblingTrayModel;
  readonly SiblingTrayView: SiblingTrayView;
}
/* jscpd:ignore-end */
