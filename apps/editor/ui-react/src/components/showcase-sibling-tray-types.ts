import type DomainTypes from "../types/domain";
import type showcasePreviewModule from "../lib/showcase-preview";
import type useAsyncResource from "../lib/use-async-resource";

type SiblingPreviewItem = ReturnType<
  typeof showcasePreviewModule.getSiblingPreviewItems
>[number];
type SiblingResource = ReturnType<
  typeof useAsyncResource<readonly DomainTypes.Note[]>
>;

interface ShowcaseSiblingTrayProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly inShowcaseNoteIds?: readonly number[];
  readonly node: DomainTypes.ShowcaseNode;
  readonly onBrowseAll?: (node: DomainTypes.ShowcaseNode) => void;
  readonly onClose: () => void;
  readonly onOpenCurrentImage?: (node: DomainTypes.ShowcaseNode) => void;
  readonly onReplace?: (note: DomainTypes.Note) => Promise<void> | void;
  readonly previewOpen?: boolean;
}

interface SiblingInteraction {
  readonly panelReference: LockedReferenceObject<LockedHTMLElement | null>;
  readonly replaceButtonReference: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly replacing: boolean;
  readonly selectedId: number | undefined;
  readonly selectSibling: (
    sibling: DomainTypes.Note,
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly setReplacing: (isReplacing: boolean) => void;
  readonly setSelectedId: (id: number | undefined) => void;
  readonly titleId: string;
}

interface SiblingResources {
  readonly previewItems: readonly SiblingPreviewItem[];
  readonly siblings: SiblingResource;
}

interface SiblingPreviewControls {
  readonly closePreview: () => void;
  readonly jumpPreview: (position: number) => void;
  readonly openPreview: (
    sibling: DomainTypes.Note,
    kind: "front" | "back",
    trigger: LockedHTMLElement | undefined,
  ) => void;
  readonly previewIndex: number | undefined;
  readonly previewItem: SiblingPreviewItem | undefined;
  readonly selectPreviewSide: (kind: string) => void;
  readonly stepPreview: (offset: number) => void;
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
